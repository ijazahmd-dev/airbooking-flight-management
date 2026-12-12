"""Business logic services for flight management and real-time status synchronization."""

from datetime import date, datetime, time, timedelta, timezone as dt_timezone
from decimal import Decimal
import logging
import re
from typing import Any

from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from rest_framework import status

from apps.notifications.services import (
    queue_flight_cancellation_notifications,
    queue_flight_delay_notifications,
)
from .catalog import (
    AIRLINE_NAMES_MAP as AIRLINE_NAMES,
    AIRPORT_NAMES_MAP as AIRPORT_NAMES,
    resolve_canonical_airline_name,
    resolve_primary_airport_iata,
)
from .filters import LOCATION_ALIASES
from .models import Flight
from .providers import (
    AirLabsFlightStatusProvider,
    LocalDemoFlightStatusProvider,
    NormalizedFlightStatus,
    ProviderError,
)

logger = logging.getLogger(__name__)

LIVE_STATUS_CACHE_PREFIX = "airbooking:flight_status:live"
STALE_STATUS_CACHE_PREFIX = "airbooking:flight_status:stale"
ROUTE_SYNC_CACHE_PREFIX = "airbooking:airlabs_route_sync"
PROVIDER_HEALTH_CACHE_KEY = "airbooking:provider_health:airlabs"
STALE_STATUS_CACHE_TTL_SECONDS = 86400  # 24 hours
ROUTE_SYNC_COOLDOWN_SECONDS = 600  # 10 minutes
LIVE_TRACKING_FUTURE_WINDOW_HOURS = 36

IATA_3_RE = re.compile(r"^[A-Za-z]{3}$")


class FlightServiceError(Exception):
    """Domain error carrying HTTP status and machine-readable code."""

    def __init__(
        self,
        detail: str,
        code: str,
        http_status: int = status.HTTP_400_BAD_REQUEST,
    ) -> None:
        self.detail = detail
        self.code = code
        self.http_status = http_status
        super().__init__(detail)


def create_flight(validated_data: dict) -> Flight:
    """Create a new flight inside an atomic database transaction."""
    try:
        with transaction.atomic():
            flight = Flight(**validated_data)
            flight.full_clean()
            flight.save()
            return flight
    except IntegrityError as exc:
        raise FlightServiceError(
            detail="A flight with this flight number and departure time already exists.",
            code="DUPLICATE_FLIGHT",
            http_status=status.HTTP_400_BAD_REQUEST,
        ) from exc


def _parse_iso_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if timezone.is_naive(parsed):
        parsed = timezone.make_aware(parsed, dt_timezone.utc)
    return parsed


MEANINGFUL_DELAY_THRESHOLD_MINUTES = 15


def _notify_for_flight_transition(
    *,
    flight: Flight,
    prev_status: str,
    prev_departure: datetime,
    prev_delay: int | None,
    estimated_departure_iso: str | None = None,
) -> None:
    """Queue flight delay (>=15m or DELAYED) or cancellation alerts for confirmed bookings."""
    if flight.flight_status == Flight.FlightStatus.CANCELLED:
        if prev_status != Flight.FlightStatus.CANCELLED:
            queue_flight_cancellation_notifications(flight=flight)
        return

    estimated_dep_dt = _parse_iso_datetime(estimated_departure_iso)
    delay_minutes = flight.departure_delay_minutes
    if delay_minutes is None and estimated_dep_dt and estimated_dep_dt > prev_departure:
        delay_minutes = max(1, int((estimated_dep_dt - prev_departure).total_seconds() // 60))
    if delay_minutes is None and flight.departure_time > prev_departure:
        delay_minutes = max(1, int((flight.departure_time - prev_departure).total_seconds() // 60))

    min_delta = timedelta(minutes=MEANINGFUL_DELAY_THRESHOLD_MINUTES)
    status_became_delayed = (
        prev_status != Flight.FlightStatus.DELAYED
        and flight.flight_status == Flight.FlightStatus.DELAYED
    )
    departure_shifted_meaningfully = (flight.departure_time - prev_departure) >= min_delta
    estimated_dep_meaningful = bool(
        estimated_dep_dt and (estimated_dep_dt - prev_departure) >= min_delta
    )
    delay_changed_meaningfully = bool(
        flight.departure_delay_minutes is not None
        and flight.departure_delay_minutes >= MEANINGFUL_DELAY_THRESHOLD_MINUTES
        and abs(flight.departure_delay_minutes - (prev_delay or 0))
        >= MEANINGFUL_DELAY_THRESHOLD_MINUTES
    )

    if not (
        status_became_delayed
        or departure_shifted_meaningfully
        or estimated_dep_meaningful
        or delay_changed_meaningfully
    ):
        return

    if estimated_dep_dt and estimated_dep_dt > prev_departure:
        updated_dep = estimated_dep_dt
    elif flight.departure_time > prev_departure:
        updated_dep = flight.departure_time
    elif delay_minutes:
        updated_dep = flight.departure_time + timedelta(minutes=delay_minutes)
    else:
        updated_dep = flight.departure_time

    queue_flight_delay_notifications(
        flight=flight,
        previous_departure=prev_departure,
        new_departure=updated_dep,
        delay_minutes=delay_minutes,
    )


def update_flight(flight: Flight, validated_data: dict) -> Flight:
    """Update an existing flight safely inside an atomic database transaction."""
    try:
        with transaction.atomic():
            locked = Flight.objects.select_for_update().get(pk=flight.pk)
            prev_status = locked.flight_status
            prev_departure = locked.departure_time
            prev_delay = locked.departure_delay_minutes

            for attr, value in validated_data.items():
                setattr(locked, attr, value)
            locked.full_clean()
            locked.save()

            _notify_for_flight_transition(
                flight=locked,
                prev_status=prev_status,
                prev_departure=prev_departure,
                prev_delay=prev_delay,
            )
            return locked
    except IntegrityError as exc:
        raise FlightServiceError(
            detail="A flight with this flight number and departure time already exists.",
            code="DUPLICATE_FLIGHT",
            http_status=status.HTTP_400_BAD_REQUEST,
        ) from exc


def delete_flight(flight: Flight) -> None:
    """Delete a flight unless it has associated bookings."""
    bookings_rel = getattr(flight, "bookings", None)
    if bookings_rel is not None and bookings_rel.exists():
        raise FlightServiceError(
            detail="Cannot delete a flight with existing bookings. Cancel the flight instead.",
            code="FLIGHT_HAS_BOOKINGS",
            http_status=status.HTTP_409_CONFLICT,
        )

    try:
        with transaction.atomic():
            flight.delete()
    except ProtectedError as exc:
        raise FlightServiceError(
            detail="Cannot delete a flight with existing bookings. Cancel the flight instead.",
            code="FLIGHT_HAS_BOOKINGS",
            http_status=status.HTTP_409_CONFLICT,
        ) from exc


# ---------------------------------------------------------------------------
# Flight Status Caching, Provider Health & Synchronization
# ---------------------------------------------------------------------------


def _live_cache_key(flight_id) -> str:
    return f"{LIVE_STATUS_CACHE_PREFIX}:{flight_id}"


def _stale_cache_key(flight_id) -> str:
    return f"{STALE_STATUS_CACHE_PREFIX}:{flight_id}"


def _safe_cache_get(key: str) -> Any:
    try:
        return cache.get(key)
    except Exception:
        logger.warning("Redis cache get failed for key %s.", key)
        return None


def _safe_cache_set(key: str, value: Any, timeout: int) -> None:
    try:
        cache.set(key, value, timeout=timeout)
    except Exception:
        logger.warning("Redis cache set failed for key %s.", key)


def is_airlabs_enabled() -> bool:
    return bool(
        getattr(settings, "AIRLABS_ENABLED", True)
        and getattr(settings, "AIRLABS_API_KEY", "").strip()
    )


def record_provider_health(
    *,
    succeeded: bool,
    error_message: str | None = None,
    synced_increment: int = 0,
) -> None:
    """Persist non-sensitive provider sync health metrics in Redis."""
    current = _safe_cache_get(PROVIDER_HEALTH_CACHE_KEY) or {}
    synced_count = int(current.get("synced_flights_count", 0)) + synced_increment
    now_iso = timezone.now().isoformat()

    updated = {
        "provider": "AirLabs",
        "enabled": is_airlabs_enabled(),
        "last_request_succeeded": succeeded,
        "last_successful_sync": now_iso if succeeded else current.get("last_successful_sync"),
        "last_error": None if succeeded else (error_message or "Provider request failed."),
        "synced_flights_count": synced_count,
    }
    _safe_cache_set(PROVIDER_HEALTH_CACHE_KEY, updated, STALE_STATUS_CACHE_TTL_SECONDS)


def get_provider_health() -> dict:
    """Return current AirLabs provider health summary without sensitive credentials."""
    cached = _safe_cache_get(PROVIDER_HEALTH_CACHE_KEY) or {}
    return {
        "provider": "AirLabs",
        "enabled": is_airlabs_enabled(),
        "last_request_succeeded": cached.get("last_request_succeeded"),
        "last_successful_sync": cached.get("last_successful_sync"),
        "last_error": cached.get("last_error"),
        "synced_flights_count": int(cached.get("synced_flights_count", 0)),
    }


def _persist_synced_flight_status(
    flight: Flight,
    normalized: NormalizedFlightStatus,
) -> None:
    """
    Persist synchronized status and terminal/gate telemetry safely.

    Never modifies ticket_price, total_seats, available_seats, or booking records.
    """
    with transaction.atomic():
        locked = Flight.objects.select_for_update().get(pk=flight.pk)
        prev_status = locked.flight_status
        prev_departure = locked.departure_time
        prev_delay = locked.departure_delay_minutes

        update_fields = ["status_last_synced_at", "updated_at"]
        locked.status_last_synced_at = timezone.now()

        is_future_flight = locked.departure_time > timezone.now() + timedelta(hours=1)
        allow_status_update = normalized.status_mapped and not (
            is_future_flight
            and normalized.normalized_status
            in {Flight.FlightStatus.DEPARTED, Flight.FlightStatus.LANDED}
        )
        if allow_status_update and normalized.normalized_status != locked.flight_status:
            locked.flight_status = normalized.normalized_status
            update_fields.append("flight_status")

        if normalized.departure_terminal is not None:
            locked.departure_terminal = normalized.departure_terminal
            update_fields.append("departure_terminal")
        if normalized.departure_gate is not None:
            locked.departure_gate = normalized.departure_gate
            update_fields.append("departure_gate")
        if normalized.arrival_terminal is not None:
            locked.arrival_terminal = normalized.arrival_terminal
            update_fields.append("arrival_terminal")
        if normalized.arrival_gate is not None:
            locked.arrival_gate = normalized.arrival_gate
            update_fields.append("arrival_gate")
        if normalized.departure_delay_minutes is not None:
            locked.departure_delay_minutes = normalized.departure_delay_minutes
            update_fields.append("departure_delay_minutes")
        elif normalized.data_source == "LIVE" and locked.departure_delay_minutes is not None:
            locked.departure_delay_minutes = None
            update_fields.append("departure_delay_minutes")
        if normalized.arrival_delay_minutes is not None:
            locked.arrival_delay_minutes = normalized.arrival_delay_minutes
            update_fields.append("arrival_delay_minutes")
        elif normalized.data_source == "LIVE" and locked.arrival_delay_minutes is not None:
            locked.arrival_delay_minutes = None
            update_fields.append("arrival_delay_minutes")
        if normalized.aircraft_icao is not None:
            locked.aircraft_icao = normalized.aircraft_icao
            update_fields.append("aircraft_icao")

        locked.save(update_fields=update_fields)

        if (
            normalized.data_source == "LIVE"
            and not normalized.is_stale
            and normalized.status_mapped
        ):
            _notify_for_flight_transition(
                flight=locked,
                prev_status=prev_status,
                prev_departure=prev_departure,
                prev_delay=prev_delay,
                estimated_departure_iso=normalized.estimated_departure,
            )


def _store_status_caches(flight: Flight, payload: dict) -> None:
    ttl = int(getattr(settings, "FLIGHT_STATUS_CACHE_TTL_SECONDS", 180))
    _safe_cache_set(_live_cache_key(flight.id), payload, ttl)
    _safe_cache_set(_stale_cache_key(flight.id), payload, STALE_STATUS_CACHE_TTL_SECONDS)


def _build_db_cached_fallback(flight: Flight) -> dict:
    """Construct a stale CACHED payload from previously synced DB metadata."""
    demo_payload = LocalDemoFlightStatusProvider().fetch_flight_status(flight).to_dict()
    demo_payload["data_source"] = "CACHED"
    demo_payload["is_stale"] = True
    return demo_payload


def sync_flight_status(
    flight: Flight,
    *,
    provider: AirLabsFlightStatusProvider | None = None,
) -> NormalizedFlightStatus:
    """Fetch fresh AirLabs status, persist allowed fields, and update Redis caches."""
    active_provider = provider or AirLabsFlightStatusProvider()
    normalized = active_provider.fetch_flight_status(flight)
    _persist_synced_flight_status(flight, normalized)
    payload = normalized.to_dict()
    _store_status_caches(flight, payload)
    record_provider_health(succeeded=True, synced_increment=1)
    return normalized


def _is_poisoned_future_cache(flight: Flight, payload: dict) -> bool:
    if flight.departure_time <= timezone.now() + timedelta(hours=1):
        return False
    return payload.get("normalized_status") in {
        Flight.FlightStatus.DEPARTED,
        Flight.FlightStatus.LANDED,
    }


def _safe_cache_delete(key: str) -> None:
    try:
        cache.delete(key)
    except Exception:
        return


def get_flight_status(
    flight: Flight,
    *,
    force_refresh: bool = False,
    provider: AirLabsFlightStatusProvider | None = None,
) -> dict:
    """
    Retrieve normalized flight status using Redis cache, AirLabs, or fallback.

    Live AirLabs /flight polling is only active within the operational window
    (departures within the next 36 hours) so future scheduled legs are never
    overwritten with today's flight telemetry.
    """
    now = timezone.now()
    if flight.departure_time > now + timedelta(hours=LIVE_TRACKING_FUTURE_WINDOW_HOURS):
        _safe_cache_delete(_live_cache_key(flight.id))
        _safe_cache_delete(_stale_cache_key(flight.id))
        return LocalDemoFlightStatusProvider().fetch_flight_status(flight).to_dict()

    if not force_refresh:
        cached_live = _safe_cache_get(_live_cache_key(flight.id))
        if isinstance(cached_live, dict) and not _is_poisoned_future_cache(flight, cached_live):
            result = dict(cached_live)
            result["data_source"] = "CACHED"
            result["is_stale"] = False
            return result
        if isinstance(cached_live, dict):
            _safe_cache_delete(_live_cache_key(flight.id))

    active_provider = provider or AirLabsFlightStatusProvider()
    if active_provider.is_enabled():
        try:
            normalized = sync_flight_status(flight, provider=active_provider)
            return normalized.to_dict()
        except ProviderError as exc:
            logger.warning(
                "AirLabs fallback triggered for flight %s (%s).",
                flight.flight_number,
                exc.code,
            )
            record_provider_health(succeeded=False, error_message=exc.message)

            stale_cached = _safe_cache_get(_stale_cache_key(flight.id))
            if isinstance(stale_cached, dict) and not _is_poisoned_future_cache(flight, stale_cached):
                result = dict(stale_cached)
                result["data_source"] = "CACHED"
                result["is_stale"] = True
                return result
            if isinstance(stale_cached, dict):
                _safe_cache_delete(_stale_cache_key(flight.id))

            if flight.status_last_synced_at is not None:
                return _build_db_cached_fallback(flight)

    return LocalDemoFlightStatusProvider().fetch_flight_status(flight).to_dict()


def resolve_location_iata(raw_value: str) -> str:
    """Resolve an IATA airport code, city name, or alias to a primary 3-letter IATA code."""
    return resolve_primary_airport_iata(raw_value)


def _estimate_default_price(duration_minutes: int, fallback_price: Decimal) -> Decimal:
    if duration_minutes <= 0:
        return fallback_price
    computed = max(Decimal("65.00"), Decimal(duration_minutes) * Decimal("0.85"))
    return computed.quantize(Decimal("0.01"))


def _project_flight_onto_dates(
    *,
    flight_number: str,
    flight_iata: str,
    airline: str,
    airline_iata: str,
    origin: str,
    origin_iata: str,
    destination: str,
    destination_iata: str,
    dep_time_of_day: time,
    duration: timedelta,
    ticket_price: Decimal,
    total_seats: int,
    departure_terminal: str = "",
    arrival_terminal: str = "",
    aircraft_icao: str = "",
    target_dates: list[date],
) -> int:
    """Create missing future SCHEDULED flights for recurring daily route templates."""
    created = 0
    now = timezone.now()
    for target_date in target_dates:
        proj_dep = datetime.combine(target_date, dep_time_of_day, tzinfo=dt_timezone.utc)
        if proj_dep <= now:
            continue
        proj_arr = proj_dep + duration
        try:
            with transaction.atomic():
                _, was_created = Flight.objects.get_or_create(
                    flight_number=flight_number[:20],
                    departure_time=proj_dep,
                    defaults={
                        "airline": airline[:120],
                        "airline_iata": airline_iata[:8],
                        "flight_iata": flight_iata[:20],
                        "origin": origin[:120],
                        "origin_iata": origin_iata[:8],
                        "destination": destination[:120],
                        "destination_iata": destination_iata[:8],
                        "arrival_time": proj_arr,
                        "ticket_price": ticket_price,
                        "total_seats": total_seats,
                        "available_seats": total_seats,
                        "flight_status": Flight.FlightStatus.SCHEDULED,
                        "departure_terminal": departure_terminal[:20],
                        "arrival_terminal": arrival_terminal[:20],
                        "aircraft_icao": aircraft_icao[:20],
                        "status_last_synced_at": None,
                    },
                )
            if was_created:
                created += 1
        except IntegrityError:
            continue
    return created


def import_flights_from_airlabs(
    *,
    origin_iata: str = "",
    destination_iata: str = "",
    airline_iata: str = "",
    limit: int = 15,
    default_price: Decimal | None = None,
    default_seats: int = 180,
    schedule_days_ahead: int = 0,
    provider: AirLabsFlightStatusProvider | None = None,
) -> dict[str, int]:
    """
    Fetch real flight schedules from AirLabs (/schedules) and upsert them into PostgreSQL.

    When schedule_days_ahead > 0, primary operating flights from the fetched schedules
    are also projected across upcoming dates as SCHEDULED bookable inventory.
    Existing flights only receive safe schedule/status telemetry updates and never have
    ticket_price, total_seats, available_seats, or bookings overwritten.
    """
    active_provider = provider or AirLabsFlightStatusProvider()
    if not active_provider.is_enabled():
        raise FlightServiceError(
            detail="AirLabs API integration is disabled or missing an API key.",
            code="AIRLABS_UNAVAILABLE",
            http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    try:
        schedules = active_provider.fetch_schedules(
            origin_iata=origin_iata,
            destination_iata=destination_iata,
            airline_iata=airline_iata,
            limit=limit,
        )
    except ProviderError as exc:
        record_provider_health(succeeded=False, error_message=exc.message)
        raise FlightServiceError(
            detail=exc.message,
            code=exc.code,
            http_status=status.HTTP_502_BAD_GATEWAY,
        ) from exc

    created_count = 0
    updated_count = 0
    skipped_count = 0
    now = timezone.now()
    projection_candidates: list[dict[str, Any]] = []

    for item in schedules:
        dep_time = item["departure_time"]
        arr_time = item["arrival_time"]
        dep_iata = item["origin_iata"]
        arr_iata = item["destination_iata"]
        if dep_time >= arr_time or dep_iata == arr_iata:
            skipped_count += 1
            continue

        if (
            dep_time > now + timedelta(hours=1)
            and item["flight_status"]
            in {Flight.FlightStatus.DEPARTED, Flight.FlightStatus.LANDED}
        ):
            item["flight_status"] = Flight.FlightStatus.SCHEDULED
            item["status_mapped"] = False

        flight_number = item["flight_number"][:20]
        airline_code = item["airline_iata"][:8]
        airline_name = resolve_canonical_airline_name(airline_code, item["airline_name"])
        origin_name = AIRPORT_NAMES.get(dep_iata, f"{dep_iata} International Airport")
        dest_name = AIRPORT_NAMES.get(arr_iata, f"{arr_iata} International Airport")
        duration = arr_time - dep_time
        duration_minutes = int(duration.total_seconds() // 60)
        resolved_price = (
            default_price
            if default_price is not None
            else _estimate_default_price(duration_minutes, Decimal("150.00"))
        )

        projection_candidates.append(
            {
                "is_codeshare": bool(item.get("is_codeshare")),
                "flight_number": flight_number,
                "flight_iata": item["flight_iata"][:20],
                "airline": airline_name[:120],
                "airline_iata": airline_code,
                "origin": origin_name[:120],
                "origin_iata": dep_iata[:8],
                "destination": dest_name[:120],
                "destination_iata": arr_iata[:8],
                "dep_time_of_day": dep_time.astimezone(dt_timezone.utc).timetz().replace(tzinfo=None),
                "duration": duration,
                "ticket_price": resolved_price,
                "total_seats": default_seats,
                "departure_terminal": item["departure_terminal"][:20],
                "arrival_terminal": item["arrival_terminal"][:20],
                "aircraft_icao": item["aircraft_icao"][:20],
            }
        )

        with transaction.atomic():
            existing = (
                Flight.objects.select_for_update()
                .filter(flight_number=flight_number, departure_time=dep_time)
                .first()
            )
            if existing is not None:
                prev_status = existing.flight_status
                prev_departure = existing.departure_time
                prev_delay = existing.departure_delay_minutes

                update_fields = ["status_last_synced_at", "updated_at"]
                existing.status_last_synced_at = now
                if (
                    airline_name
                    and existing.airline != airline_name[:120]
                    and existing.airline.lower() == f"{airline_code.lower()} airlines"
                ):
                    existing.airline = airline_name[:120]
                    update_fields.append("airline")
                if item["status_mapped"] and item["flight_status"] != existing.flight_status:
                    existing.flight_status = item["flight_status"]
                    update_fields.append("flight_status")
                for field_name in (
                    "departure_terminal",
                    "departure_gate",
                    "arrival_terminal",
                    "arrival_gate",
                    "departure_delay_minutes",
                    "arrival_delay_minutes",
                    "aircraft_icao",
                ):
                    val = item[field_name]
                    if val not in (None, ""):
                        setattr(existing, field_name, val)
                        update_fields.append(field_name)
                existing.save(update_fields=update_fields)

                if item["status_mapped"]:
                    _notify_for_flight_transition(
                        flight=existing,
                        prev_status=prev_status,
                        prev_departure=prev_departure,
                        prev_delay=prev_delay,
                    )
                updated_count += 1
                continue

            Flight.objects.create(
                flight_number=flight_number,
                airline=airline_name[:120],
                airline_iata=airline_code,
                flight_iata=item["flight_iata"][:20],
                origin=origin_name[:120],
                origin_iata=dep_iata[:8],
                destination=dest_name[:120],
                destination_iata=arr_iata[:8],
                departure_time=dep_time,
                arrival_time=arr_time,
                ticket_price=resolved_price,
                total_seats=default_seats,
                available_seats=default_seats,
                flight_status=item["flight_status"],
                departure_terminal=item["departure_terminal"][:20],
                departure_gate=item["departure_gate"][:20],
                arrival_terminal=item["arrival_terminal"][:20],
                arrival_gate=item["arrival_gate"][:20],
                departure_delay_minutes=item["departure_delay_minutes"],
                arrival_delay_minutes=item["arrival_delay_minutes"],
                aircraft_icao=item["aircraft_icao"][:20],
                status_last_synced_at=now,
            )
            created_count += 1

    if schedule_days_ahead > 0 and projection_candidates:
        primary_candidates = [c for c in projection_candidates if not c["is_codeshare"]]
        selected = (primary_candidates or projection_candidates)[:4]
        base_date = now.astimezone(dt_timezone.utc).date()
        future_dates = [base_date + timedelta(days=offset) for offset in range(1, schedule_days_ahead + 1)]
        for candidate in selected:
            created_count += _project_flight_onto_dates(
                flight_number=candidate["flight_number"],
                flight_iata=candidate["flight_iata"],
                airline=candidate["airline"],
                airline_iata=candidate["airline_iata"],
                origin=candidate["origin"],
                origin_iata=candidate["origin_iata"],
                destination=candidate["destination"],
                destination_iata=candidate["destination_iata"],
                dep_time_of_day=candidate["dep_time_of_day"],
                duration=candidate["duration"],
                ticket_price=candidate["ticket_price"],
                total_seats=candidate["total_seats"],
                departure_terminal=candidate["departure_terminal"],
                arrival_terminal=candidate["arrival_terminal"],
                aircraft_icao=candidate["aircraft_icao"],
                target_dates=future_dates,
            )

    record_provider_health(
        succeeded=True,
        synced_increment=created_count + updated_count,
    )
    return {
        "fetched": len(schedules),
        "created": created_count,
        "updated": updated_count,
        "skipped": skipped_count,
    }


def _ensure_flights_for_target_date(
    *,
    target_date: date,
    origin_iata: str = "",
    destination_iata: str = "",
    tz_offset: int | None = None,
) -> None:
    """Populate upcoming flights on a requested calendar date from existing operating routes."""
    today = timezone.now().astimezone(dt_timezone.utc).date()
    days_out = (target_date - today).days
    if days_out < 0 or days_out > 365:
        return

    offset_minutes = max(-840, min(840, tz_offset)) if tz_offset is not None else 0
    window_start = datetime.combine(target_date, time.min, tzinfo=dt_timezone.utc) + timedelta(
        minutes=offset_minutes
    )
    window_end = window_start + timedelta(days=1)

    existing_qs = Flight.objects.exclude(flight_status=Flight.FlightStatus.CANCELLED).filter(
        departure_time__gte=window_start,
        departure_time__lt=window_end,
    )
    if origin_iata:
        existing_qs = existing_qs.filter(origin_iata=origin_iata)
    if destination_iata:
        existing_qs = existing_qs.filter(destination_iata=destination_iata)
    if existing_qs.exists():
        return

    date_cooldown_key = f"{ROUTE_SYNC_CACHE_PREFIX}:date:{target_date.isoformat()}:{origin_iata}:{destination_iata}"
    if _safe_cache_get(date_cooldown_key):
        return
    _safe_cache_set(date_cooldown_key, True, ROUTE_SYNC_COOLDOWN_SECONDS)

    template_qs = Flight.objects.exclude(flight_status=Flight.FlightStatus.CANCELLED).order_by(
        "-status_last_synced_at", "departure_time"
    )
    if origin_iata:
        template_qs = template_qs.filter(origin_iata=origin_iata)
    if destination_iata:
        template_qs = template_qs.filter(destination_iata=destination_iata)

    seen_flights: set[str] = set()
    templates: list[Flight] = []
    for candidate in template_qs[:60]:
        if candidate.flight_number in seen_flights:
            continue
        seen_flights.add(candidate.flight_number)
        templates.append(candidate)
        if len(templates) >= 10:
            break

    candidate_dates = sorted(
        {
            d
            for d in (
                target_date - timedelta(days=1),
                target_date,
                target_date + timedelta(days=1),
            )
            if d >= today
        }
    )
    for tpl in templates:
        dep_utc = tpl.departure_time.astimezone(dt_timezone.utc)
        _project_flight_onto_dates(
            flight_number=tpl.flight_number,
            flight_iata=tpl.flight_iata,
            airline=tpl.airline,
            airline_iata=tpl.airline_iata,
            origin=tpl.origin,
            origin_iata=tpl.origin_iata,
            destination=tpl.destination,
            destination_iata=tpl.destination_iata,
            dep_time_of_day=dep_utc.timetz().replace(tzinfo=None),
            duration=tpl.arrival_time - tpl.departure_time,
            ticket_price=tpl.ticket_price,
            total_seats=tpl.total_seats,
            departure_terminal=tpl.departure_terminal,
            arrival_terminal=tpl.arrival_terminal,
            aircraft_icao=tpl.aircraft_icao,
            target_dates=candidate_dates,
        )


def maybe_sync_route_from_airlabs(
    *,
    origin: str = "",
    destination: str = "",
    departure_date: date | None = None,
    tz_offset: int | None = None,
) -> None:
    """
    Fetch live route schedules from AirLabs on search and project recurring future schedules.

    Throttled per route via Redis cooldown cache and non-blocking on provider failures.
    """
    if not is_airlabs_enabled():
        return

    origin_iata = resolve_location_iata(origin)
    destination_iata = resolve_location_iata(destination)

    if origin_iata and destination_iata and origin_iata != destination_iata:
        cooldown_key = f"{ROUTE_SYNC_CACHE_PREFIX}:{origin_iata}:{destination_iata}"
        if not _safe_cache_get(cooldown_key):
            _safe_cache_set(cooldown_key, True, ROUTE_SYNC_COOLDOWN_SECONDS)
            try:
                import_flights_from_airlabs(
                    origin_iata=origin_iata,
                    destination_iata=destination_iata,
                    limit=12,
                    schedule_days_ahead=30,
                )
            except FlightServiceError as exc:
                logger.warning(
                    "AirLabs route auto-sync skipped for %s->%s (%s).",
                    origin_iata,
                    destination_iata,
                    exc.code,
                )

    if departure_date is not None:
        _ensure_flights_for_target_date(
            target_date=departure_date,
            origin_iata=origin_iata,
            destination_iata=destination_iata,
            tz_offset=tz_offset,
        )

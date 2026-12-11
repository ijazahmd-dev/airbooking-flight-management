"""Business logic services for flight management and real-time status synchronization."""

import logging
from typing import Any

from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from rest_framework import status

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
PROVIDER_HEALTH_CACHE_KEY = "airbooking:provider_health:airlabs"
STALE_STATUS_CACHE_TTL_SECONDS = 86400  # 24 hours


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


def update_flight(flight: Flight, validated_data: dict) -> Flight:
    """Update an existing flight safely inside an atomic database transaction."""
    try:
        with transaction.atomic():
            for attr, value in validated_data.items():
                setattr(flight, attr, value)
            flight.full_clean()
            flight.save()
            return flight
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
        update_fields = ["status_last_synced_at", "updated_at"]
        locked.status_last_synced_at = timezone.now()

        if normalized.status_mapped and normalized.normalized_status != locked.flight_status:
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
        if normalized.arrival_delay_minutes is not None:
            locked.arrival_delay_minutes = normalized.arrival_delay_minutes
            update_fields.append("arrival_delay_minutes")
        if normalized.aircraft_icao is not None:
            locked.aircraft_icao = normalized.aircraft_icao
            update_fields.append("aircraft_icao")

        locked.save(update_fields=update_fields)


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


def get_flight_status(
    flight: Flight,
    *,
    force_refresh: bool = False,
    provider: AirLabsFlightStatusProvider | None = None,
) -> dict:
    """
    Retrieve normalized flight status using Redis cache, AirLabs, or fallback.

    Returns LIVE on fresh AirLabs retrieval, CACHED when served from Redis cache or
    stale backup after a provider failure, and DEMO when AirLabs is unconfigured or
    unavailable with no prior cached sync.
    """
    if not force_refresh:
        cached_live = _safe_cache_get(_live_cache_key(flight.id))
        if isinstance(cached_live, dict):
            result = dict(cached_live)
            result["data_source"] = "CACHED"
            result["is_stale"] = False
            return result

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
            if isinstance(stale_cached, dict):
                result = dict(stale_cached)
                result["data_source"] = "CACHED"
                result["is_stale"] = True
                return result

            if flight.status_last_synced_at is not None:
                return _build_db_cached_fallback(flight)

    return LocalDemoFlightStatusProvider().fetch_flight_status(flight).to_dict()

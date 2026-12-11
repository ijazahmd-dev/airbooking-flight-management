"""AirLabs API v9 adapter implementation."""

from datetime import datetime, timezone as dt_timezone
import logging

from django.conf import settings
from django.utils import timezone
import requests

from apps.flights.models import Flight
from .base import (
    BaseFlightStatusProvider,
    NormalizedFlightStatus,
    ProviderAuthError,
    ProviderConfigurationError,
    ProviderNetworkError,
    ProviderNotFoundError,
    ProviderRateLimitError,
    ProviderResponseError,
)
from .mapping import map_airlabs_status

logger = logging.getLogger(__name__)


def _parse_airlabs_datetime(value: object) -> str | None:
    """Safely parse AirLabs timestamp strings (ISO or 'YYYY-MM-DD HH:MM') into UTC ISO strings."""
    if not value or not isinstance(value, str):
        return None
    cleaned = value.strip()
    if not cleaned:
        return None

    for candidate in (cleaned, cleaned.replace("Z", "+00:00")):
        try:
            parsed = datetime.fromisoformat(candidate)
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=dt_timezone.utc)
            return parsed.astimezone(dt_timezone.utc).isoformat()
        except ValueError:
            continue

    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
        try:
            parsed = datetime.strptime(cleaned, fmt).replace(tzinfo=dt_timezone.utc)
            return parsed.isoformat()
        except ValueError:
            continue

    return None


def _safe_int(value: object) -> int | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        parsed = int(value)
        return max(0, parsed)
    except (TypeError, ValueError):
        return None


def _safe_str(value: object) -> str | None:
    if not value or not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


class AirLabsFlightStatusProvider(BaseFlightStatusProvider):
    """Fetches and normalizes live flight status from AirLabs API v9 (/flight)."""

    def __init__(self, session: requests.Session | None = None) -> None:
        self._session = session or requests.Session()

    def is_enabled(self) -> bool:
        return bool(
            getattr(settings, "AIRLABS_ENABLED", True)
            and getattr(settings, "AIRLABS_API_KEY", "").strip()
        )

    def fetch_flight_status(self, flight: Flight) -> NormalizedFlightStatus:
        if not getattr(settings, "AIRLABS_ENABLED", True):
            raise ProviderConfigurationError("AirLabs integration is disabled.")

        api_key = getattr(settings, "AIRLABS_API_KEY", "").strip()
        if not api_key:
            raise ProviderConfigurationError("AirLabs API key is not configured.")

        flight_iata = (flight.flight_iata or flight.flight_number).strip().upper()
        if not flight_iata:
            raise ProviderNotFoundError("Flight IATA code is required for AirLabs lookup.")

        base_url = getattr(settings, "AIRLABS_BASE_URL", "https://airlabs.co/api/v9").rstrip("/")
        read_timeout = float(getattr(settings, "AIRLABS_TIMEOUT_SECONDS", 8.0))
        url = f"{base_url}/flight"

        try:
            response = self._session.get(
                url,
                params={"flight_iata": flight_iata, "api_key": api_key},
                timeout=(3.0, read_timeout),
            )
        except requests.Timeout as exc:
            logger.warning("AirLabs request timed out for flight %s.", flight_iata)
            raise ProviderNetworkError("AirLabs request timed out.") from exc
        except requests.RequestException as exc:
            logger.warning("AirLabs network error for flight %s.", flight_iata)
            raise ProviderNetworkError("Network failure connecting to AirLabs.") from exc

        if response.status_code in (401, 403):
            raise ProviderAuthError("AirLabs rejected the configured API credentials.")
        if response.status_code == 429:
            raise ProviderRateLimitError("AirLabs rate limit exceeded.")
        if response.status_code == 404:
            raise ProviderNotFoundError(f"Flight {flight_iata} was not found on AirLabs.")
        if response.status_code >= 400:
            raise ProviderResponseError(
                f"AirLabs returned HTTP {response.status_code}."
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise ProviderResponseError("AirLabs returned invalid JSON.") from exc

        if not isinstance(payload, dict):
            raise ProviderResponseError("Unexpected AirLabs payload structure.")

        if "error" in payload and payload["error"]:
            self._raise_for_airlabs_error(payload["error"], flight_iata)

        record = payload.get("response")
        if isinstance(record, list):
            record = record[0] if record else None
        if not isinstance(record, dict) or not record:
            raise ProviderNotFoundError(f"No live AirLabs status found for {flight_iata}.")

        return self._normalize_record(flight, record)

    def _raise_for_airlabs_error(self, error_obj: object, flight_iata: str) -> None:
        if isinstance(error_obj, dict):
            code = str(error_obj.get("code", "")).lower()
            message = str(error_obj.get("message", "AirLabs API error."))
        else:
            code = ""
            message = "AirLabs API error."

        if "key" in code or "auth" in code or "unauthorized" in code:
            raise ProviderAuthError("AirLabs rejected the configured API credentials.")
        if "limit" in code or "quota" in code or "exceeded" in code:
            raise ProviderRateLimitError("AirLabs API quota or rate limit exceeded.")
        if "not_found" in code:
            raise ProviderNotFoundError(f"Flight {flight_iata} was not found on AirLabs.")
        raise ProviderResponseError(f"AirLabs error: {message[:120]}")

    def _normalize_record(self, flight: Flight, record: dict) -> NormalizedFlightStatus:
        raw_status = _safe_str(record.get("status"))
        dep_delay = _safe_int(record.get("dep_delayed") or record.get("delayed"))
        arr_delay = _safe_int(record.get("arr_delayed"))

        mapped_status, was_mapped = map_airlabs_status(
            raw_status,
            departure_delay_minutes=dep_delay,
            existing_status=flight.flight_status,
        )

        scheduled_dep = (
            _parse_airlabs_datetime(record.get("dep_time_utc") or record.get("dep_time"))
            or flight.departure_time.isoformat()
        )
        estimated_dep = _parse_airlabs_datetime(
            record.get("dep_estimated_utc") or record.get("dep_estimated")
        )
        actual_dep = _parse_airlabs_datetime(
            record.get("dep_actual_utc") or record.get("dep_actual")
        )

        scheduled_arr = (
            _parse_airlabs_datetime(record.get("arr_time_utc") or record.get("arr_time"))
            or flight.arrival_time.isoformat()
        )
        estimated_arr = _parse_airlabs_datetime(
            record.get("arr_estimated_utc") or record.get("arr_estimated")
        )
        actual_arr = _parse_airlabs_datetime(
            record.get("arr_actual_utc") or record.get("arr_actual")
        )

        updated_unix = record.get("updated")
        if isinstance(updated_unix, (int, float)) and updated_unix > 0:
            last_updated = datetime.fromtimestamp(updated_unix, tz=dt_timezone.utc).isoformat()
        else:
            last_updated = timezone.now().isoformat()

        return NormalizedFlightStatus(
            flight_id=str(flight.id),
            flight_number=flight.flight_number,
            flight_iata=_safe_str(record.get("flight_iata")) or flight.flight_iata or flight.flight_number,
            airline=_safe_str(record.get("airline_name")) or flight.airline,
            airline_iata=_safe_str(record.get("airline_iata")) or flight.airline_iata,
            origin=flight.origin,
            origin_iata=_safe_str(record.get("dep_iata")) or flight.origin_iata,
            destination=flight.destination,
            destination_iata=_safe_str(record.get("arr_iata")) or flight.destination_iata,
            scheduled_departure=scheduled_dep,
            estimated_departure=estimated_dep,
            actual_departure=actual_dep,
            scheduled_arrival=scheduled_arr,
            estimated_arrival=estimated_arr,
            actual_arrival=actual_arr,
            departure_delay_minutes=dep_delay,
            arrival_delay_minutes=arr_delay,
            departure_terminal=_safe_str(record.get("dep_terminal")),
            departure_gate=_safe_str(record.get("dep_gate")),
            arrival_terminal=_safe_str(record.get("arr_terminal")),
            arrival_gate=_safe_str(record.get("arr_gate")),
            aircraft_icao=_safe_str(record.get("aircraft_icao")),
            normalized_status=mapped_status,
            status_mapped=was_mapped,
            provider_raw_status=raw_status,
            data_source="LIVE",
            is_stale=False,
            last_updated=last_updated,
        )


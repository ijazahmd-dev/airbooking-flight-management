"""AirLabs API v9 adapter implementation."""

from datetime import datetime, timedelta, timezone as dt_timezone
import logging

from django.conf import settings
from django.utils import timezone
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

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
    """Fetches and normalizes live flight status and schedules from AirLabs API v9."""

    def __init__(self, session: requests.Session | None = None) -> None:
        if session is not None:
            self._session = session
        else:
            self._session = requests.Session()
            retry = Retry(total=1, connect=1, read=0, backoff_factor=0.3)
            adapter = HTTPAdapter(max_retries=retry)
            self._session.mount("https://", adapter)
            self._session.mount("http://", adapter)

    def is_enabled(self) -> bool:
        return bool(
            getattr(settings, "AIRLABS_ENABLED", True)
            and getattr(settings, "AIRLABS_API_KEY", "").strip()
        )

    def _request_response(self, endpoint: str, params: dict[str, str], label: str) -> object:
        if not getattr(settings, "AIRLABS_ENABLED", True):
            raise ProviderConfigurationError("AirLabs integration is disabled.")

        api_key = getattr(settings, "AIRLABS_API_KEY", "").strip()
        if not api_key:
            raise ProviderConfigurationError("AirLabs API key is not configured.")

        base_url = getattr(settings, "AIRLABS_BASE_URL", "https://airlabs.co/api/v9").rstrip("/")
        configured_timeout = float(getattr(settings, "AIRLABS_TIMEOUT_SECONDS", 8.0))
        read_timeout = max(configured_timeout, 12.0)
        connect_timeout = max(6.0, min(read_timeout, 10.0))
        url = f"{base_url}/{endpoint.lstrip('/')}"
        query = {**params, "api_key": api_key}

        try:
            response = self._session.get(
                url,
                params=query,
                timeout=(connect_timeout, read_timeout),
            )
        except requests.Timeout as exc:
            logger.warning("AirLabs request timed out for %s.", label)
            raise ProviderNetworkError("AirLabs request timed out.") from exc
        except requests.RequestException as exc:
            logger.warning("AirLabs network error for %s.", label)
            raise ProviderNetworkError("Network failure connecting to AirLabs.") from exc

        if response.status_code in (401, 403):
            raise ProviderAuthError("AirLabs rejected the configured API credentials.")
        if response.status_code == 429:
            raise ProviderRateLimitError("AirLabs rate limit exceeded.")
        if response.status_code == 404:
            raise ProviderNotFoundError(f"{label} was not found on AirLabs.")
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
            self._raise_for_airlabs_error(payload["error"], label)

        return payload.get("response")

    def fetch_flight_status(self, flight: Flight) -> NormalizedFlightStatus:
        flight_iata = (flight.flight_iata or flight.flight_number).strip().upper()
        if not flight_iata:
            raise ProviderNotFoundError("Flight IATA code is required for AirLabs lookup.")

        record = None
        try:
            raw_resp = self._request_response(
                "flight",
                {"flight_iata": flight_iata},
                f"flight {flight_iata}",
            )
            record = raw_resp[0] if isinstance(raw_resp, list) and raw_resp else raw_resp
        except ProviderNotFoundError:
            record = None

        if not isinstance(record, dict) or not record:
            sched_resp = self._request_response(
                "schedules",
                {"flight_iata": flight_iata},
                f"flight {flight_iata}",
            )
            if isinstance(sched_resp, list):
                record = sched_resp[0] if sched_resp else None
            elif isinstance(sched_resp, dict):
                record = sched_resp

        if not isinstance(record, dict) or not record:
            raise ProviderNotFoundError(f"No live AirLabs status found for {flight_iata}.")

        return self._normalize_record(flight, record)

    def fetch_schedules(
        self,
        *,
        origin_iata: str = "",
        destination_iata: str = "",
        airline_iata: str = "",
        limit: int = 20,
    ) -> list[dict]:
        """Fetch scheduled/active flights from AirLabs /api/v9/schedules."""
        params: dict[str, str] = {}
        if origin_iata.strip():
            params["dep_iata"] = origin_iata.strip().upper()
        if destination_iata.strip():
            params["arr_iata"] = destination_iata.strip().upper()
        if airline_iata.strip():
            params["airline_iata"] = airline_iata.strip().upper()

        if not params:
            raise ProviderConfigurationError(
                "At least origin_iata, destination_iata, or airline_iata is required."
            )

        label = f"route {params.get('dep_iata', '*')}->{params.get('arr_iata', '*')}"
        raw_resp = self._request_response("schedules", params, label)
        if not isinstance(raw_resp, list):
            return []

        normalized_items: list[dict] = []
        for record in raw_resp:
            if not isinstance(record, dict):
                continue
            flight_iata = _safe_str(record.get("flight_iata"))
            dep_iata = _safe_str(record.get("dep_iata"))
            arr_iata = _safe_str(record.get("arr_iata"))
            dep_iso = _parse_airlabs_datetime(record.get("dep_time_utc") or record.get("dep_time"))
            arr_iso = _parse_airlabs_datetime(record.get("arr_time_utc") or record.get("arr_time"))
            if not (flight_iata and dep_iata and arr_iata and dep_iso and arr_iso):
                continue

            airline_code = _safe_str(record.get("airline_iata")) or flight_iata[:2]
            raw_status = _safe_str(record.get("status"))
            dep_delay = _safe_int(record.get("dep_delayed") or record.get("delayed"))
            arr_delay = _safe_int(record.get("arr_delayed"))
            mapped_status, status_mapped = map_airlabs_status(
                raw_status,
                departure_delay_minutes=dep_delay,
                existing_status=Flight.FlightStatus.SCHEDULED,
            )

            normalized_items.append(
                {
                    "flight_number": flight_iata.upper(),
                    "flight_iata": flight_iata.upper(),
                    "airline_iata": airline_code.upper(),
                    "airline_name": _safe_str(record.get("airline_name")),
                    "origin_iata": dep_iata.upper(),
                    "destination_iata": arr_iata.upper(),
                    "departure_time": datetime.fromisoformat(dep_iso),
                    "arrival_time": datetime.fromisoformat(arr_iso),
                    "flight_status": mapped_status,
                    "status_mapped": status_mapped,
                    "departure_terminal": _safe_str(record.get("dep_terminal")) or "",
                    "departure_gate": _safe_str(record.get("dep_gate")) or "",
                    "arrival_terminal": _safe_str(record.get("arr_terminal")) or "",
                    "arrival_gate": _safe_str(record.get("arr_gate")) or "",
                    "departure_delay_minutes": dep_delay,
                    "arrival_delay_minutes": arr_delay,
                    "aircraft_icao": _safe_str(record.get("aircraft_icao")) or "",
                    "is_codeshare": bool(record.get("cs_flight_iata")),
                }
            )
            if len(normalized_items) >= limit:
                break

        return normalized_items

    def fetch_airport_suggestions(self, query: str) -> list[dict[str, str]]:
        """Query AirLabs /api/v9/suggest for worldwide matching airports and cities."""
        q_clean = (query or "").strip()
        if len(q_clean) < 2:
            return []

        raw_resp = self._request_response("suggest", {"q": q_clean}, f"suggest {q_clean}")
        if not isinstance(raw_resp, dict):
            return []

        city_by_code: dict[str, str] = {}
        for city_group in ("cities", "cities_by_airports"):
            for city in raw_resp.get(city_group) or []:
                if not isinstance(city, dict):
                    continue
                city_code = _safe_str(city.get("city_code"))
                city_name = _safe_str(city.get("name"))
                if city_code and city_name:
                    city_by_code.setdefault(city_code.upper(), city_name)

        results: list[dict[str, str]] = []
        seen_codes: set[str] = set()
        for airport_group in ("airports", "airports_by_cities", "airports_by_countries"):
            for ap in raw_resp.get(airport_group) or []:
                if not isinstance(ap, dict):
                    continue
                iata = _safe_str(ap.get("iata_code"))
                name = _safe_str(ap.get("name"))
                if not iata or not name:
                    continue
                iata_upper = iata.upper()
                if iata_upper in seen_codes:
                    continue
                seen_codes.add(iata_upper)
                city_code = (_safe_str(ap.get("city_code")) or iata_upper).upper()
                results.append(
                    {
                        "iata_code": iata_upper,
                        "name": name,
                        "city": city_by_code.get(city_code, ""),
                        "country_code": (_safe_str(ap.get("country_code")) or "").upper(),
                    }
                )
        return results

    def fetch_airlines_directory(self) -> list[dict[str, str]]:
        """Fetch global commercial airline names and IATA codes from AirLabs /api/v9/airlines."""
        raw_resp = self._request_response("airlines", {}, "airlines directory")
        if not isinstance(raw_resp, list):
            return []

        results: list[dict[str, str]] = []
        for item in raw_resp:
            if not isinstance(item, dict):
                continue
            name = _safe_str(item.get("name"))
            iata = _safe_str(item.get("iata_code"))
            if not name or not iata or len(iata) > 4:
                continue
            results.append({"iata_code": iata.upper(), "name": name})
        return results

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

        # AirLabs /flight returns today's active/recent leg for a flight number without
        # filtering by calendar date. Never apply a prior leg's DEPARTED/LANDED state
        # or timestamps onto a flight that is still scheduled to depart in the future.
        is_future_flight = flight.departure_time > timezone.now() + timedelta(hours=1)
        is_prior_leg_terminal = is_future_flight and mapped_status in {
            Flight.FlightStatus.DEPARTED,
            Flight.FlightStatus.LANDED,
        }
        if is_prior_leg_terminal:
            mapped_status = flight.flight_status
            was_mapped = False
            dep_delay = flight.departure_delay_minutes
            arr_delay = flight.arrival_delay_minutes

        scheduled_dep = (
            flight.departure_time.isoformat()
            if is_prior_leg_terminal
            else (
                _parse_airlabs_datetime(record.get("dep_time_utc") or record.get("dep_time"))
                or flight.departure_time.isoformat()
            )
        )
        estimated_dep = (
            None
            if is_prior_leg_terminal
            else _parse_airlabs_datetime(
                record.get("dep_estimated_utc") or record.get("dep_estimated")
            )
        )
        actual_dep = (
            None
            if is_prior_leg_terminal
            else _parse_airlabs_datetime(
                record.get("dep_actual_utc") or record.get("dep_actual")
            )
        )

        scheduled_arr = (
            flight.arrival_time.isoformat()
            if is_prior_leg_terminal
            else (
                _parse_airlabs_datetime(record.get("arr_time_utc") or record.get("arr_time"))
                or flight.arrival_time.isoformat()
            )
        )
        estimated_arr = (
            None
            if is_prior_leg_terminal
            else _parse_airlabs_datetime(
                record.get("arr_estimated_utc") or record.get("arr_estimated")
            )
        )
        actual_arr = (
            None
            if is_prior_leg_terminal
            else _parse_airlabs_datetime(
                record.get("arr_actual_utc") or record.get("arr_actual")
            )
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
            provider_raw_status=None if is_prior_leg_terminal else raw_status,
            data_source="DEMO" if is_prior_leg_terminal else "LIVE",
            is_stale=False,
            last_updated=last_updated,
        )


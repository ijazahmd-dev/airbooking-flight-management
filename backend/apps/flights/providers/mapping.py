"""Status mapping from AirLabs API values into internal FlightStatus choices."""

from apps.flights.models import Flight

AIRLABS_STATUS_MAP: dict[str, str] = {
    "scheduled": Flight.FlightStatus.SCHEDULED,
    "on-time": Flight.FlightStatus.ON_TIME,
    "on_time": Flight.FlightStatus.ON_TIME,
    "ontime": Flight.FlightStatus.ON_TIME,
    "delayed": Flight.FlightStatus.DELAYED,
    "boarding": Flight.FlightStatus.BOARDING,
    "active": Flight.FlightStatus.DEPARTED,
    "en-route": Flight.FlightStatus.DEPARTED,
    "en_route": Flight.FlightStatus.DEPARTED,
    "airborne": Flight.FlightStatus.DEPARTED,
    "departed": Flight.FlightStatus.DEPARTED,
    "landed": Flight.FlightStatus.LANDED,
    "arrived": Flight.FlightStatus.LANDED,
    "cancelled": Flight.FlightStatus.CANCELLED,
    "canceled": Flight.FlightStatus.CANCELLED,
}

DELAY_THRESHOLD_MINUTES = 15


def map_airlabs_status(
    raw_status: str | None,
    *,
    departure_delay_minutes: int | None = None,
    existing_status: str,
) -> tuple[str, bool]:
    """
    Map an AirLabs status string into an internal Flight.FlightStatus value.

    Returns (mapped_status, was_mapped_reliably).
    If the provider value is missing or unknown, preserves `existing_status`
    and returns was_mapped_reliably=False.
    """
    if not raw_status or not isinstance(raw_status, str):
        return existing_status, False

    cleaned = raw_status.strip().lower()
    mapped = AIRLABS_STATUS_MAP.get(cleaned)
    if mapped is None:
        return existing_status, False

    if (
        mapped == Flight.FlightStatus.SCHEDULED
        and departure_delay_minutes is not None
        and departure_delay_minutes >= DELAY_THRESHOLD_MINUTES
    ):
        return Flight.FlightStatus.DELAYED, True

    return mapped, True


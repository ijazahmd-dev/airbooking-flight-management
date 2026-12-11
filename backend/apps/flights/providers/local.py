"""Local fallback provider using persisted AirBooking Flight data."""

from apps.flights.models import Flight
from .base import BaseFlightStatusProvider, NormalizedFlightStatus


class LocalDemoFlightStatusProvider(BaseFlightStatusProvider):
    """Builds an honest local/demo flight status payload from database state."""

    def fetch_flight_status(self, flight: Flight) -> NormalizedFlightStatus:
        last_updated = (flight.status_last_synced_at or flight.updated_at).isoformat()
        return NormalizedFlightStatus(
            flight_id=str(flight.id),
            flight_number=flight.flight_number,
            flight_iata=flight.flight_iata or flight.flight_number,
            airline=flight.airline,
            airline_iata=flight.airline_iata,
            origin=flight.origin,
            origin_iata=flight.origin_iata,
            destination=flight.destination,
            destination_iata=flight.destination_iata,
            scheduled_departure=flight.departure_time.isoformat(),
            estimated_departure=None,
            actual_departure=None,
            scheduled_arrival=flight.arrival_time.isoformat(),
            estimated_arrival=None,
            actual_arrival=None,
            departure_delay_minutes=flight.departure_delay_minutes,
            arrival_delay_minutes=flight.arrival_delay_minutes,
            departure_terminal=flight.departure_terminal or None,
            departure_gate=flight.departure_gate or None,
            arrival_terminal=flight.arrival_terminal or None,
            arrival_gate=flight.arrival_gate or None,
            aircraft_icao=flight.aircraft_icao or None,
            normalized_status=flight.flight_status,
            status_mapped=True,
            provider_raw_status=None,
            data_source="DEMO",
            is_stale=False,
            last_updated=last_updated,
        )


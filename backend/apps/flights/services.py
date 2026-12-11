"""Business logic services for flight management."""

from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from rest_framework import status

from .models import Flight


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

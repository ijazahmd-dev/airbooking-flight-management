"""Transactional business logic for booking reservation, simulated payment, and cancellation."""

from decimal import Decimal
import logging

from django.db import transaction
from django.utils import timezone
from rest_framework import status

from apps.accounts.models import User
from apps.flights.models import Flight
from apps.notifications.services import (
    queue_booking_cancelled_notification,
    queue_booking_confirmed_notification,
    queue_payment_failed_notification,
)
from .models import Booking, Payment
from .tasks import UNPAID_BOOKING_EXPIRY_MINUTES, expire_unpaid_booking

logger = logging.getLogger(__name__)

NON_BOOKABLE_FLIGHT_STATUSES = {
    Flight.FlightStatus.CANCELLED,
    Flight.FlightStatus.DEPARTED,
    Flight.FlightStatus.LANDED,
}


class BookingServiceError(Exception):
    """Domain error carrying HTTP status code and machine-readable code."""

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


def _dispatch_booking_expiry(booking_id: str) -> None:
    """Schedule unpaid booking expiration task safely without breaking checkout."""
    try:
        expire_unpaid_booking.apply_async(
            args=(booking_id,),
            countdown=UNPAID_BOOKING_EXPIRY_MINUTES * 60,
        )
    except Exception:
        logger.warning(
            "Could not enqueue expiry task for booking %s; reservation remains valid.",
            booking_id,
        )


def _restore_flight_seats_locked(booking: Booking) -> None:
    """Restore reserved seats to the flight atomically and at most once."""
    if booking.seats_restored:
        return
    flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
    flight.available_seats = min(
        flight.total_seats,
        flight.available_seats + booking.seats,
    )
    flight.save(update_fields=["available_seats", "updated_at"])
    booking.seats_restored = True


def _evaluate_simulated_payment(
    booking: Booking,
    payment_method: str,
    *,
    outcome_override: str | None = None,
) -> tuple[str, str]:
    """
    Backend-controlled simulated payment processor.

    Frontend callers cannot specify or override payment success/failure.
    Controlled service-level test cases may pass outcome_override explicitly.
    """
    if outcome_override in {
        Payment.PaymentStatus.SUCCESS,
        Payment.PaymentStatus.FAILED,
    }:
        if outcome_override == Payment.PaymentStatus.FAILED:
            return Payment.PaymentStatus.FAILED, "Simulated payment gateway decline."
        return Payment.PaymentStatus.SUCCESS, ""

    if payment_method not in Payment.PaymentMethod.values:
        return Payment.PaymentStatus.FAILED, "Unsupported payment method."

    return Payment.PaymentStatus.SUCCESS, ""


def create_booking(*, user: User, flight_id, seats: int) -> Booking:
    """Atomically reserve seats on a flight and create a PENDING_PAYMENT booking."""
    if seats is None or seats < 1:
        raise BookingServiceError(
            detail="Number of seats must be at least 1.",
            code="INVALID_SEAT_COUNT",
            http_status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        flight = Flight.objects.select_for_update().filter(pk=flight_id).first()
        if flight is None:
            raise BookingServiceError(
                detail="Flight not found.",
                code="FLIGHT_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if flight.flight_status in NON_BOOKABLE_FLIGHT_STATUSES:
            raise BookingServiceError(
                detail=f"Flight {flight.flight_number} is {flight.flight_status.lower()} and cannot be booked.",
                code="FLIGHT_NOT_BOOKABLE",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        if flight.departure_time <= timezone.now():
            raise BookingServiceError(
                detail="Cannot book seats on a flight that has already departed.",
                code="FLIGHT_ALREADY_DEPARTED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        if flight.available_seats < seats:
            raise BookingServiceError(
                detail=f"Insufficient seats available. Only {flight.available_seats} seat(s) left.",
                code="INSUFFICIENT_SEATS",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        unit_price = flight.ticket_price
        total_amount = (unit_price * Decimal(seats)).quantize(Decimal("0.01"))

        flight.available_seats -= seats
        flight.save(update_fields=["available_seats", "updated_at"])

        booking = Booking.objects.create(
            user=user,
            flight=flight,
            seats=seats,
            unit_price=unit_price,
            total_amount=total_amount,
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )

        booking_id = str(booking.id)
        transaction.on_commit(lambda: _dispatch_booking_expiry(booking_id))

    return Booking.objects.select_related("flight", "payment", "user", "review").get(pk=booking.pk)


def process_simulated_payment(
    *,
    booking_id,
    acting_user: User,
    payment_method: str,
    outcome_override: str | None = None,
) -> Booking:
    """Process a simulated payment for a PENDING_PAYMENT booking atomically."""
    with transaction.atomic():
        booking = (
            Booking.objects.select_for_update()
            .select_related("flight", "user")
            .filter(pk=booking_id)
            .first()
        )
        if booking is None:
            raise BookingServiceError(
                detail="Booking not found.",
                code="BOOKING_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if booking.user_id != acting_user.id and acting_user.role != User.Role.ADMIN:
            raise BookingServiceError(
                detail="You do not have permission to pay for this booking.",
                code="PERMISSION_DENIED",
                http_status=status.HTTP_403_FORBIDDEN,
            )

        if booking.booking_status == Booking.BookingStatus.CONFIRMED:
            raise BookingServiceError(
                detail="This booking has already been paid and confirmed.",
                code="PAYMENT_ALREADY_COMPLETED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if booking.booking_status == Booking.BookingStatus.FAILED:
            raise BookingServiceError(
                detail="Payment for this booking already failed and seats were released.",
                code="BOOKING_ALREADY_FAILED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if booking.booking_status == Booking.BookingStatus.CANCELLED:
            raise BookingServiceError(
                detail="Cancelled bookings cannot be paid.",
                code="BOOKING_CANCELLED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if Payment.objects.filter(booking=booking).exists():
            raise BookingServiceError(
                detail="A payment transaction already exists for this booking.",
                code="DUPLICATE_PAYMENT",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
        if (
            flight.flight_status in NON_BOOKABLE_FLIGHT_STATUSES
            or flight.departure_time <= timezone.now()
        ):
            _restore_flight_seats_locked(booking)
            booking.booking_status = Booking.BookingStatus.FAILED
            booking.save(update_fields=["booking_status", "seats_restored", "updated_at"])
            failed_payment = Payment.objects.create(
                booking=booking,
                amount=booking.total_amount,
                payment_status=Payment.PaymentStatus.FAILED,
                payment_method=payment_method,
                failure_reason="Flight is no longer available for booking.",
            )
            queue_payment_failed_notification(booking, failed_payment)
            return Booking.objects.select_related("flight", "payment", "user", "review").get(pk=booking.pk)

        outcome, failure_reason = _evaluate_simulated_payment(
            booking,
            payment_method,
            outcome_override=outcome_override,
        )

        payment = Payment.objects.create(
            booking=booking,
            amount=booking.total_amount,
            payment_status=outcome,
            payment_method=payment_method,
            failure_reason=failure_reason,
        )

        if outcome == Payment.PaymentStatus.SUCCESS:
            booking.booking_status = Booking.BookingStatus.CONFIRMED
            booking.save(update_fields=["booking_status", "updated_at"])
            queue_booking_confirmed_notification(booking)
        else:
            _restore_flight_seats_locked(booking)
            booking.booking_status = Booking.BookingStatus.FAILED
            booking.save(update_fields=["booking_status", "seats_restored", "updated_at"])
            queue_payment_failed_notification(booking, payment)

    return Booking.objects.select_related("flight", "payment", "user", "review").get(pk=booking.pk)


def cancel_booking(*, booking_id, acting_user: User) -> Booking:
    """Cancel an eligible booking and restore reserved seats atomically."""
    with transaction.atomic():
        booking = (
            Booking.objects.select_for_update()
            .select_related("flight", "user")
            .filter(pk=booking_id)
            .first()
        )
        if booking is None:
            raise BookingServiceError(
                detail="Booking not found.",
                code="BOOKING_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if booking.user_id != acting_user.id and acting_user.role != User.Role.ADMIN:
            raise BookingServiceError(
                detail="You do not have permission to cancel this booking.",
                code="PERMISSION_DENIED",
                http_status=status.HTTP_403_FORBIDDEN,
            )

        if booking.booking_status == Booking.BookingStatus.CANCELLED:
            raise BookingServiceError(
                detail="This booking is already cancelled.",
                code="ALREADY_CANCELLED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if booking.booking_status == Booking.BookingStatus.FAILED:
            raise BookingServiceError(
                detail="Failed bookings cannot be cancelled; seats were already released.",
                code="CANNOT_CANCEL_FAILED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
        if booking.booking_status == Booking.BookingStatus.CONFIRMED and (
            flight.departure_time <= timezone.now()
            or flight.flight_status in {Flight.FlightStatus.DEPARTED, Flight.FlightStatus.LANDED}
        ):
            raise BookingServiceError(
                detail="Confirmed bookings cannot be cancelled after the flight has departed.",
                code="FLIGHT_ALREADY_DEPARTED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        _restore_flight_seats_locked(booking)
        booking.booking_status = Booking.BookingStatus.CANCELLED
        booking.save(update_fields=["booking_status", "seats_restored", "updated_at"])
        queue_booking_cancelled_notification(booking)

    return Booking.objects.select_related("flight", "payment", "user", "review").get(pk=booking.pk)

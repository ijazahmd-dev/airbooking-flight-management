"""Celery tasks for optional expiration of unpaid bookings."""

from datetime import timedelta
import logging

from celery import shared_task
from django.db import transaction
from django.utils import timezone

from apps.flights.models import Flight
from .models import Booking

logger = logging.getLogger(__name__)

UNPAID_BOOKING_EXPIRY_MINUTES = 15


@shared_task(bind=True, max_retries=2, default_retry_delay=30)
def expire_unpaid_booking(self, booking_id: str) -> bool:
    """Cancel an unpaid PENDING_PAYMENT booking after expiry and restore seats atomically."""
    try:
        with transaction.atomic():
            booking = (
                Booking.objects.select_for_update()
                .filter(pk=booking_id)
                .first()
            )
            if booking is None:
                return False

            if booking.booking_status != Booking.BookingStatus.PENDING_PAYMENT:
                return False

            if not booking.seats_restored:
                flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
                flight.available_seats = min(
                    flight.total_seats,
                    flight.available_seats + booking.seats,
                )
                flight.save(update_fields=["available_seats", "updated_at"])
                booking.seats_restored = True

            booking.booking_status = Booking.BookingStatus.CANCELLED
            booking.save(update_fields=["booking_status", "seats_restored", "updated_at"])
            logger.info(
                "Expired unpaid booking %s and restored %s seat(s).",
                booking.booking_reference,
                booking.seats,
            )
            return True
    except Exception as exc:
        logger.exception("Failed expiring unpaid booking %s.", booking_id)
        raise self.retry(exc=exc)


def expire_stale_pending_bookings(expiry_minutes: int = UNPAID_BOOKING_EXPIRY_MINUTES) -> int:
    """Expire any PENDING_PAYMENT bookings older than expiry_minutes."""
    cutoff = timezone.now() - timedelta(minutes=expiry_minutes)
    stale_ids = list(
        Booking.objects.filter(
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
            created_at__lte=cutoff,
        ).values_list("id", flat=True)
    )
    expired_count = 0
    for booking_id in stale_ids:
        if expire_unpaid_booking.apply(args=(str(booking_id),)).get():
            expired_count += 1
    return expired_count


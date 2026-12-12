"""Transactional outbox services, template rendering, concurrency claiming, and error sanitization."""

from datetime import datetime, timedelta, timezone as dt_timezone
import hashlib
import logging
import re
import smtplib
import socket
from typing import Any

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMultiAlternatives
from django.db import IntegrityError, transaction
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework import status

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.flights.models import Flight
from .models import Notification

logger = logging.getLogger(__name__)

CLAIM_STALE_SECONDS = 300
REDISPATCH_COOLDOWN_SECONDS = 60
MIN_RECOVERY_AGE_SECONDS = 30

EMAIL_TEMPLATE_MAP: dict[str, tuple[str, str]] = {
    Notification.NotificationType.BOOKING_CONFIRMED: (
        "emails/booking_confirmed.html",
        "emails/booking_confirmed.txt",
    ),
    Notification.NotificationType.PAYMENT_FAILED: (
        "emails/payment_failed.html",
        "emails/payment_failed.txt",
    ),
    Notification.NotificationType.BOOKING_CANCELLED: (
        "emails/booking_cancelled.html",
        "emails/booking_cancelled.txt",
    ),
    Notification.NotificationType.FLIGHT_DELAYED: (
        "emails/flight_delayed.html",
        "emails/flight_delayed.txt",
    ),
    Notification.NotificationType.FLIGHT_CANCELLED: (
        "emails/flight_cancelled.html",
        "emails/flight_cancelled.txt",
    ),
}

SECRET_ASSIGNMENT_RE = re.compile(
    r"(?i)(password|passwd|secret|api_key|apikey|token)\s*[:=]\s*\S+"
)


class NotificationServiceError(Exception):
    """Domain error carrying HTTP status and machine-readable error code."""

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


class NotificationPermanentError(Exception):
    """Non-retryable email configuration or recipient error."""


def sanitize_notification_error(exc: Exception) -> str:
    """Return a concise, credential-safe error description suitable for logs and APIs."""
    detail = str(exc) or exc.__class__.__name__
    for secret in (
        getattr(settings, "EMAIL_HOST_PASSWORD", ""),
        getattr(settings, "EMAIL_HOST_USER", ""),
        getattr(settings, "SECRET_KEY", ""),
        getattr(settings, "AIRLABS_API_KEY", ""),
    ):
        if secret:
            detail = detail.replace(secret, "[REDACTED]")
    detail = SECRET_ASSIGNMENT_RE.sub(r"\1=[REDACTED]", detail)
    formatted = f"{exc.__class__.__name__}: {detail}".strip()
    return formatted[:500]


def is_permanent_email_error(exc: Exception) -> bool:
    """Distinguish permanent SMTP/validation failures from transient network/server errors."""
    if isinstance(
        exc,
        (
            NotificationPermanentError,
            ValidationError,
            ValueError,
            smtplib.SMTPAuthenticationError,
            smtplib.SMTPSenderRefused,
            smtplib.SMTPRecipientsRefused,
        ),
    ):
        return True
    if isinstance(exc, smtplib.SMTPResponseException):
        return 500 <= exc.smtp_code < 600
    return False


def _frontend_base_url() -> str:
    return getattr(settings, "FRONTEND_BASE_URL", "http://localhost:5173").rstrip("/")


def _format_utc_display(value: datetime | str | None) -> str:
    if value is None:
        return "TBD"
    if isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return value
    else:
        parsed = value
    if timezone.is_naive(parsed):
        parsed = timezone.make_aware(parsed, dt_timezone.utc)
    utc_dt = parsed.astimezone(dt_timezone.utc)
    return utc_dt.strftime("%b %d, %Y at %H:%M UTC")


def enqueue_notification_delivery(notification_id: str) -> bool:
    """Enqueue Celery email delivery safely without breaking caller transactions."""
    from .tasks import send_notification_email

    try:
        send_notification_email.delay(str(notification_id))
        Notification.objects.filter(pk=notification_id).update(
            last_dispatched_at=timezone.now()
        )
        return True
    except Exception as exc:
        logger.warning(
            "Unable to enqueue notification %s (%s); outbox record remains recoverable.",
            notification_id,
            sanitize_notification_error(exc),
        )
        return False


def create_outbox_notification(
    *,
    user: User,
    booking: Booking | None = None,
    flight: Flight | None = None,
    notification_type: str,
    idempotency_key: str,
    subject: str,
    context_snapshot: dict[str, Any],
) -> tuple[Notification, bool]:
    """
    Persist a Notification inside the active DB transaction with on-commit Celery dispatch.

    Duplicate idempotency keys safely return the existing record without creating duplicates.
    """
    recipient_email = (user.email or "").strip()
    try:
        with transaction.atomic():
            notification, created = Notification.objects.get_or_create(
                idempotency_key=idempotency_key,
                defaults={
                    "user": user,
                    "booking": booking,
                    "flight": flight,
                    "notification_type": notification_type,
                    "recipient_email": recipient_email,
                    "subject": subject[:255],
                    "context_snapshot": context_snapshot,
                    "status": Notification.NotificationStatus.PENDING,
                },
            )
    except IntegrityError:
        existing = Notification.objects.get(idempotency_key=idempotency_key)
        return existing, False

    if created:
        notif_id = str(notification.id)
        transaction.on_commit(lambda nid=notif_id: enqueue_notification_delivery(nid))

    return notification, created


def _customer_display_name(user: User) -> str:
    full = (getattr(user, "full_name", "") or "").strip()
    if full:
        return full
    first = (getattr(user, "first_name", "") or "").strip()
    return first or "Valued Traveler"


def _base_booking_context(booking: Booking, user: User, flight: Flight) -> dict[str, Any]:
    base_url = _frontend_base_url()
    return {
        "customer_name": _customer_display_name(user),
        "booking_id": str(booking.id),
        "booking_reference": booking.booking_reference,
        "seats": booking.seats,
        "unit_price": f"{booking.unit_price:.2f}",
        "total_amount": f"{booking.total_amount:.2f}",
        "booking_status": booking.booking_status,
        "flight_id": str(flight.id),
        "flight_number": flight.flight_number,
        "airline": flight.airline,
        "origin": flight.origin,
        "origin_iata": flight.origin_iata,
        "destination": flight.destination,
        "destination_iata": flight.destination_iata,
        "departure_time": flight.departure_time.isoformat(),
        "departure_display": _format_utc_display(flight.departure_time),
        "arrival_time": flight.arrival_time.isoformat(),
        "arrival_display": _format_utc_display(flight.arrival_time),
        "flight_status": flight.flight_status,
        "booking_url": f"{base_url}/my-trips/{booking.id}",
        "confirmation_url": f"{base_url}/bookings/{booking.id}/confirmation",
        "flight_url": f"{base_url}/flights/{flight.id}",
    }


def queue_booking_confirmed_notification(booking: Booking) -> tuple[Notification, bool]:
    """Create outbox notification when a booking is confirmed after simulated payment."""
    user = booking.user
    flight = booking.flight
    context = _base_booking_context(booking, user, flight)
    context["payment_method"] = (
        booking.payment.payment_method if getattr(booking, "payment", None) else "SIMULATED"
    )
    return create_outbox_notification(
        user=user,
        booking=booking,
        flight=flight,
        notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
        idempotency_key=f"booking_confirmed:{booking.id}",
        subject=f"AirBooking Confirmation — {booking.booking_reference} ({flight.flight_number})",
        context_snapshot=context,
    )


def queue_payment_failed_notification(
    booking: Booking,
    payment: Payment,
) -> tuple[Notification, bool]:
    """Create outbox notification when a simulated payment attempt fails."""
    user = booking.user
    flight = booking.flight
    context = _base_booking_context(booking, user, flight)
    context.update(
        {
            "payment_id": str(payment.id),
            "attempted_amount": f"{payment.amount:.2f}",
            "payment_method": payment.payment_method,
            "failure_explanation": (
                (payment.failure_reason or "").strip()
                or "Your simulated payment attempt was declined and reserved seats were released."
            ),
        }
    )
    return create_outbox_notification(
        user=user,
        booking=booking,
        flight=flight,
        notification_type=Notification.NotificationType.PAYMENT_FAILED,
        idempotency_key=f"payment_failed:{booking.id}:{payment.id}",
        subject=f"AirBooking Payment Unsuccessful — {booking.booking_reference}",
        context_snapshot=context,
    )


def queue_booking_cancelled_notification(booking: Booking) -> tuple[Notification, bool]:
    """Create outbox notification after a booking is cancelled and seats are restored."""
    user = booking.user
    flight = booking.flight
    context = _base_booking_context(booking, user, flight)
    context["cancelled_seats"] = booking.seats
    context["payment_status"] = (
        booking.payment.payment_status if getattr(booking, "payment", None) else "UNPAID"
    )
    return create_outbox_notification(
        user=user,
        booking=booking,
        flight=flight,
        notification_type=Notification.NotificationType.BOOKING_CANCELLED,
        idempotency_key=f"booking_cancelled:{booking.id}",
        subject=f"AirBooking Reservation Cancelled — {booking.booking_reference}",
        context_snapshot=context,
    )


def compute_flight_delay_signature(
    *,
    previous_departure: datetime,
    new_departure: datetime,
    delay_minutes: int | None,
    flight_status: str,
) -> str:
    """Build a deterministic signature representing a distinct flight delay/reschedule."""
    raw = "|".join(
        [
            previous_departure.isoformat(),
            new_departure.isoformat(),
            str(delay_minutes if delay_minutes is not None else "none"),
            str(flight_status),
        ]
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def _create_batch_flight_notifications(
    *,
    flight: Flight,
    notification_type: str,
    subject: str,
    item_builder,
) -> int:
    """
    Create outbox notifications in bulk for all CONFIRMED bookings on a flight.

    Uses bulk duplicate filtering, bulk_create(ignore_conflicts=True), and single
    post-commit dispatch so large flights stay efficient and isolated per passenger.
    """
    confirmed_bookings = list(
        Booking.objects.select_related("user", "flight")
        .filter(
            flight=flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        .order_by("created_at")
    )
    if not confirmed_bookings:
        return 0

    candidates: list[Notification] = []
    candidate_keys: list[str] = []

    for booking in confirmed_bookings:
        recipient_email = (getattr(booking.user, "email", "") or "").strip()
        if not recipient_email:
            logger.warning(
                "Skipping %s alert for booking %s: empty recipient email.",
                notification_type,
                booking.booking_reference,
            )
            continue
        try:
            key, context = item_builder(booking)
            candidates.append(
                Notification(
                    user=booking.user,
                    booking=booking,
                    flight=flight,
                    notification_type=notification_type,
                    idempotency_key=key,
                    recipient_email=recipient_email,
                    subject=subject[:255],
                    context_snapshot=context,
                    status=Notification.NotificationStatus.PENDING,
                )
            )
            candidate_keys.append(key)
        except Exception as exc:
            logger.warning(
                "Skipping %s alert for booking %s (%s).",
                notification_type,
                booking.booking_reference,
                sanitize_notification_error(exc),
            )

    if not candidates:
        return 0

    existing_keys = set(
        Notification.objects.filter(idempotency_key__in=candidate_keys).values_list(
            "idempotency_key", flat=True
        )
    )
    to_insert = [item for item in candidates if item.idempotency_key not in existing_keys]
    if not to_insert:
        return 0

    with transaction.atomic():
        Notification.objects.bulk_create(to_insert, ignore_conflicts=True)
        inserted_keys = [item.idempotency_key for item in to_insert]
        dispatch_ids = [
            str(nid)
            for nid in Notification.objects.filter(
                idempotency_key__in=inserted_keys,
                status=Notification.NotificationStatus.PENDING,
            ).values_list("id", flat=True)
        ]
        if dispatch_ids:
            transaction.on_commit(
                lambda ids=dispatch_ids: [enqueue_notification_delivery(nid) for nid in ids]
            )
    return len(dispatch_ids)


def queue_flight_delay_notifications(
    *,
    flight: Flight,
    previous_departure: datetime,
    new_departure: datetime,
    delay_minutes: int | None,
) -> int:
    """Notify all users with CONFIRMED bookings on a flight about a meaningful delay."""
    signature = compute_flight_delay_signature(
        previous_departure=previous_departure,
        new_departure=new_departure,
        delay_minutes=delay_minutes,
        flight_status=flight.flight_status,
    )

    def _build_delay_item(booking: Booking) -> tuple[str, dict[str, Any]]:
        context = _base_booking_context(booking, booking.user, flight)
        context.update(
            {
                "previous_departure_time": previous_departure.isoformat(),
                "previous_departure_display": _format_utc_display(previous_departure),
                "updated_departure_time": new_departure.isoformat(),
                "updated_departure_display": _format_utc_display(new_departure),
                "delay_minutes": delay_minutes,
                "delay_signature": signature,
            }
        )
        return f"flight_delayed:{flight.id}:{booking.id}:{signature}", context

    return _create_batch_flight_notifications(
        flight=flight,
        notification_type=Notification.NotificationType.FLIGHT_DELAYED,
        subject=f"Important Flight Update: {flight.flight_number} – Departure Delayed",
        item_builder=_build_delay_item,
    )


def queue_flight_cancellation_notifications(*, flight: Flight) -> int:
    """
    Notify all users with CONFIRMED bookings when a flight transitions to CANCELLED.

    Does not cancel bookings, restore seats, or alter payments.
    """
    def _build_cancel_item(booking: Booking) -> tuple[str, dict[str, Any]]:
        context = _base_booking_context(booking, booking.user, flight)
        return f"flight_cancelled:{flight.id}:{booking.id}", context

    return _create_batch_flight_notifications(
        flight=flight,
        notification_type=Notification.NotificationType.FLIGHT_CANCELLED,
        subject=f"Flight Cancellation Notice: {flight.flight_number}",
        item_builder=_build_cancel_item,
    )


def render_notification_email(notification: Notification) -> tuple[str, str]:
    """Render auto-escaped HTML and plain-text email bodies for a notification."""
    html_tpl, txt_tpl = EMAIL_TEMPLATE_MAP[notification.notification_type]
    render_ctx = {
        **(notification.context_snapshot or {}),
        "subject": notification.subject,
        "notification_type": notification.notification_type,
        "frontend_base_url": _frontend_base_url(),
    }
    text_body = render_to_string(txt_tpl, render_ctx)
    html_body = render_to_string(html_tpl, render_ctx)
    return text_body, html_body


def send_rendered_email(notification: Notification, text_body: str, html_body: str) -> None:
    """Deliver a multipart HTML/plain-text email using configured Django email backend."""
    backend = getattr(settings, "EMAIL_BACKEND", "")
    if backend == "django.core.mail.backends.smtp.EmailBackend":
        if not getattr(settings, "EMAIL_HOST_USER", "").strip() or not getattr(
            settings, "EMAIL_HOST_PASSWORD", ""
        ):
            raise NotificationPermanentError(
                "SMTP delivery requested without configured EMAIL_HOST_USER or EMAIL_HOST_PASSWORD."
            )

    if not (notification.recipient_email or "").strip():
        raise NotificationPermanentError("Recipient email address is empty.")

    message = EmailMultiAlternatives(
        subject=notification.subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[notification.recipient_email],
    )
    message.attach_alternative(html_body, "text/html")
    message.send(fail_silently=False)


def claim_notification_for_delivery(notification_id: str) -> Notification | None:
    """
    Atomically claim a PENDING notification without holding DB locks during SMTP I/O.

    Returns None when already SENT, FAILED, actively locked/claimed, or missing.
    Stale claims older than CLAIM_STALE_SECONDS are recovered automatically.
    """
    now = timezone.now()
    stale_cutoff = now - timedelta(seconds=CLAIM_STALE_SECONDS)

    with transaction.atomic():
        notification = (
            Notification.objects.select_for_update(skip_locked=True)
            .filter(pk=notification_id)
            .first()
        )
        if notification is None:
            return None
        if notification.status != Notification.NotificationStatus.PENDING:
            return None
        if (
            notification.processing_started_at is not None
            and notification.processing_started_at > stale_cutoff
        ):
            return None

        notification.processing_started_at = now
        notification.save(update_fields=["processing_started_at", "updated_at"])
        return notification


def mark_notification_sent(notification_id: str) -> None:
    """Mark a claimed notification as SENT and clear processing/error state."""
    now = timezone.now()
    with transaction.atomic():
        notification = (
            Notification.objects.select_for_update()
            .filter(pk=notification_id)
            .first()
        )
        if notification is None:
            return
        notification.status = Notification.NotificationStatus.SENT
        notification.attempt_count += 1
        notification.sent_at = now
        notification.last_error = ""
        notification.processing_started_at = None
        notification.next_retry_at = None
        notification.save(
            update_fields=[
                "status",
                "attempt_count",
                "sent_at",
                "last_error",
                "processing_started_at",
                "next_retry_at",
                "updated_at",
            ]
        )


def mark_notification_failure(
    notification_id: str,
    *,
    error_message: str,
    terminal: bool,
    retry_delay_seconds: int | None = None,
) -> None:
    """Record a sanitized failure and either mark FAILED or schedule retry backoff."""
    now = timezone.now()
    with transaction.atomic():
        notification = (
            Notification.objects.select_for_update()
            .filter(pk=notification_id)
            .first()
        )
        if notification is None:
            return
        notification.attempt_count += 1
        notification.last_error = error_message[:500]
        notification.processing_started_at = None
        if terminal:
            notification.status = Notification.NotificationStatus.FAILED
            notification.next_retry_at = None
        else:
            notification.status = Notification.NotificationStatus.PENDING
            delay = retry_delay_seconds or 30
            notification.next_retry_at = now + timedelta(seconds=delay)
        notification.save(
            update_fields=[
                "status",
                "attempt_count",
                "last_error",
                "processing_started_at",
                "next_retry_at",
                "updated_at",
            ]
        )


def retry_failed_notification(*, notification_id) -> Notification:
    """Safely requeue an eligible FAILED notification for administrator retry."""
    now = timezone.now()
    stale_cutoff = now - timedelta(seconds=CLAIM_STALE_SECONDS)

    with transaction.atomic():
        notification = (
            Notification.objects.select_for_update()
            .filter(pk=notification_id)
            .first()
        )
        if notification is None:
            raise NotificationServiceError(
                detail="Notification not found.",
                code="NOTIFICATION_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if (
            notification.processing_started_at is not None
            and notification.processing_started_at > stale_cutoff
        ):
            raise NotificationServiceError(
                detail="This notification is currently being processed.",
                code="NOTIFICATION_IN_PROGRESS",
                http_status=status.HTTP_409_CONFLICT,
            )

        if notification.status != Notification.NotificationStatus.FAILED:
            raise NotificationServiceError(
                detail="Only FAILED notifications can be retried manually.",
                code="NOTIFICATION_NOT_FAILED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        notification.status = Notification.NotificationStatus.PENDING
        notification.processing_started_at = None
        notification.next_retry_at = None
        notification.last_dispatched_at = now
        notification.save(
            update_fields=[
                "status",
                "processing_started_at",
                "next_retry_at",
                "last_dispatched_at",
                "updated_at",
            ]
        )
        nid = str(notification.id)
        transaction.on_commit(lambda target_id=nid: enqueue_notification_delivery(target_id))

    return Notification.objects.select_related("user", "booking", "flight").get(
        pk=notification.pk
    )

"""Database models for transactional outbox email notifications."""

import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

FORBIDDEN_SNAPSHOT_KEYS = {
    "password",
    "email_host_password",
    "secret",
    "secret_key",
    "token",
    "access_token",
    "refresh_token",
    "api_key",
    "card_number",
    "cvv",
    "cvc",
}


def validate_safe_context_snapshot(snapshot: object) -> None:
    """Reject non-dict snapshots or snapshots containing sensitive credential keys."""
    if snapshot is None:
        return
    if not isinstance(snapshot, dict):
        raise ValidationError("Context snapshot must be a JSON object.")

    stack = [snapshot]
    while stack:
        current = stack.pop()
        for key, value in current.items():
            key_lower = str(key).strip().lower()
            if key_lower in FORBIDDEN_SNAPSHOT_KEYS or any(
                blocked in key_lower
                for blocked in ("password", "cvv", "secret", "api_key", "card_number")
            ):
                raise ValidationError(
                    f"Sensitive key '{key}' cannot be stored in notification snapshots."
                )
            if isinstance(value, dict):
                stack.append(value)


class Notification(models.Model):
    """Persistent outbox record tracking transactional email notification delivery."""

    class NotificationType(models.TextChoices):
        BOOKING_CONFIRMED = "BOOKING_CONFIRMED", "Booking Confirmed"
        PAYMENT_FAILED = "PAYMENT_FAILED", "Payment Failed"
        BOOKING_CANCELLED = "BOOKING_CANCELLED", "Booking Cancelled"
        FLIGHT_DELAYED = "FLIGHT_DELAYED", "Flight Delayed"
        FLIGHT_CANCELLED = "FLIGHT_CANCELLED", "Flight Cancelled"

    class NotificationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SENT = "SENT", "Sent"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="notifications",
    )
    booking = models.ForeignKey(
        "bookings.Booking",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    flight = models.ForeignKey(
        "flights.Flight",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    notification_type = models.CharField(
        max_length=32,
        choices=NotificationType.choices,
    )
    idempotency_key = models.CharField(max_length=255, unique=True)
    recipient_email = models.EmailField(max_length=254)
    subject = models.CharField(max_length=255)
    context_snapshot = models.JSONField(
        default=dict,
        validators=[validate_safe_context_snapshot],
    )
    status = models.CharField(
        max_length=16,
        choices=NotificationStatus.choices,
        default=NotificationStatus.PENDING,
    )
    attempt_count = models.PositiveIntegerField(default=0)
    last_error = models.TextField(blank=True, default="")
    processing_started_at = models.DateTimeField(null=True, blank=True)
    next_retry_at = models.DateTimeField(null=True, blank=True)
    last_dispatched_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "notifications_notification"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["notification_type", "created_at"]),
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["booking", "created_at"]),
            models.Index(fields=["flight", "created_at"]),
            models.Index(fields=["-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    notification_type__in=[
                        "BOOKING_CONFIRMED",
                        "PAYMENT_FAILED",
                        "BOOKING_CANCELLED",
                        "FLIGHT_DELAYED",
                        "FLIGHT_CANCELLED",
                    ]
                ),
                name="notification_valid_type",
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=["PENDING", "SENT", "FAILED"]),
                name="notification_valid_status",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if not (self.recipient_email or "").strip():
            raise ValidationError({"recipient_email": "Recipient email is required."})
        if not (self.subject or "").strip():
            raise ValidationError({"subject": "Subject is required."})
        if not (self.idempotency_key or "").strip():
            raise ValidationError({"idempotency_key": "Idempotency key is required."})
        validate_safe_context_snapshot(self.context_snapshot)

    def __str__(self) -> str:
        return f"{self.notification_type} -> {self.recipient_email} [{self.status}]"


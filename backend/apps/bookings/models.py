"""Booking and simulated Payment models for AirBooking."""

from decimal import Decimal
import secrets
import string
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


def generate_booking_reference() -> str:
    """Generate a readable, high-entropy booking reference (e.g., AB-7K9M2P)."""
    alphabet = string.ascii_uppercase + string.digits
    token = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"AB-{token}"


def generate_transaction_reference() -> str:
    """Generate a unique simulated payment transaction reference."""
    alphabet = string.ascii_uppercase + string.digits
    token = "".join(secrets.choice(alphabet) for _ in range(12))
    return f"SIM-TXN-{token}"


class Booking(models.Model):
    """Represents a user's seat reservation and booking on a flight."""

    class BookingStatus(models.TextChoices):
        PENDING_PAYMENT = "PENDING_PAYMENT", "Pending Payment"
        CONFIRMED = "CONFIRMED", "Confirmed"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking_reference = models.CharField(
        max_length=16,
        unique=True,
        default=generate_booking_reference,
        editable=False,
        db_index=True,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="bookings",
        db_index=True,
    )
    flight = models.ForeignKey(
        "flights.Flight",
        on_delete=models.PROTECT,
        related_name="bookings",
        db_index=True,
    )
    seats = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    booking_status = models.CharField(
        max_length=20,
        choices=BookingStatus.choices,
        default=BookingStatus.PENDING_PAYMENT,
        db_index=True,
    )
    seats_restored = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "bookings_booking"
        ordering = ["-created_at"]
        verbose_name = "Booking"
        verbose_name_plural = "Bookings"
        indexes = [
            models.Index(
                fields=["user", "booking_status", "created_at"],
                name="idx_booking_user_status",
            ),
            models.Index(
                fields=["booking_status", "created_at"],
                name="idx_booking_status_created",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(seats__gt=0),
                name="chk_booking_positive_seats",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gt=0),
                name="chk_booking_positive_unit_price",
            ),
            models.CheckConstraint(
                condition=Q(total_amount__gt=0),
                name="chk_booking_positive_total_amount",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.seats is not None and self.seats < 1:
            raise ValidationError({"seats": "Number of seats must be at least 1."})
        if self.unit_price is not None and self.unit_price <= 0:
            raise ValidationError({"unit_price": "Unit price must be greater than zero."})
        if self.total_amount is not None and self.total_amount <= 0:
            raise ValidationError({"total_amount": "Total amount must be greater than zero."})

    def save(self, *args, **kwargs) -> None:
        if not self._state.adding:
            previous = (
                Booking.objects.filter(pk=self.pk)
                .values(
                    "booking_reference",
                    "user_id",
                    "flight_id",
                    "seats",
                    "unit_price",
                    "total_amount",
                )
                .first()
            )
            if previous is not None:
                immutable_changes = (
                    previous["booking_reference"] != self.booking_reference
                    or previous["user_id"] != self.user_id
                    or previous["flight_id"] != self.flight_id
                    or previous["seats"] != self.seats
                    or previous["unit_price"] != self.unit_price
                    or previous["total_amount"] != self.total_amount
                )
                if immutable_changes:
                    raise ValidationError(
                        "Core booking details (reference, user, flight, seats, and pricing snapshot) cannot be modified after creation."
                    )
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.booking_reference} ({self.booking_status})"


class Payment(models.Model):
    """Represents a simulated payment record associated with a single Booking."""

    class PaymentStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"

    class PaymentMethod(models.TextChoices):
        CARD = "CARD", "Credit / Debit Card"
        UPI = "UPI", "UPI"
        NET_BANKING = "NET_BANKING", "Net Banking"
        WALLET = "WALLET", "Digital Wallet"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.OneToOneField(
        Booking,
        on_delete=models.CASCADE,
        related_name="payment",
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    payment_method = models.CharField(
        max_length=30,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CARD,
    )
    transaction_reference = models.CharField(
        max_length=40,
        unique=True,
        default=generate_transaction_reference,
        db_index=True,
    )
    failure_reason = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "bookings_payment"
        ordering = ["-created_at"]
        verbose_name = "Payment"
        verbose_name_plural = "Payments"
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gt=0),
                name="chk_payment_positive_amount",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.transaction_reference} ({self.payment_status})"

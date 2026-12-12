"""FlightReview model for completed passenger journeys."""

import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxLengthValidator, MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q

MAX_REVIEW_COMMENT_LENGTH = 1500


class FlightReview(models.Model):
    """Represents a passenger rating and optional review for a completed confirmed booking."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.OneToOneField(
        "bookings.Booking",
        on_delete=models.PROTECT,
        related_name="review",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="flight_reviews",
        db_index=True,
    )
    flight = models.ForeignKey(
        "flights.Flight",
        on_delete=models.PROTECT,
        related_name="reviews",
        db_index=True,
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comment = models.TextField(
        blank=True,
        default="",
        validators=[MaxLengthValidator(MAX_REVIEW_COMMENT_LENGTH)],
    )
    is_visible = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "reviews_flight_review"
        ordering = ["-created_at"]
        verbose_name = "Flight Review"
        verbose_name_plural = "Flight Reviews"
        indexes = [
            models.Index(
                fields=["flight", "is_visible", "-created_at"],
                name="idx_review_flight_visible",
            ),
            models.Index(
                fields=["user", "-created_at"],
                name="idx_review_user_created",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(rating__gte=1) & Q(rating__lte=5),
                name="chk_review_rating_range",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.rating is not None and (self.rating < 1 or self.rating > 5):
            raise ValidationError({"rating": "Rating must be between 1 and 5."})

        cleaned_comment = (self.comment or "").strip()
        if len(cleaned_comment) > MAX_REVIEW_COMMENT_LENGTH:
            raise ValidationError(
                {"comment": f"Comment must be {MAX_REVIEW_COMMENT_LENGTH} characters or fewer."}
            )

        if self.booking_id:
            if self.user_id and self.booking.user_id != self.user_id:
                raise ValidationError({"user": "Review user must match booking owner."})
            if self.flight_id and self.booking.flight_id != self.flight_id:
                raise ValidationError({"flight": "Review flight must match booking flight."})

    def save(self, *args, **kwargs) -> None:
        self.comment = (self.comment or "").strip()
        if not self._state.adding:
            previous = (
                FlightReview.objects.filter(pk=self.pk)
                .values("booking_id", "user_id", "flight_id")
                .first()
            )
            if previous is not None and (
                previous["booking_id"] != self.booking_id
                or previous["user_id"] != self.user_id
                or previous["flight_id"] != self.flight_id
            ):
                raise ValidationError(
                    "Review booking, user, and flight associations cannot be modified after creation."
                )
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"Review {self.rating}/5 for {self.flight_id} (booking {self.booking_id})"


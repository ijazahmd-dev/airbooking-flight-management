"""Centralized eligibility checks, transactional review creation/updates, and summaries."""

from django.core.exceptions import ObjectDoesNotExist
from django.db import IntegrityError, transaction
from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework import status

from apps.accounts.models import User
from apps.bookings.models import Booking
from apps.flights.models import Flight
from .models import FlightReview, MAX_REVIEW_COMMENT_LENGTH

REVIEW_STATUS_ELIGIBLE = "ELIGIBLE"
REVIEW_STATUS_SUBMITTED = "SUBMITTED"
REVIEW_STATUS_NOT_ELIGIBLE = "NOT_ELIGIBLE"


class ReviewServiceError(Exception):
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


def is_flight_completed(flight: Flight, *, now=None) -> bool:
    """
    Determine whether a flight journey is completed for review eligibility.

    A flight is completed only when it has LANDED or its scheduled arrival_time
    has passed (and it was not CANCELLED). Departure alone does not qualify.
    """
    if flight.flight_status == Flight.FlightStatus.CANCELLED:
        return False
    if flight.flight_status == Flight.FlightStatus.LANDED:
        return True
    current_time = now or timezone.now()
    return bool(flight.arrival_time and flight.arrival_time <= current_time)


def get_booking_review_instance(booking: Booking) -> FlightReview | None:
    """Safely access a booking's cached or related FlightReview without extra errors."""
    try:
        return booking.review
    except ObjectDoesNotExist:
        return None


def get_booking_review_status(booking: Booking, *, now=None) -> str:
    """Return authoritative review status (ELIGIBLE, SUBMITTED, NOT_ELIGIBLE) for a booking."""
    if get_booking_review_instance(booking) is not None:
        return REVIEW_STATUS_SUBMITTED
    if booking.booking_status != Booking.BookingStatus.CONFIRMED:
        return REVIEW_STATUS_NOT_ELIGIBLE
    if not is_flight_completed(booking.flight, now=now):
        return REVIEW_STATUS_NOT_ELIGIBLE
    return REVIEW_STATUS_ELIGIBLE


def create_review(
    *,
    user: User,
    booking_id,
    rating: int,
    comment: str = "",
) -> FlightReview:
    """Validate eligibility and atomically create a FlightReview for a completed booking."""
    if not (
        user
        and user.is_authenticated
        and user.is_active
        and user.approval_status == User.ApprovalStatus.APPROVED
    ):
        raise ReviewServiceError(
            detail="Only active, approved accounts can submit reviews.",
            code="ACCOUNT_NOT_APPROVED",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    if rating is None or not (1 <= rating <= 5):
        raise ReviewServiceError(
            detail="Rating must be an integer between 1 and 5.",
            code="INVALID_RATING",
            http_status=status.HTTP_400_BAD_REQUEST,
        )

    cleaned_comment = (comment or "").strip()
    if len(cleaned_comment) > MAX_REVIEW_COMMENT_LENGTH:
        raise ReviewServiceError(
            detail=f"Comment must be {MAX_REVIEW_COMMENT_LENGTH} characters or fewer.",
            code="COMMENT_TOO_LONG",
            http_status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        booking = (
            Booking.objects.select_for_update()
            .select_related("flight")
            .filter(pk=booking_id)
            .first()
        )
        if booking is None:
            raise ReviewServiceError(
                detail="Booking not found.",
                code="BOOKING_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if booking.user_id != user.id:
            raise ReviewServiceError(
                detail="You can only review your own bookings.",
                code="PERMISSION_DENIED",
                http_status=status.HTTP_403_FORBIDDEN,
            )

        if FlightReview.objects.filter(booking_id=booking.id).exists():
            raise ReviewServiceError(
                detail="A review has already been submitted for this booking.",
                code="REVIEW_ALREADY_EXISTS",
                http_status=status.HTTP_409_CONFLICT,
            )

        if booking.booking_status != Booking.BookingStatus.CONFIRMED:
            raise ReviewServiceError(
                detail="Only confirmed bookings can be reviewed.",
                code="BOOKING_NOT_CONFIRMED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.flight.flight_status == Flight.FlightStatus.CANCELLED:
            raise ReviewServiceError(
                detail="Cancelled flights cannot be reviewed.",
                code="FLIGHT_CANCELLED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        if not is_flight_completed(booking.flight):
            raise ReviewServiceError(
                detail="You can submit a review once the flight has arrived or landed.",
                code="JOURNEY_NOT_COMPLETED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            review = FlightReview.objects.create(
                booking=booking,
                user=user,
                flight=booking.flight,
                rating=rating,
                comment=cleaned_comment,
            )
        except IntegrityError as exc:
            raise ReviewServiceError(
                detail="A review has already been submitted for this booking.",
                code="REVIEW_ALREADY_EXISTS",
                http_status=status.HTTP_409_CONFLICT,
            ) from exc

    return FlightReview.objects.select_related("booking", "user", "flight").get(pk=review.pk)


def update_review(
    *,
    review_id,
    acting_user: User,
    rating: int | None = None,
    comment: str | None = None,
) -> FlightReview:
    """Allow the review owner to update rating and/or comment atomically."""
    with transaction.atomic():
        review = (
            FlightReview.objects.select_for_update()
            .select_related("booking", "user", "flight")
            .filter(pk=review_id)
            .first()
        )
        if review is None:
            raise ReviewServiceError(
                detail="Review not found.",
                code="REVIEW_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        if review.user_id != acting_user.id:
            raise ReviewServiceError(
                detail="You do not have permission to update this review.",
                code="PERMISSION_DENIED",
                http_status=status.HTTP_403_FORBIDDEN,
            )

        update_fields = ["updated_at"]
        if rating is not None:
            if not (1 <= rating <= 5):
                raise ReviewServiceError(
                    detail="Rating must be an integer between 1 and 5.",
                    code="INVALID_RATING",
                    http_status=status.HTTP_400_BAD_REQUEST,
                )
            review.rating = rating
            update_fields.append("rating")

        if comment is not None:
            cleaned_comment = comment.strip()
            if len(cleaned_comment) > MAX_REVIEW_COMMENT_LENGTH:
                raise ReviewServiceError(
                    detail=f"Comment must be {MAX_REVIEW_COMMENT_LENGTH} characters or fewer.",
                    code="COMMENT_TOO_LONG",
                    http_status=status.HTTP_400_BAD_REQUEST,
                )
            review.comment = cleaned_comment
            update_fields.append("comment")

        review.save(update_fields=update_fields)
    return review


def set_review_visibility(*, review_id, is_visible: bool) -> FlightReview:
    """Toggle review visibility for administrative moderation."""
    with transaction.atomic():
        review = (
            FlightReview.objects.select_for_update()
            .select_related("booking", "user", "flight")
            .filter(pk=review_id)
            .first()
        )
        if review is None:
            raise ReviewServiceError(
                detail="Review not found.",
                code="REVIEW_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )
        review.is_visible = is_visible
        review.save(update_fields=["is_visible", "updated_at"])
    return review


def get_flight_review_summary(flight_id) -> dict:
    """Compute rating summary and 1-5 distribution via ORM aggregation over visible reviews."""
    agg = FlightReview.objects.filter(flight_id=flight_id, is_visible=True).aggregate(
        total_reviews=Count("id"),
        avg_rating=Avg("rating"),
        r5=Count("id", filter=Q(rating=5)),
        r4=Count("id", filter=Q(rating=4)),
        r3=Count("id", filter=Q(rating=3)),
        r2=Count("id", filter=Q(rating=2)),
        r1=Count("id", filter=Q(rating=1)),
    )
    total = agg["total_reviews"] or 0
    avg = agg["avg_rating"]
    return {
        "flight_id": str(flight_id),
        "average_rating": round(float(avg), 2) if total > 0 and avg is not None else None,
        "total_reviews": total,
        "rating_distribution": {
            "5": agg["r5"] or 0,
            "4": agg["r4"] or 0,
            "3": agg["r3"] or 0,
            "2": agg["r2"] or 0,
            "1": agg["r1"] or 0,
        },
    }


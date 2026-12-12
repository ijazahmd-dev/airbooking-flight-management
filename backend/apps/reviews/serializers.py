"""Serializers for passenger review submission, public display, summaries, and admin moderation."""

from datetime import timedelta

from rest_framework import serializers

from apps.flights.models import Flight
from .models import FlightReview, MAX_REVIEW_COMMENT_LENGTH


def format_reviewer_display_name(user) -> str:
    """Build a safe public reviewer display name (e.g., 'Alice T.') without exposing PII."""
    first = (getattr(user, "first_name", "") or "").strip()
    last = (getattr(user, "last_name", "") or "").strip()
    if first and last:
        return f"{first} {last[0].upper()}."
    if first:
        return first
    if last:
        return f"Traveler {last[0].upper()}."
    return "Verified Traveler"


class PublicReviewSerializer(serializers.ModelSerializer):
    """Publicly visible passenger review without private account details."""

    reviewer_display_name = serializers.SerializerMethodField()
    is_edited = serializers.SerializerMethodField()

    class Meta:
        model = FlightReview
        fields = (
            "id",
            "flight",
            "rating",
            "comment",
            "reviewer_display_name",
            "is_edited",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_reviewer_display_name(self, obj: FlightReview) -> str:
        return format_reviewer_display_name(obj.user)

    def get_is_edited(self, obj: FlightReview) -> bool:
        if not obj.created_at or not obj.updated_at:
            return False
        return (obj.updated_at - obj.created_at) > timedelta(seconds=1)


class MyReviewSerializer(serializers.ModelSerializer):
    """Owner representation of a submitted flight review."""

    class Meta:
        model = FlightReview
        fields = (
            "id",
            "booking",
            "flight",
            "rating",
            "comment",
            "is_visible",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class ReviewCreateSerializer(serializers.Serializer):
    """Input validation for submitting a flight review (user and flight are server-derived)."""

    booking = serializers.UUIDField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=MAX_REVIEW_COMMENT_LENGTH,
    )

    def validate_comment(self, value: str) -> str:
        cleaned = (value or "").strip()
        if len(cleaned) > MAX_REVIEW_COMMENT_LENGTH:
            raise serializers.ValidationError(
                f"Comment must be {MAX_REVIEW_COMMENT_LENGTH} characters or fewer."
            )
        return cleaned


class ReviewUpdateSerializer(serializers.Serializer):
    """Input validation for updating an existing review's rating and/or comment."""

    rating = serializers.IntegerField(required=False, min_value=1, max_value=5)
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=MAX_REVIEW_COMMENT_LENGTH,
    )

    def validate_comment(self, value: str) -> str:
        cleaned = (value or "").strip()
        if len(cleaned) > MAX_REVIEW_COMMENT_LENGTH:
            raise serializers.ValidationError(
                f"Comment must be {MAX_REVIEW_COMMENT_LENGTH} characters or fewer."
            )
        return cleaned

    def validate(self, attrs: dict) -> dict:
        forbidden = {"booking", "user", "flight", "is_visible"} & set(self.initial_data.keys())
        if forbidden:
            raise serializers.ValidationError(
                {
                    field: "This field cannot be modified."
                    for field in sorted(forbidden)
                }
            )
        if "rating" not in attrs and "comment" not in attrs:
            raise serializers.ValidationError(
                "Provide at least one field (rating or comment) to update."
            )
        return attrs


class FlightReviewSummarySerializer(serializers.Serializer):
    """Aggregated rating statistics for a flight over visible reviews."""

    flight_id = serializers.UUIDField()
    average_rating = serializers.FloatField(allow_null=True)
    total_reviews = serializers.IntegerField(min_value=0)
    rating_distribution = serializers.DictField(child=serializers.IntegerField(min_value=0))


class AdminReviewFlightSerializer(serializers.ModelSerializer):
    """Compact flight summary inside admin moderation payloads."""

    class Meta:
        model = Flight
        fields = (
            "id",
            "flight_number",
            "airline",
            "origin_iata",
            "destination_iata",
            "departure_time",
            "arrival_time",
            "flight_status",
        )
        read_only_fields = fields


class AdminReviewSerializer(serializers.ModelSerializer):
    """Full administrative review inspection representation."""

    booking_reference = serializers.CharField(
        source="booking.booking_reference",
        read_only=True,
    )
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_full_name = serializers.CharField(source="user.full_name", read_only=True)
    flight = AdminReviewFlightSerializer(read_only=True)

    class Meta:
        model = FlightReview
        fields = (
            "id",
            "booking",
            "booking_reference",
            "user",
            "user_full_name",
            "user_email",
            "flight",
            "rating",
            "comment",
            "is_visible",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class AdminReviewModerationResponseSerializer(serializers.Serializer):
    """Response payload for hiding or restoring a review."""

    detail = serializers.CharField()
    review = AdminReviewSerializer()


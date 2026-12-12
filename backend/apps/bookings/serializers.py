"""Serializers for booking creation, retrieval, simulated payment, and cancellation."""

from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.flights.models import Flight
from apps.reviews.services import (
    get_booking_review_instance,
    get_booking_review_status,
)
from .models import Booking, Payment


class BookingFlightSummarySerializer(serializers.ModelSerializer):
    """Flight snapshot displayed inside booking payloads."""

    duration_minutes = serializers.IntegerField(read_only=True)
    estimated_departure_time = serializers.SerializerMethodField()

    class Meta:
        model = Flight
        fields = (
            "id",
            "flight_number",
            "airline",
            "airline_iata",
            "flight_iata",
            "origin",
            "origin_iata",
            "destination",
            "destination_iata",
            "departure_time",
            "estimated_departure_time",
            "arrival_time",
            "duration_minutes",
            "flight_status",
            "departure_delay_minutes",
            "arrival_delay_minutes",
            "departure_terminal",
            "departure_gate",
        )
        read_only_fields = fields

    def get_estimated_departure_time(self, obj: Flight) -> str | None:
        if obj.departure_delay_minutes and obj.departure_delay_minutes > 0:
            return (obj.departure_time + timedelta(minutes=obj.departure_delay_minutes)).isoformat()
        return None


class PaymentSummarySerializer(serializers.ModelSerializer):
    """Simulated payment record representation."""

    class Meta:
        model = Payment
        fields = (
            "id",
            "amount",
            "payment_status",
            "payment_method",
            "transaction_reference",
            "failure_reason",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class BookingReviewSummarySerializer(serializers.Serializer):
    """Compact review summary embedded in booking payloads."""

    id = serializers.UUIDField(read_only=True)
    rating = serializers.IntegerField(read_only=True)
    comment = serializers.CharField(read_only=True)
    is_visible = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)


class BookingSerializer(serializers.ModelSerializer):
    """Full booking payload with flight, payment, and review summaries."""

    flight = BookingFlightSummarySerializer(read_only=True)
    payment = PaymentSummarySerializer(read_only=True, allow_null=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_full_name = serializers.CharField(source="user.full_name", read_only=True)
    can_cancel = serializers.SerializerMethodField()
    review_eligibility = serializers.SerializerMethodField()
    review = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = (
            "id",
            "booking_reference",
            "user",
            "user_email",
            "user_full_name",
            "flight",
            "seats",
            "unit_price",
            "total_amount",
            "booking_status",
            "can_cancel",
            "review_eligibility",
            "review",
            "payment",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_can_cancel(self, obj: Booking) -> bool:
        if obj.booking_status == Booking.BookingStatus.PENDING_PAYMENT:
            return True
        if obj.booking_status == Booking.BookingStatus.CONFIRMED:
            return bool(
                obj.flight.departure_time > timezone.now()
                and obj.flight.flight_status
                not in {Flight.FlightStatus.DEPARTED, Flight.FlightStatus.LANDED}
            )
        return False

    def get_review_eligibility(self, obj: Booking) -> str:
        return get_booking_review_status(obj)

    def get_review(self, obj: Booking) -> dict | None:
        review_obj = get_booking_review_instance(obj)
        if review_obj is None:
            return None
        return BookingReviewSummarySerializer(review_obj).data


class BookingQuerySerializer(serializers.Serializer):
    """Validates query parameters for booking search and filtering."""

    booking_status = serializers.ChoiceField(
        required=False,
        choices=Booking.BookingStatus.choices,
    )
    payment_status = serializers.ChoiceField(
        required=False,
        choices=Payment.PaymentStatus.choices,
    )
    trip_type = serializers.ChoiceField(
        required=False,
        choices=["upcoming", "past"],
    )
    departure_from = serializers.DateField(required=False)
    departure_to = serializers.DateField(required=False)
    search = serializers.CharField(required=False, allow_blank=True, max_length=120)
    mine = serializers.BooleanField(required=False)
    review_eligible = serializers.BooleanField(required=False)
    page = serializers.IntegerField(required=False, min_value=1)
    page_size = serializers.IntegerField(required=False, min_value=1, max_value=50)
    ordering = serializers.ChoiceField(
        required=False,
        choices=[
            "created_at",
            "-created_at",
            "flight__departure_time",
            "-flight__departure_time",
            "total_amount",
            "-total_amount",
        ],
    )

    def validate(self, attrs: dict) -> dict:
        dep_from = attrs.get("departure_from")
        dep_to = attrs.get("departure_to")
        if dep_from and dep_to and dep_from > dep_to:
            raise serializers.ValidationError(
                {"departure_from": "Start date cannot be after end date."}
            )
        return attrs


class BookingCreateSerializer(serializers.Serializer):
    """Input validation for booking creation (price/status are server-controlled)."""

    flight = serializers.UUIDField()
    seats = serializers.IntegerField(min_value=1)


class BookingPaySerializer(serializers.Serializer):
    """Input validation for simulated payment (outcome is server-controlled)."""

    payment_method = serializers.ChoiceField(
        choices=Payment.PaymentMethod.choices,
        default=Payment.PaymentMethod.CARD,
    )


class BookingActionResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()
    booking = BookingSerializer()

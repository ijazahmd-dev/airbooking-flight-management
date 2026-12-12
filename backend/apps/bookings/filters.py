"""Django-filter definitions for user My Trips and admin booking management."""

from datetime import datetime, time, timedelta

import django_filters
from django.db.models import Q, QuerySet
from django.utils import timezone

from apps.flights.models import Flight
from .models import Booking, Payment


class BookingFilter(django_filters.FilterSet):
    """FilterSet for booking status, payment status, trip timeframe, and departure dates."""

    booking_status = django_filters.ChoiceFilter(
        field_name="booking_status",
        choices=Booking.BookingStatus.choices,
    )
    payment_status = django_filters.ChoiceFilter(
        method="filter_payment_status",
        choices=Payment.PaymentStatus.choices,
    )
    trip_type = django_filters.ChoiceFilter(
        method="filter_trip_type",
        choices=[("upcoming", "Upcoming"), ("past", "Past")],
    )
    departure_from = django_filters.DateFilter(method="filter_departure_from")
    departure_to = django_filters.DateFilter(method="filter_departure_to")
    review_eligible = django_filters.BooleanFilter(method="filter_review_eligible")

    class Meta:
        model = Booking
        fields = [
            "booking_status",
            "payment_status",
            "trip_type",
            "departure_from",
            "departure_to",
            "review_eligible",
        ]

    def filter_payment_status(
        self, queryset: QuerySet[Booking], name: str, value: str
    ) -> QuerySet[Booking]:
        if value == Payment.PaymentStatus.PENDING:
            return queryset.filter(
                Q(payment__payment_status=Payment.PaymentStatus.PENDING)
                | Q(
                    payment__isnull=True,
                    booking_status=Booking.BookingStatus.PENDING_PAYMENT,
                )
            )
        return queryset.filter(payment__payment_status=value)

    def filter_trip_type(
        self, queryset: QuerySet[Booking], name: str, value: str
    ) -> QuerySet[Booking]:
        now = timezone.now()
        if value == "upcoming":
            return queryset.filter(flight__departure_time__gte=now)
        if value == "past":
            return queryset.filter(flight__departure_time__lt=now)
        return queryset

    def filter_departure_from(
        self, queryset: QuerySet[Booking], name: str, value
    ) -> QuerySet[Booking]:
        if not value:
            return queryset
        tz = timezone.get_current_timezone()
        start_dt = timezone.make_aware(datetime.combine(value, time.min), tz)
        return queryset.filter(flight__departure_time__gte=start_dt)

    def filter_departure_to(
        self, queryset: QuerySet[Booking], name: str, value
    ) -> QuerySet[Booking]:
        if not value:
            return queryset
        tz = timezone.get_current_timezone()
        end_dt = timezone.make_aware(datetime.combine(value, time.min), tz) + timedelta(days=1)
        return queryset.filter(flight__departure_time__lt=end_dt)

    def filter_review_eligible(
        self, queryset: QuerySet[Booking], name: str, value: bool | None
    ) -> QuerySet[Booking]:
        if value is not True:
            return queryset
        now = timezone.now()
        return (
            queryset.filter(
                booking_status=Booking.BookingStatus.CONFIRMED,
                review__isnull=True,
            )
            .exclude(flight__flight_status=Flight.FlightStatus.CANCELLED)
            .filter(
                Q(flight__flight_status=Flight.FlightStatus.LANDED)
                | Q(flight__arrival_time__lte=now)
            )
        )


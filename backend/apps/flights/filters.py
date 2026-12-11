"""Django-filter definitions for public flight search and admin management."""

from datetime import datetime, time, timedelta

import django_filters
from django.db.models import Q, QuerySet
from django.utils import timezone

from .models import Flight


class FlightFilter(django_filters.FilterSet):
    """Reusable FilterSet for searching and filtering flights."""

    origin = django_filters.CharFilter(method="filter_origin")
    destination = django_filters.CharFilter(method="filter_destination")
    departure_date = django_filters.DateFilter(method="filter_departure_date")
    return_date = django_filters.DateFilter(method="filter_return_date")
    min_price = django_filters.NumberFilter(field_name="ticket_price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="ticket_price", lookup_expr="lte")
    min_seats = django_filters.NumberFilter(field_name="available_seats", lookup_expr="gte")
    airline = django_filters.CharFilter(method="filter_airline")
    status = django_filters.ChoiceFilter(
        field_name="flight_status",
        choices=Flight.FlightStatus.choices,
    )

    class Meta:
        model = Flight
        fields = [
            "origin",
            "destination",
            "departure_date",
            "return_date",
            "min_price",
            "max_price",
            "min_seats",
            "airline",
            "status",
        ]

    def filter_origin(self, queryset: QuerySet[Flight], name: str, value: str) -> QuerySet[Flight]:
        cleaned = value.strip()
        if not cleaned:
            return queryset
        return queryset.filter(
            Q(origin_iata__iexact=cleaned) | Q(origin__icontains=cleaned)
        )

    def filter_destination(
        self, queryset: QuerySet[Flight], name: str, value: str
    ) -> QuerySet[Flight]:
        cleaned = value.strip()
        if not cleaned:
            return queryset
        return queryset.filter(
            Q(destination_iata__iexact=cleaned) | Q(destination__icontains=cleaned)
        )

    def filter_departure_date(
        self, queryset: QuerySet[Flight], name: str, value
    ) -> QuerySet[Flight]:
        if not value:
            return queryset
        tz = timezone.get_current_timezone()
        start_dt = timezone.make_aware(datetime.combine(value, time.min), tz)
        end_dt = start_dt + timedelta(days=1)
        return queryset.filter(departure_time__gte=start_dt, departure_time__lt=end_dt)

    def filter_return_date(
        self, queryset: QuerySet[Flight], name: str, value
    ) -> QuerySet[Flight]:
        # Accepted for search query compatibility; Phase 3 searches outbound flights only.
        return queryset

    def filter_airline(self, queryset: QuerySet[Flight], name: str, value: str) -> QuerySet[Flight]:
        cleaned = value.strip()
        if not cleaned:
            return queryset
        return queryset.filter(
            Q(airline_iata__iexact=cleaned) | Q(airline__icontains=cleaned)
        )

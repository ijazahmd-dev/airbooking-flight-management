"""Django-filter definitions for public flight search and admin management."""

from datetime import datetime, time, timedelta

import django_filters
from django.db.models import Q, QuerySet
from django.utils import timezone

from .catalog import (
    extract_iata_token,
    find_matching_airline_iatas,
    find_matching_airport_iatas,
)
from .models import Flight


LOCATION_ALIASES: dict[str, tuple[str, ...]] = {
    "kochi": ("kochi", "cochin", "cok"),
    "cochin": ("cochin", "kochi", "cok"),
    "delhi": ("delhi", "new delhi", "del"),
    "new delhi": ("new delhi", "delhi", "del"),
    "bengaluru": ("bengaluru", "bangalore", "blr"),
    "bangalore": ("bangalore", "bengaluru", "blr"),
    "mumbai": ("mumbai", "bombay", "bom"),
    "bombay": ("bombay", "mumbai", "bom"),
    "chennai": ("chennai", "madras", "maa"),
    "madras": ("madras", "chennai", "maa"),
    "kolkata": ("kolkata", "calcutta", "ccu"),
    "calcutta": ("calcutta", "kolkata", "ccu"),
    "hyderabad": ("hyderabad", "hyd"),
    "trivandrum": ("trivandrum", "thiruvananthapuram", "trv"),
    "thiruvananthapuram": ("thiruvananthapuram", "trivandrum", "trv"),
    "kozhikode": ("kozhikode", "calicut", "ccj"),
    "calicut": ("calicut", "kozhikode", "ccj"),
    "dubai": ("dubai", "dxb"),
    "london": ("london", "lhr", "lgw"),
    "singapore": ("singapore", "sin"),
}


def _build_location_query(iata_field: str, name_field: str, value: str) -> Q | None:
    """Match an airport by IATA code, airport name, city alias, or formatted label."""
    cleaned = value.strip()
    if not cleaned:
        return None
    terms = list(LOCATION_ALIASES.get(cleaned.lower(), (cleaned,)))
    matched_iatas = find_matching_airport_iatas(cleaned)
    query = Q()
    if matched_iatas:
        query |= Q(**{f"{iata_field}__in": matched_iatas})
    for term in terms:
        query |= Q(**{f"{iata_field}__iexact": term}) | Q(**{f"{name_field}__icontains": term})
    return query


class FlightFilter(django_filters.FilterSet):
    """Reusable FilterSet for searching and filtering flights."""

    origin = django_filters.CharFilter(method="filter_origin")
    destination = django_filters.CharFilter(method="filter_destination")
    departure_date = django_filters.DateFilter(method="filter_departure_date")
    tz_offset = django_filters.NumberFilter(method="filter_tz_offset")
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
            "tz_offset",
            "return_date",
            "min_price",
            "max_price",
            "min_seats",
            "airline",
            "status",
        ]

    def filter_origin(self, queryset: QuerySet[Flight], name: str, value: str) -> QuerySet[Flight]:
        query = _build_location_query("origin_iata", "origin", value)
        return queryset.filter(query) if query is not None else queryset

    def filter_destination(
        self, queryset: QuerySet[Flight], name: str, value: str
    ) -> QuerySet[Flight]:
        query = _build_location_query("destination_iata", "destination", value)
        return queryset.filter(query) if query is not None else queryset

    def filter_departure_date(
        self, queryset: QuerySet[Flight], name: str, value
    ) -> QuerySet[Flight]:
        if not value:
            return queryset
        tz = timezone.get_current_timezone()
        start_dt = timezone.make_aware(datetime.combine(value, time.min), tz)
        # Shift UTC day bounds by browser getTimezoneOffset() minutes when provided
        # so local dates displayed in the UI match the date picker selection.
        raw_offset = self.data.get("tz_offset") if hasattr(self, "data") else None
        if raw_offset not in (None, ""):
            try:
                offset_minutes = max(-840, min(840, int(raw_offset)))
                start_dt = start_dt + timedelta(minutes=offset_minutes)
            except (TypeError, ValueError):
                pass
        end_dt = start_dt + timedelta(days=1)
        return queryset.filter(departure_time__gte=start_dt, departure_time__lt=end_dt)

    def filter_tz_offset(self, queryset: QuerySet[Flight], name: str, value) -> QuerySet[Flight]:
        return queryset

    def filter_return_date(
        self, queryset: QuerySet[Flight], name: str, value
    ) -> QuerySet[Flight]:
        # Accepted for search query compatibility; Phase 3 searches outbound flights only.
        return queryset

    def filter_airline(self, queryset: QuerySet[Flight], name: str, value: str) -> QuerySet[Flight]:
        cleaned = value.strip()
        if not cleaned:
            return queryset
        query = (
            Q(airline_iata__iexact=cleaned)
            | Q(airline__icontains=cleaned)
            | Q(flight_number__iexact=cleaned)
            | Q(flight_iata__iexact=cleaned)
        )
        matched_iatas = find_matching_airline_iatas(cleaned)
        if matched_iatas:
            query |= Q(airline_iata__in=matched_iatas)
        extracted = extract_iata_token(cleaned)
        if extracted:
            query |= Q(airline_iata__iexact=extracted)
        if any(ch.isdigit() for ch in cleaned):
            query |= Q(flight_number__icontains=cleaned) | Q(flight_iata__icontains=cleaned)
        return queryset.filter(query)

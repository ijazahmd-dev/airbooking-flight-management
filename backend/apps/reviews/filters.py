"""Django-filter definitions for administrative review moderation."""

import django_filters

from .models import FlightReview


class AdminReviewFilter(django_filters.FilterSet):
    """FilterSet for admin review filtering by visibility, rating, and flight."""

    is_visible = django_filters.BooleanFilter(field_name="is_visible")
    rating = django_filters.NumberFilter(field_name="rating")
    flight = django_filters.UUIDFilter(field_name="flight_id")

    class Meta:
        model = FlightReview
        fields = ["is_visible", "rating", "flight"]


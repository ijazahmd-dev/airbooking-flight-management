"""URL routes for public flight search and admin flight management."""

from django.urls import path

from .views import (
    AdminFlightAirLabsImportView,
    AdminFlightDetailView,
    AdminFlightListCreateView,
    PublicFlightDetailView,
    PublicFlightSearchView,
    PublicFlightStatusView,
    PublicFlightSuggestionView,
)

urlpatterns = [
    # Public flight search, details & status
    path("flights/", PublicFlightSearchView.as_view(), name="flight-list"),
    path("flights/search/", PublicFlightSearchView.as_view(), name="flight-search"),
    path("flights/suggestions/", PublicFlightSuggestionView.as_view(), name="flight-suggestions"),
    path("flights/<uuid:id>/", PublicFlightDetailView.as_view(), name="flight-detail"),
    path("flights/<uuid:id>/status/", PublicFlightStatusView.as_view(), name="flight-status"),
    # Admin flight management
    path("admin/flights/", AdminFlightListCreateView.as_view(), name="admin-flight-list-create"),
    path(
        "admin/flights/import-airlabs/",
        AdminFlightAirLabsImportView.as_view(),
        name="admin-flight-import-airlabs",
    ),
    path("admin/flights/<uuid:id>/", AdminFlightDetailView.as_view(), name="admin-flight-detail"),
]

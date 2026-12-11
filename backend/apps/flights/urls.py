"""URL routes for public flight search and admin flight management."""

from django.urls import path

from .views import (
    AdminFlightDetailView,
    AdminFlightListCreateView,
    PublicFlightDetailView,
    PublicFlightSearchView,
)

urlpatterns = [
    # Public flight search & details
    path("flights/", PublicFlightSearchView.as_view(), name="flight-list"),
    path("flights/search/", PublicFlightSearchView.as_view(), name="flight-search"),
    path("flights/<uuid:id>/", PublicFlightDetailView.as_view(), name="flight-detail"),
    # Admin flight management
    path("admin/flights/", AdminFlightListCreateView.as_view(), name="admin-flight-list-create"),
    path("admin/flights/<uuid:id>/", AdminFlightDetailView.as_view(), name="admin-flight-detail"),
]

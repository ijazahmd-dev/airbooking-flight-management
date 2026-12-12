"""URL routes for passenger flight reviews and admin moderation."""

from django.urls import path

from .views import (
    AdminReviewDetailView,
    AdminReviewHideView,
    AdminReviewListView,
    AdminReviewRestoreView,
    PublicFlightReviewListView,
    PublicFlightReviewSummaryView,
    ReviewCreateView,
    ReviewUpdateView,
)

urlpatterns = [
    path("reviews/", ReviewCreateView.as_view(), name="review-create"),
    path("reviews/<uuid:id>/", ReviewUpdateView.as_view(), name="review-update"),
    path(
        "flights/<uuid:flight_id>/reviews/",
        PublicFlightReviewListView.as_view(),
        name="flight-review-list",
    ),
    path(
        "flights/<uuid:flight_id>/reviews/summary/",
        PublicFlightReviewSummaryView.as_view(),
        name="flight-review-summary",
    ),
    path("admin/reviews/", AdminReviewListView.as_view(), name="admin-review-list"),
    path("admin/reviews/<uuid:id>/", AdminReviewDetailView.as_view(), name="admin-review-detail"),
    path("admin/reviews/<uuid:id>/hide/", AdminReviewHideView.as_view(), name="admin-review-hide"),
    path(
        "admin/reviews/<uuid:id>/restore/",
        AdminReviewRestoreView.as_view(),
        name="admin-review-restore",
    ),
]


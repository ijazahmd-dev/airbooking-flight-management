"""URL routes for bookings, simulated payment, and admin booking listing."""

from django.urls import path

from .views import (
    AdminBookingListView,
    BookingCancelView,
    BookingDetailView,
    BookingListCreateView,
    BookingPayView,
)

urlpatterns = [
    path("bookings/", BookingListCreateView.as_view(), name="booking-list-create"),
    path("bookings/<uuid:id>/", BookingDetailView.as_view(), name="booking-detail"),
    path("bookings/<uuid:id>/pay/", BookingPayView.as_view(), name="booking-pay"),
    path("bookings/<uuid:id>/cancel/", BookingCancelView.as_view(), name="booking-cancel"),
    path("admin/bookings/", AdminBookingListView.as_view(), name="admin-booking-list"),
]

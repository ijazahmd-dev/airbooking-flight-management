"""Django admin registration for Booking and Payment models."""

from django.contrib import admin

from .models import Booking, Payment


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        "booking_reference",
        "user",
        "flight",
        "seats",
        "total_amount",
        "booking_status",
        "seats_restored",
        "created_at",
    )
    list_filter = ("booking_status", "seats_restored", "created_at")
    search_fields = ("booking_reference", "user__email", "flight__flight_number")
    readonly_fields = (
        "id",
        "booking_reference",
        "user",
        "flight",
        "seats",
        "unit_price",
        "total_amount",
        "created_at",
        "updated_at",
    )
    ordering = ("-created_at",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "transaction_reference",
        "booking",
        "amount",
        "payment_method",
        "payment_status",
        "created_at",
    )
    list_filter = ("payment_status", "payment_method")
    search_fields = ("transaction_reference", "booking__booking_reference")
    readonly_fields = ("id", "transaction_reference", "created_at", "updated_at")
    ordering = ("-created_at",)

"""Django admin registration for Flight model."""

from django.contrib import admin

from .models import Flight


@admin.register(Flight)
class FlightAdmin(admin.ModelAdmin):
    list_display = (
        "flight_number",
        "airline",
        "origin_iata",
        "destination_iata",
        "departure_time",
        "ticket_price",
        "available_seats",
        "total_seats",
        "flight_status",
    )
    list_filter = ("flight_status", "airline", "origin_iata", "destination_iata")
    search_fields = ("flight_number", "flight_iata", "airline", "origin", "origin_iata", "destination", "destination_iata")
    ordering = ("departure_time",)
    readonly_fields = ("id", "created_at", "updated_at")

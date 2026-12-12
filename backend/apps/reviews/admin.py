from django.contrib import admin

from .models import FlightReview


@admin.register(FlightReview)
class FlightReviewAdmin(admin.ModelAdmin):
    list_display = ("flight", "booking", "user", "rating", "is_visible", "created_at")
    list_filter = ("is_visible", "rating")
    search_fields = ("booking__booking_reference", "flight__flight_number", "user__email", "comment")
    readonly_fields = ("id", "booking", "user", "flight", "created_at", "updated_at")


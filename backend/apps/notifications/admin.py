from django.contrib import admin

from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "notification_type",
        "recipient_email",
        "status",
        "attempt_count",
        "created_at",
        "sent_at",
    )
    list_filter = ("notification_type", "status", "created_at")
    search_fields = (
        "idempotency_key",
        "recipient_email",
        "subject",
        "booking__booking_reference",
        "flight__flight_number",
    )
    readonly_fields = (
        "id",
        "idempotency_key",
        "created_at",
        "sent_at",
        "updated_at",
    )


"""Serializers for administrator inspection and retry of email notifications."""

from rest_framework import serializers

from .models import FORBIDDEN_SNAPSHOT_KEYS, Notification


def _redact_snapshot(snapshot: object) -> dict:
    """Defense-in-depth scrubbing of context snapshots before API serialization."""
    if not isinstance(snapshot, dict):
        return {}
    cleaned: dict = {}
    for key, val in snapshot.items():
        key_lower = str(key).strip().lower()
        if key_lower in FORBIDDEN_SNAPSHOT_KEYS or any(
            blocked in key_lower
            for blocked in ("password", "cvv", "secret", "api_key", "card_number")
        ):
            continue
        cleaned[key] = _redact_snapshot(val) if isinstance(val, dict) else val
    return cleaned


class AdminNotificationSerializer(serializers.ModelSerializer):
    """Full administrator audit representation without sensitive credentials."""

    user_full_name = serializers.CharField(source="user.full_name", read_only=True)
    booking_reference = serializers.CharField(
        source="booking.booking_reference",
        read_only=True,
        allow_null=True,
    )
    flight_number = serializers.CharField(
        source="flight.flight_number",
        read_only=True,
        allow_null=True,
    )
    context_snapshot = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = (
            "id",
            "user",
            "user_full_name",
            "booking",
            "booking_reference",
            "flight",
            "flight_number",
            "notification_type",
            "idempotency_key",
            "recipient_email",
            "subject",
            "context_snapshot",
            "status",
            "attempt_count",
            "last_error",
            "created_at",
            "sent_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_context_snapshot(self, obj: Notification) -> dict:
        return _redact_snapshot(obj.context_snapshot)


class AdminNotificationRetryResponseSerializer(serializers.Serializer):
    """Response payload for manual admin retry of a failed notification."""

    detail = serializers.CharField()
    notification = AdminNotificationSerializer()


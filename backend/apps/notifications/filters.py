import django_filters

from .models import Notification


class AdminNotificationFilter(django_filters.FilterSet):
    """Filter administrative notification audit logs by status, type, and date range."""

    status = django_filters.ChoiceFilter(choices=Notification.NotificationStatus.choices)
    notification_type = django_filters.ChoiceFilter(
        choices=Notification.NotificationType.choices
    )
    created_from = django_filters.DateFilter(
        field_name="created_at__date",
        lookup_expr="gte",
    )
    created_to = django_filters.DateFilter(
        field_name="created_at__date",
        lookup_expr="lte",
    )

    class Meta:
        model = Notification
        fields = ["status", "notification_type", "created_from", "created_to"]


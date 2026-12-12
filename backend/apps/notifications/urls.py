from django.urls import path

from .views import (
    AdminNotificationDetailView,
    AdminNotificationListView,
    AdminNotificationRetryView,
)

urlpatterns = [
    path(
        "admin/notifications/",
        AdminNotificationListView.as_view(),
        name="admin-notification-list",
    ),
    path(
        "admin/notifications/<uuid:id>/",
        AdminNotificationDetailView.as_view(),
        name="admin-notification-detail",
    ),
    path(
        "admin/notifications/<uuid:id>/retry/",
        AdminNotificationRetryView.as_view(),
        name="admin-notification-retry",
    ),
]


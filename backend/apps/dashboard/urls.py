"""URL routes for admin dashboard analytics."""

from django.urls import path

from .views import AdminDashboardStatsView

urlpatterns = [
    path(
        "admin/dashboard/stats/",
        AdminDashboardStatsView.as_view(),
        name="admin-dashboard-stats",
    ),
]

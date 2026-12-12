"""Root URL configuration for AirBooking."""

from django.contrib import admin
from django.core.cache import cache
from django.db import connections
from django.urls import include, path
from drf_spectacular.utils import extend_schema
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


class HealthCheckSerializer(serializers.Serializer):
    status = serializers.CharField()
    database = serializers.CharField()
    redis = serializers.CharField()


@extend_schema(
    tags=["System"],
    summary="Health check",
    responses={200: HealthCheckSerializer, 503: HealthCheckSerializer},
)
@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    """Verify PostgreSQL and Redis connectivity."""
    db_ok = False
    redis_ok = False

    try:
        with connections["default"].cursor() as cursor:
            cursor.execute("SELECT 1")
            db_ok = cursor.fetchone() == (1,)
    except Exception:
        db_ok = False

    try:
        cache.set("airbooking:health", "ok", timeout=10)
        redis_ok = cache.get("airbooking:health") == "ok"
    except Exception:
        redis_ok = False

    healthy = db_ok and redis_ok
    return Response(
        {
            "status": "ok" if healthy else "degraded",
            "database": "connected" if db_ok else "error",
            "redis": "connected" if redis_ok else "error",
        },
        status=status.HTTP_200_OK if healthy else status.HTTP_503_SERVICE_UNAVAILABLE,
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("api/", include("apps.accounts.urls")),
    path("api/", include("apps.flights.urls")),
    path("api/", include("apps.bookings.urls")),
    path("api/", include("apps.dashboard.urls")),
    path("api/", include("apps.reviews.urls")),
    path("api/", include("apps.notifications.urls")),
]


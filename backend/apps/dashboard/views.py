"""HTTP views for the administrator dashboard."""

from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminUserRole
from .serializers import AdminDashboardStatsSerializer, DashboardQuerySerializer
from .services import get_admin_dashboard_stats


class AdminDashboardStatsView(APIView):
    """Return aggregated platform statistics, trends, and recent activity for admins."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Dashboard"],
        summary="Get admin dashboard statistics and analytics",
        parameters=[DashboardQuerySerializer],
        responses={
            200: AdminDashboardStatsSerializer,
            400: OpenApiResponse(description="Invalid query parameters"),
            403: OpenApiResponse(description="Administrator privileges required"),
        },
    )
    def get(self, request: Request) -> Response:
        query_serializer = DashboardQuerySerializer(data=request.query_params)
        query_serializer.is_valid(raise_exception=True)

        days = query_serializer.validated_data["days"]
        payload = get_admin_dashboard_stats(days=days)
        serializer = AdminDashboardStatsSerializer(payload)
        return Response(serializer.data, status=status.HTTP_200_OK)

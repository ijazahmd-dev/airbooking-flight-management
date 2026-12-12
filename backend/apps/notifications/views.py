"""Administrator API views for listing, inspecting, and retrying email notifications."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminUserRole
from apps.accounts.serializers import ErrorDetailSerializer
from .filters import AdminNotificationFilter
from .models import Notification
from .pagination import NotificationPagination
from .serializers import (
    AdminNotificationRetryResponseSerializer,
    AdminNotificationSerializer,
)
from .services import NotificationServiceError, retry_failed_notification


@extend_schema(
    tags=["Admin Notifications"],
    summary="List platform email notifications (Admin)",
    parameters=[
        OpenApiParameter(
            name="status",
            type=str,
            enum=Notification.NotificationStatus.values,
            required=False,
        ),
        OpenApiParameter(
            name="notification_type",
            type=str,
            enum=Notification.NotificationType.values,
            required=False,
        ),
        OpenApiParameter(name="created_from", type=str, required=False),
        OpenApiParameter(name="created_to", type=str, required=False),
        OpenApiParameter(name="search", type=str, required=False),
    ],
    responses={200: AdminNotificationSerializer(many=True)},
)
class AdminNotificationListView(generics.ListAPIView):
    """Administrator paginated listing of outbox email notifications."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminNotificationSerializer
    pagination_class = NotificationPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = AdminNotificationFilter
    search_fields = [
        "recipient_email",
        "subject",
        "booking__booking_reference",
        "flight__flight_number",
        "user__first_name",
        "user__last_name",
        "last_error",
    ]
    ordering_fields = ["created_at", "sent_at", "attempt_count", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return Notification.objects.select_related("user", "booking", "flight")


@extend_schema(
    tags=["Admin Notifications"],
    summary="Get email notification details (Admin)",
    responses={
        200: AdminNotificationSerializer,
        404: OpenApiResponse(description="Notification not found"),
    },
)
class AdminNotificationDetailView(generics.RetrieveAPIView):
    """Administrator inspection view for a single notification audit record."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminNotificationSerializer
    queryset = Notification.objects.select_related("user", "booking", "flight")
    lookup_field = "id"


class AdminNotificationRetryView(APIView):
    """Manually requeue an eligible FAILED notification for delivery."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Notifications"],
        summary="Retry a failed email notification (Admin)",
        request=None,
        responses={
            200: AdminNotificationRetryResponseSerializer,
            400: OpenApiResponse(
                response=ErrorDetailSerializer,
                description="Notification is not in FAILED status",
            ),
            404: OpenApiResponse(
                response=ErrorDetailSerializer,
                description="Notification not found",
            ),
            409: OpenApiResponse(
                response=ErrorDetailSerializer,
                description="Notification currently processing",
            ),
        },
    )
    def post(self, request: Request, id) -> Response:
        try:
            notification = retry_failed_notification(notification_id=id)
        except NotificationServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": "Failed notification has been requeued for delivery.",
                "notification": AdminNotificationSerializer(notification).data,
            },
            status=status.HTTP_200_OK,
        )


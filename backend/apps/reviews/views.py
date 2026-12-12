"""HTTP views for passenger reviews, flight rating summaries, and admin moderation."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminUserRole, IsApprovedUser
from apps.accounts.serializers import ErrorDetailSerializer
from apps.flights.models import Flight
from .filters import AdminReviewFilter
from .models import FlightReview
from .pagination import ReviewPagination
from .permissions import IsReviewOwner
from .serializers import (
    AdminReviewModerationResponseSerializer,
    AdminReviewSerializer,
    FlightReviewSummarySerializer,
    MyReviewSerializer,
    PublicReviewSerializer,
    ReviewCreateSerializer,
    ReviewUpdateSerializer,
)
from .services import (
    ReviewServiceError,
    create_review,
    get_flight_review_summary,
    set_review_visibility,
    update_review,
)


class ReviewCreateView(APIView):
    """Submit a new review for an eligible completed booking."""

    permission_classes = [IsApprovedUser]
    throttle_scope = "review_create"

    @extend_schema(
        tags=["Reviews"],
        summary="Submit a flight review",
        request=ReviewCreateSerializer,
        responses={
            201: MyReviewSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Eligibility or validation error"),
            403: OpenApiResponse(response=ErrorDetailSerializer, description="Forbidden"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Booking not found"),
            409: OpenApiResponse(response=ErrorDetailSerializer, description="Review already exists"),
        },
    )
    def post(self, request: Request) -> Response:
        serializer = ReviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            review = create_review(
                user=request.user,
                booking_id=data["booking"],
                rating=data["rating"],
                comment=data.get("comment", ""),
            )
        except ReviewServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(MyReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class ReviewUpdateView(APIView):
    """Update rating and/or comment for an existing review owned by the caller."""

    permission_classes = [IsReviewOwner]
    http_method_names = ["patch", "options", "head"]

    @extend_schema(
        tags=["Reviews"],
        summary="Update own flight review",
        request=ReviewUpdateSerializer,
        responses={
            200: MyReviewSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation error"),
            403: OpenApiResponse(response=ErrorDetailSerializer, description="Forbidden"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Review not found"),
        },
    )
    def patch(self, request: Request, id) -> Response:
        review_obj = generics.get_object_or_404(FlightReview, pk=id)
        self.check_object_permissions(request, review_obj)

        serializer = ReviewUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            updated = update_review(
                review_id=id,
                acting_user=request.user,
                rating=data.get("rating"),
                comment=data.get("comment"),
            )
        except ReviewServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(MyReviewSerializer(updated).data, status=status.HTTP_200_OK)


@extend_schema(
    tags=["Reviews"],
    summary="List visible public reviews for a flight",
    responses={
        200: PublicReviewSerializer(many=True),
        404: OpenApiResponse(description="Flight not found"),
    },
)
class PublicFlightReviewListView(generics.ListAPIView):
    """Public paginated listing of visible passenger reviews for a specific flight."""

    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = PublicReviewSerializer
    pagination_class = ReviewPagination

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return FlightReview.objects.none()
        flight_id = self.kwargs["flight_id"]
        generics.get_object_or_404(Flight, pk=flight_id)
        return (
            FlightReview.objects.filter(flight_id=flight_id, is_visible=True)
            .select_related("user")
            .order_by("-created_at")
        )


class PublicFlightReviewSummaryView(APIView):
    """Public aggregated rating summary and 1-5 distribution for a flight."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Reviews"],
        summary="Get rating summary for a flight",
        responses={
            200: FlightReviewSummarySerializer,
            404: OpenApiResponse(description="Flight not found"),
        },
    )
    def get(self, request: Request, flight_id) -> Response:
        generics.get_object_or_404(Flight, pk=flight_id)
        summary = get_flight_review_summary(flight_id)
        return Response(FlightReviewSummarySerializer(summary).data, status=status.HTTP_200_OK)


@extend_schema(
    tags=["Admin Reviews"],
    summary="List all passenger reviews (Admin)",
    parameters=[
        OpenApiParameter(name="is_visible", type=bool, required=False),
        OpenApiParameter(name="rating", type=int, required=False),
        OpenApiParameter(name="flight", type=str, required=False),
        OpenApiParameter(name="search", type=str, required=False),
    ],
    responses={200: AdminReviewSerializer(many=True)},
)
class AdminReviewListView(generics.ListAPIView):
    """Admin paginated listing of all flight reviews for moderation."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminReviewSerializer
    pagination_class = ReviewPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = AdminReviewFilter
    search_fields = [
        "comment",
        "booking__booking_reference",
        "user__email",
        "user__first_name",
        "user__last_name",
        "flight__flight_number",
        "flight__airline",
        "flight__origin_iata",
        "flight__destination_iata",
    ]
    ordering_fields = ["created_at", "rating", "updated_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return FlightReview.objects.select_related("booking", "user", "flight")


@extend_schema(
    tags=["Admin Reviews"],
    summary="Get review details (Admin)",
    responses={
        200: AdminReviewSerializer,
        404: OpenApiResponse(description="Review not found"),
    },
)
class AdminReviewDetailView(generics.RetrieveAPIView):
    """Admin retrieval of a single review record."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminReviewSerializer
    queryset = FlightReview.objects.select_related("booking", "user", "flight")
    lookup_field = "id"


class AdminReviewHideView(APIView):
    """Hide a passenger review from public listings and rating summaries."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Reviews"],
        summary="Hide a flight review",
        request=None,
        responses={
            200: AdminReviewModerationResponseSerializer,
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Review not found"),
        },
    )
    def post(self, request: Request, id) -> Response:
        try:
            review = set_review_visibility(review_id=id, is_visible=False)
        except ReviewServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
        return Response(
            {
                "detail": "Review has been hidden from public listings.",
                "review": AdminReviewSerializer(review).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminReviewRestoreView(APIView):
    """Restore a previously hidden passenger review."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Reviews"],
        summary="Restore a hidden flight review",
        request=None,
        responses={
            200: AdminReviewModerationResponseSerializer,
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Review not found"),
        },
    )
    def post(self, request: Request, id) -> Response:
        try:
            review = set_review_visibility(review_id=id, is_visible=True)
        except ReviewServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
        return Response(
            {
                "detail": "Review has been restored to public listings.",
                "review": AdminReviewSerializer(review).data,
            },
            status=status.HTTP_200_OK,
        )

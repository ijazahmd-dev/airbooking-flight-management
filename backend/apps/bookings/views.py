"""HTTP views for booking creation, retrieval, simulated payment, cancellation, and admin listing."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsAdminUserRole, IsApprovedUser
from apps.accounts.serializers import ErrorDetailSerializer
from .filters import BookingFilter
from .models import Booking
from .pagination import BookingPagination
from .permissions import IsBookingOwnerOrAdmin
from .serializers import (
    BookingActionResponseSerializer,
    BookingCreateSerializer,
    BookingPaySerializer,
    BookingQuerySerializer,
    BookingSerializer,
)
from .services import (
    BookingServiceError,
    cancel_booking,
    create_booking,
    process_simulated_payment,
)


class BookingListCreateView(generics.ListCreateAPIView):
    """List bookings (with filtering/sorting/pagination) or reserve seats on a flight."""

    permission_classes = [IsApprovedUser]
    pagination_class = BookingPagination

    def initial(self, request, *args, **kwargs):
        self.throttle_scope = "booking_create" if request.method == "POST" else None
        super().initial(request, *args, **kwargs)
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = BookingFilter
    search_fields = [
        "booking_reference",
        "flight__flight_number",
        "flight__airline",
        "flight__origin",
        "flight__origin_iata",
        "flight__destination",
        "flight__destination_iata",
    ]
    ordering_fields = [
        "created_at",
        "flight__departure_time",
        "total_amount",
    ]
    ordering = ["-created_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Booking.objects.none()
        base_qs = Booking.objects.select_related("flight", "payment", "user", "review")
        mine_param = self.request.query_params.get("mine", "").lower()
        if self.request.user.role == User.Role.ADMIN and mine_param not in {"1", "true"}:
            return base_qs
        return base_qs.filter(user=self.request.user)

    def get_serializer_class(self):
        if self.request.method == "POST":
            return BookingCreateSerializer
        return BookingSerializer

    @extend_schema(
        tags=["Bookings"],
        summary="List bookings",
        description="Approved users retrieve their own bookings; administrators retrieve all bookings unless mine=true.",
        parameters=[BookingQuerySerializer],
        responses={
            200: BookingSerializer(many=True),
            400: OpenApiResponse(description="Invalid filter parameters"),
        },
    )
    def get(self, request, *args, **kwargs):
        query_validator = BookingQuerySerializer(data=request.query_params)
        query_validator.is_valid(raise_exception=True)
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Bookings"],
        summary="Create a booking (reserve seats)",
        request=BookingCreateSerializer,
        responses={
            201: BookingSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation or seat availability error"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Flight not found"),
        },
    )
    def post(self, request: Request, *args, **kwargs) -> Response:
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            booking = create_booking(
                user=request.user,
                flight_id=data["flight"],
                seats=data["seats"],
            )
        except BookingServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=["Bookings"],
    summary="Retrieve booking details",
    responses={
        200: BookingSerializer,
        403: OpenApiResponse(description="Forbidden"),
        404: OpenApiResponse(description="Booking not found"),
    },
)
class BookingDetailView(generics.RetrieveAPIView):
    """Retrieve a single booking belonging to the caller (or any booking for admin)."""

    permission_classes = [IsBookingOwnerOrAdmin]
    serializer_class = BookingSerializer
    queryset = Booking.objects.select_related("flight", "payment", "user", "review")
    lookup_field = "id"


class BookingPayView(APIView):
    """Process a simulated payment for a PENDING_PAYMENT booking."""

    permission_classes = [IsBookingOwnerOrAdmin]
    throttle_scope = "booking_pay"

    @extend_schema(
        tags=["Bookings"],
        summary="Process simulated payment for a booking",
        request=BookingPaySerializer,
        responses={
            200: BookingActionResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Invalid booking state or duplicate payment"),
            403: OpenApiResponse(response=ErrorDetailSerializer, description="Forbidden"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Booking not found"),
        },
    )
    def post(self, request: Request, id) -> Response:
        serializer = BookingPaySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            booking = process_simulated_payment(
                booking_id=id,
                acting_user=request.user,
                payment_method=serializer.validated_data["payment_method"],
            )
        except BookingServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        message = (
            "Payment succeeded and booking is confirmed."
            if booking.booking_status == Booking.BookingStatus.CONFIRMED
            else "Payment failed. Reserved seats have been restored."
        )
        return Response(
            {
                "detail": message,
                "booking": BookingSerializer(booking).data,
            },
            status=status.HTTP_200_OK,
        )


class BookingCancelView(APIView):
    """Cancel an eligible booking and restore reserved seats atomically."""

    permission_classes = [IsBookingOwnerOrAdmin]

    @extend_schema(
        tags=["Bookings"],
        summary="Cancel a booking",
        request=None,
        responses={
            200: BookingActionResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Booking cannot be cancelled"),
            403: OpenApiResponse(response=ErrorDetailSerializer, description="Forbidden"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="Booking not found"),
        },
    )
    def post(self, request: Request, id) -> Response:
        try:
            booking = cancel_booking(booking_id=id, acting_user=request.user)
        except BookingServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": "Booking cancelled and reserved seats have been restored.",
                "booking": BookingSerializer(booking).data,
            },
            status=status.HTTP_200_OK,
        )


@extend_schema(
    tags=["Admin Bookings"],
    summary="List all platform bookings (Admin)",
    parameters=[BookingQuerySerializer],
    responses={
        200: BookingSerializer(many=True),
        400: OpenApiResponse(description="Invalid filter parameters"),
    },
)
class AdminBookingListView(generics.ListAPIView):
    """Administrator read-only listing of all bookings with search and filtering."""

    permission_classes = [IsAdminUserRole]
    serializer_class = BookingSerializer
    pagination_class = BookingPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = BookingFilter
    search_fields = [
        "booking_reference",
        "user__email",
        "user__first_name",
        "user__last_name",
        "flight__flight_number",
        "flight__airline",
        "flight__origin_iata",
        "flight__destination_iata",
    ]
    ordering_fields = [
        "created_at",
        "flight__departure_time",
        "total_amount",
    ]
    ordering = ["-created_at"]

    def get_queryset(self):
        return Booking.objects.select_related("flight", "payment", "user", "review")

    def list(self, request, *args, **kwargs):
        query_validator = BookingQuerySerializer(data=request.query_params)
        query_validator.is_valid(raise_exception=True)
        return super().list(request, *args, **kwargs)

"""HTTP views for public flight search and admin flight management."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.authentication import OptionalJWTAuthentication
from apps.accounts.permissions import IsAdminUserRole
from apps.accounts.serializers import ErrorDetailSerializer
from apps.accounts.throttling import NonAdminScopedRateThrottle
from .catalog import search_airline_suggestions, search_airport_suggestions
from .filters import FlightFilter
from .models import Flight
from .pagination import FlightPagination
from .serializers import (
    AdminAirLabsImportResponseSerializer,
    AdminAirLabsImportSerializer,
    AdminFlightSerializer,
    AdminFlightWriteSerializer,
    FlightSearchQuerySerializer,
    FlightStatusQuerySerializer,
    FlightStatusResponseSerializer,
    FlightSuggestionQuerySerializer,
    FlightSuggestionResponseSerializer,
    PublicFlightSerializer,
)
from .services import (
    FlightServiceError,
    create_flight,
    delete_flight,
    get_flight_status,
    import_flights_from_airlabs,
    maybe_sync_route_from_airlabs,
    update_flight,
)


@extend_schema(
    tags=["Flights"],
    summary="Search public flights",
    parameters=[FlightSearchQuerySerializer],
    responses={
        200: PublicFlightSerializer(many=True),
        400: OpenApiResponse(description="Invalid search parameters"),
    },
)
class PublicFlightSearchView(generics.ListAPIView):
    """Public paginated flight search excluding cancelled flights."""

    permission_classes = [AllowAny]
    authentication_classes = [OptionalJWTAuthentication]
    serializer_class = PublicFlightSerializer
    pagination_class = FlightPagination
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_class = FlightFilter
    ordering_fields = [
        "departure_time",
        "arrival_time",
        "ticket_price",
        "available_seats",
    ]
    ordering = ["departure_time"]

    def get_queryset(self):
        return Flight.objects.exclude(flight_status=Flight.FlightStatus.CANCELLED)

    def list(self, request, *args, **kwargs):
        query_validator = FlightSearchQuerySerializer(data=request.query_params)
        query_validator.is_valid(raise_exception=True)
        maybe_sync_route_from_airlabs(
            origin=query_validator.validated_data.get("origin", ""),
            destination=query_validator.validated_data.get("destination", ""),
            departure_date=query_validator.validated_data.get("departure_date"),
            tz_offset=query_validator.validated_data.get("tz_offset"),
        )
        return super().list(request, *args, **kwargs)


@extend_schema(
    tags=["Flights"],
    summary="Get public flight details",
    responses={
        200: PublicFlightSerializer,
        404: OpenApiResponse(description="Flight not found"),
    },
)
class PublicFlightDetailView(generics.RetrieveAPIView):
    """Public detail endpoint for a single flight."""

    permission_classes = [AllowAny]
    authentication_classes = [OptionalJWTAuthentication]
    serializer_class = PublicFlightSerializer
    queryset = Flight.objects.all()
    lookup_field = "id"


class PublicFlightStatusView(APIView):
    """Public normalized flight status endpoint with Redis caching and AirLabs/demo fallback."""

    permission_classes = [AllowAny]
    authentication_classes = [OptionalJWTAuthentication]
    throttle_scope = "flight_status"

    @extend_schema(
        tags=["Flights"],
        summary="Get real-time or fallback flight status",
        parameters=[FlightStatusQuerySerializer],
        responses={
            200: FlightStatusResponseSerializer,
            400: OpenApiResponse(description="Invalid query parameter"),
            404: OpenApiResponse(description="Flight not found"),
        },
    )
    def get(self, request, id) -> Response:
        query_validator = FlightStatusQuerySerializer(data=request.query_params)
        query_validator.is_valid(raise_exception=True)

        flight = generics.get_object_or_404(Flight, pk=id)
        force_refresh = query_validator.validated_data["refresh"]
        payload = get_flight_status(flight, force_refresh=force_refresh)
        return Response(payload, status=status.HTTP_200_OK)


class PublicFlightSuggestionView(APIView):
    """Public autocomplete endpoint for worldwide airports and commercial airlines."""

    permission_classes = [AllowAny]
    authentication_classes = [OptionalJWTAuthentication]
    throttle_classes = [NonAdminScopedRateThrottle]
    throttle_scope = "flight_suggestions"

    @extend_schema(
        tags=["Flights"],
        summary="Suggest worldwide airports or airlines",
        parameters=[FlightSuggestionQuerySerializer],
        responses={200: FlightSuggestionResponseSerializer},
    )
    def get(self, request) -> Response:
        query_validator = FlightSuggestionQuerySerializer(data=request.query_params)
        query_validator.is_valid(raise_exception=True)
        kind = query_validator.validated_data["type"]
        q = query_validator.validated_data["q"]
        limit = query_validator.validated_data["limit"]

        if kind == "airline":
            results = search_airline_suggestions(q, limit=limit)
        else:
            results = search_airport_suggestions(q, limit=limit)
        return Response({"results": results}, status=status.HTTP_200_OK)


class AdminFlightListCreateView(generics.ListCreateAPIView):
    """Admin endpoint to list/filter all flights or create a new flight."""

    permission_classes = [IsAdminUserRole]
    pagination_class = FlightPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = FlightFilter
    search_fields = [
        "flight_number",
        "flight_iata",
        "airline",
        "airline_iata",
        "origin",
        "origin_iata",
        "destination",
        "destination_iata",
    ]
    ordering_fields = [
        "departure_time",
        "arrival_time",
        "ticket_price",
        "available_seats",
        "created_at",
    ]
    ordering = ["departure_time"]

    def get_queryset(self):
        return Flight.objects.all()

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminFlightWriteSerializer
        return AdminFlightSerializer

    @extend_schema(
        tags=["Admin Flights"],
        summary="List all flights for administration",
        parameters=[
            OpenApiParameter(name="search", type=str, required=False),
            OpenApiParameter(name="status", type=str, enum=Flight.FlightStatus.values, required=False),
            OpenApiParameter(name="origin", type=str, required=False),
            OpenApiParameter(name="destination", type=str, required=False),
            OpenApiParameter(name="departure_date", type=str, required=False),
        ],
        responses={200: AdminFlightSerializer(many=True)},
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Admin Flights"],
        summary="Create a new flight",
        request=AdminFlightWriteSerializer,
        responses={
            201: AdminFlightSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation error"),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = AdminFlightWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            flight = create_flight(serializer.validated_data)
        except FlightServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
        return Response(
            AdminFlightSerializer(flight).data,
            status=status.HTTP_201_CREATED,
        )


class AdminFlightDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Admin endpoint to retrieve, update, or delete a flight."""

    permission_classes = [IsAdminUserRole]
    queryset = Flight.objects.all()
    lookup_field = "id"
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_serializer_class(self):
        if self.request.method == "PATCH":
            return AdminFlightWriteSerializer
        return AdminFlightSerializer

    @extend_schema(
        tags=["Admin Flights"],
        summary="Get flight details (Admin)",
        responses={
            200: AdminFlightSerializer,
            404: OpenApiResponse(description="Flight not found"),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Admin Flights"],
        summary="Update flight details (Admin)",
        request=AdminFlightWriteSerializer,
        responses={
            200: AdminFlightSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation error"),
            404: OpenApiResponse(description="Flight not found"),
        },
    )
    def patch(self, request, *args, **kwargs):
        flight = self.get_object()
        serializer = AdminFlightWriteSerializer(
            flight,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        try:
            updated = update_flight(flight, serializer.validated_data)
        except FlightServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
        return Response(AdminFlightSerializer(updated).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Admin Flights"],
        summary="Delete a flight (Admin)",
        responses={
            204: OpenApiResponse(description="Flight deleted"),
            409: OpenApiResponse(response=ErrorDetailSerializer, description="Flight has existing bookings"),
            404: OpenApiResponse(description="Flight not found"),
        },
    )
    def delete(self, request, *args, **kwargs):
        flight = self.get_object()
        try:
            delete_flight(flight)
        except FlightServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminFlightAirLabsImportView(APIView):
    """Admin endpoint to import real flight schedules from AirLabs API v9 (/schedules)."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Flights"],
        summary="Import live flight schedules from AirLabs",
        request=AdminAirLabsImportSerializer,
        responses={
            200: AdminAirLabsImportResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation error"),
            502: OpenApiResponse(response=ErrorDetailSerializer, description="Provider error"),
            503: OpenApiResponse(response=ErrorDetailSerializer, description="AirLabs unavailable"),
        },
    )
    def post(self, request) -> Response:
        serializer = AdminAirLabsImportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            summary = import_flights_from_airlabs(
                origin_iata=data["origin_iata"],
                destination_iata=data["destination_iata"],
                airline_iata=data["airline_iata"],
                limit=data["limit"],
                default_price=data["default_price"],
                default_seats=data["default_seats"],
                schedule_days_ahead=data["schedule_days_ahead"],
            )
        except FlightServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": (
                    f"AirLabs import completed: {summary['created']} created, "
                    f"{summary['updated']} updated ({summary['fetched']} fetched)."
                ),
                **summary,
            },
            status=status.HTTP_200_OK,
        )

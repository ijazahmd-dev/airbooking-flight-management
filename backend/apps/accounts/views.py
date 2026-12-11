"""HTTP views for authentication and admin user approval endpoints."""

from django.conf import settings
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.filters import SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import User
from .permissions import IsAdminUserRole, IsApprovedUser
from .serializers import (
    AccessTokenResponseSerializer,
    AdminUserActionResponseSerializer,
    AdminUserSerializer,
    AuthTokenResponseSerializer,
    ErrorDetailSerializer,
    LoginSerializer,
    MessageResponseSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    RegistrationResponseSerializer,
    UserProfileSerializer,
)
from .services import (
    AccountServiceError,
    approve_user,
    authenticate_approved_user,
    blacklist_refresh_token,
    clear_refresh_cookie,
    issue_tokens_for_user,
    refresh_user_tokens,
    register_user,
    reject_user,
    set_refresh_cookie,
)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CSRFTokenView(APIView):
    """Issue and set the CSRF cookie for browser clients."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Authentication"],
        summary="Obtain CSRF cookie",
        responses={200: MessageResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        get_token(request)
        return Response({"detail": "CSRF cookie set."}, status=status.HTTP_200_OK)


class RegisterView(APIView):
    """Public registration endpoint creating a PENDING user."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth_register"

    @extend_schema(
        tags=["Authentication"],
        summary="Register a new user account",
        request=RegisterSerializer,
        responses={
            201: RegistrationResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Validation error"),
        },
    )
    def post(self, request: Request) -> Response:
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        try:
            user = register_user(
                first_name=data["first_name"],
                last_name=data["last_name"],
                email=data["email"],
                password=data["password"],
            )
        except AccountServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": "Registration successful. Your account is pending administrator approval.",
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    """Authenticate an approved user and set the HttpOnly refresh cookie."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth_login"

    @extend_schema(
        tags=["Authentication"],
        summary="Log in with email and password",
        request=LoginSerializer,
        responses={
            200: AuthTokenResponseSerializer,
            401: OpenApiResponse(response=ErrorDetailSerializer, description="Invalid credentials"),
            403: OpenApiResponse(
                response=ErrorDetailSerializer,
                description="Account pending, rejected, inactive, or CSRF check failed",
            ),
        },
    )
    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        try:
            user = authenticate_approved_user(
                email=data["email"],
                password=data["password"],
            )
        except AccountServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        access_token, refresh_token = issue_tokens_for_user(user)
        response = Response(
            {
                "access": access_token,
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        set_refresh_cookie(response, refresh_token)
        return response


@method_decorator(csrf_protect, name="dispatch")
class CookieTokenRefreshView(APIView):
    """Rotate HttpOnly refresh cookie and return a fresh short-lived access token."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth_refresh"

    @extend_schema(
        tags=["Authentication"],
        summary="Refresh access token from HttpOnly cookie",
        request=None,
        responses={
            200: AccessTokenResponseSerializer,
            401: OpenApiResponse(response=ErrorDetailSerializer, description="Missing or invalid refresh token"),
            403: OpenApiResponse(response=ErrorDetailSerializer, description="CSRF check failed or account not approved"),
        },
    )
    def post(self, request: Request) -> Response:
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        try:
            new_access, new_refresh = refresh_user_tokens(raw_refresh)
        except AccountServiceError as exc:
            response = Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )
            clear_refresh_cookie(response)
            return response

        response = Response({"access": new_access}, status=status.HTTP_200_OK)
        set_refresh_cookie(response, new_refresh)
        return response


@method_decorator(csrf_protect, name="dispatch")
class LogoutView(APIView):
    """Blacklist current refresh token cookie and clear it."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Authentication"],
        summary="Log out and clear refresh token cookie",
        request=None,
        responses={
            200: MessageResponseSerializer,
            403: OpenApiResponse(response=ErrorDetailSerializer, description="CSRF check failed"),
        },
    )
    def post(self, request: Request) -> Response:
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        blacklist_refresh_token(raw_refresh)
        response = Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)
        clear_refresh_cookie(response)
        return response


class MeView(APIView):
    """Retrieve or update the authenticated approved user's profile."""

    permission_classes = [IsApprovedUser]

    @extend_schema(
        tags=["Authentication"],
        summary="Get authenticated user profile",
        responses={
            200: UserProfileSerializer,
            401: OpenApiResponse(description="Authentication credentials were not provided"),
        },
    )
    def get(self, request: Request) -> Response:
        return Response(UserProfileSerializer(request.user).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Authentication"],
        summary="Update authenticated user's name",
        request=ProfileUpdateSerializer,
        responses={
            200: UserProfileSerializer,
            400: OpenApiResponse(description="Validation error"),
        },
    )
    def patch(self, request: Request) -> Response:
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserProfileSerializer(request.user).data, status=status.HTTP_200_OK)


@extend_schema(
    tags=["Admin Users"],
    summary="List pending user registrations",
    responses={200: AdminUserSerializer(many=True)},
)
class PendingUsersListView(generics.ListAPIView):
    """Paginated list of users awaiting administrator approval."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminUserSerializer
    filter_backends = [SearchFilter]
    search_fields = ["email", "first_name", "last_name"]

    def get_queryset(self):
        return User.objects.filter(approval_status=User.ApprovalStatus.PENDING).order_by("-date_joined")


@extend_schema(
    tags=["Admin Users"],
    summary="List all user accounts",
    parameters=[
        OpenApiParameter(name="approval_status", type=str, enum=User.ApprovalStatus.values, required=False),
        OpenApiParameter(name="role", type=str, enum=User.Role.values, required=False),
        OpenApiParameter(name="search", type=str, required=False),
    ],
    responses={200: AdminUserSerializer(many=True)},
)
class AdminUsersListView(generics.ListAPIView):
    """Paginated list of all users with optional status/role filtering."""

    permission_classes = [IsAdminUserRole]
    serializer_class = AdminUserSerializer
    filter_backends = [SearchFilter]
    search_fields = ["email", "first_name", "last_name"]

    def get_queryset(self):
        queryset = User.objects.all().order_by("-date_joined")
        approval_status = self.request.query_params.get("approval_status")
        role = self.request.query_params.get("role")
        if approval_status in User.ApprovalStatus.values:
            queryset = queryset.filter(approval_status=approval_status)
        if role in User.Role.values:
            queryset = queryset.filter(role=role)
        return queryset


class ApproveUserView(APIView):
    """Approve a pending user account and enqueue an activation email."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Users"],
        summary="Approve a pending user",
        request=None,
        responses={
            200: AdminUserActionResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Invalid user state or target"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="User not found"),
        },
    )
    def post(self, request: Request, user_id) -> Response:
        try:
            user = approve_user(user_id=user_id, acting_admin=request.user)
        except AccountServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": "User account approved successfully.",
                "user": AdminUserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class RejectUserView(APIView):
    """Reject a pending user account."""

    permission_classes = [IsAdminUserRole]

    @extend_schema(
        tags=["Admin Users"],
        summary="Reject a pending user",
        request=None,
        responses={
            200: AdminUserActionResponseSerializer,
            400: OpenApiResponse(response=ErrorDetailSerializer, description="Invalid user state or target"),
            404: OpenApiResponse(response=ErrorDetailSerializer, description="User not found"),
        },
    )
    def post(self, request: Request, user_id) -> Response:
        try:
            user = reject_user(user_id=user_id, acting_admin=request.user)
        except AccountServiceError as exc:
            return Response(
                {"detail": exc.detail, "code": exc.code},
                status=exc.http_status,
            )

        return Response(
            {
                "detail": "User account rejected.",
                "user": AdminUserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )

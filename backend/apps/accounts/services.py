"""Business logic services for authentication and user approval workflows."""

import logging
from typing import Any

from django.conf import settings
from django.contrib.auth.models import update_last_login
from django.db import transaction
from django.http import HttpResponse
from rest_framework import status
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User
from .tasks import send_account_activation_email, send_account_rejection_email

logger = logging.getLogger(__name__)


class AccountServiceError(Exception):
    """Domain error carrying HTTP status code and structured machine error code."""

    def __init__(
        self,
        detail: str,
        code: str,
        http_status: int = status.HTTP_400_BAD_REQUEST,
    ) -> None:
        self.detail = detail
        self.code = code
        self.http_status = http_status
        super().__init__(detail)


def approved_user_authentication_rule(user: User | None) -> bool:
    """Simple JWT rule: only active and approved users may authenticate."""
    return bool(
        user is not None
        and user.is_active
        and user.approval_status == User.ApprovalStatus.APPROVED
    )


def register_user(
    *,
    first_name: str,
    last_name: str,
    email: str,
    password: str,
) -> User:
    """Create a standard user account with PENDING approval status."""
    normalized_email = User.objects.normalize_email(email).strip().lower()
    if User.objects.filter(email__iexact=normalized_email).exists():
        raise AccountServiceError(
            detail="A user with this email address already exists.",
            code="EMAIL_ALREADY_EXISTS",
            http_status=status.HTTP_400_BAD_REQUEST,
        )

    return User.objects.create_user(
        email=normalized_email,
        password=password,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        role=User.Role.USER,
        approval_status=User.ApprovalStatus.PENDING,
        is_staff=False,
        is_superuser=False,
        is_active=True,
    )


def authenticate_approved_user(*, email: str, password: str) -> User:
    """Validate credentials and enforce active + APPROVED status before token issue."""
    normalized_email = User.objects.normalize_email(email).strip().lower()
    user = User.objects.filter(email__iexact=normalized_email).first()

    if user is None or not user.check_password(password):
        raise AccountServiceError(
            detail="Invalid email or password.",
            code="INVALID_CREDENTIALS",
            http_status=status.HTTP_401_UNAUTHORIZED,
        )

    if not user.is_active:
        raise AccountServiceError(
            detail="This account has been deactivated.",
            code="ACCOUNT_INACTIVE",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    if user.approval_status == User.ApprovalStatus.PENDING:
        raise AccountServiceError(
            detail="Your account is pending administrator approval.",
            code="ACCOUNT_PENDING",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    if user.approval_status == User.ApprovalStatus.REJECTED:
        raise AccountServiceError(
            detail="Your account registration has been rejected.",
            code="ACCOUNT_REJECTED",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    if user.approval_status != User.ApprovalStatus.APPROVED:
        raise AccountServiceError(
            detail="Your account is not approved to log in.",
            code="ACCOUNT_NOT_APPROVED",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    return user


def issue_tokens_for_user(user: User) -> tuple[str, str]:
    """Generate JWT access and refresh tokens for an approved user."""
    refresh = RefreshToken.for_user(user)
    if settings.SIMPLE_JWT.get("UPDATE_LAST_LOGIN"):
        update_last_login(None, user)
    return str(refresh.access_token), str(refresh)


def refresh_user_tokens(raw_refresh_token: str | None) -> tuple[str, str]:
    """Validate, rotate, and blacklist previous refresh token for approved users."""
    if not raw_refresh_token:
        raise AccountServiceError(
            detail="Refresh token cookie was not provided.",
            code="REFRESH_TOKEN_MISSING",
            http_status=status.HTTP_401_UNAUTHORIZED,
        )

    serializer = TokenRefreshSerializer(data={"refresh": raw_refresh_token})
    try:
        serializer.is_valid(raise_exception=True)
    except TokenError as exc:
        raise AccountServiceError(
            detail="Refresh token is invalid, expired, or revoked.",
            code="INVALID_REFRESH_TOKEN",
            http_status=status.HTTP_401_UNAUTHORIZED,
        ) from exc
    except Exception as exc:
        raise AccountServiceError(
            detail="Refresh token is invalid, expired, or revoked.",
            code="INVALID_REFRESH_TOKEN",
            http_status=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    validated: dict[str, Any] = serializer.validated_data
    new_access = validated["access"]
    new_refresh = validated.get("refresh", raw_refresh_token)

    try:
        token_obj = RefreshToken(new_refresh)
        user_id = token_obj.get(settings.SIMPLE_JWT["USER_ID_CLAIM"])
        user = User.objects.get(pk=user_id)
    except (TokenError, User.DoesNotExist) as exc:
        raise AccountServiceError(
            detail="User associated with token no longer exists or token is invalid.",
            code="INVALID_REFRESH_TOKEN",
            http_status=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    if not approved_user_authentication_rule(user):
        blacklist_refresh_token(new_refresh)
        raise AccountServiceError(
            detail="Account is no longer active or approved.",
            code="ACCOUNT_NOT_APPROVED",
            http_status=status.HTTP_403_FORBIDDEN,
        )

    return new_access, new_refresh


def blacklist_refresh_token(raw_refresh_token: str | None) -> None:
    """Safely blacklist a refresh token if present and valid."""
    if not raw_refresh_token:
        return
    try:
        token = RefreshToken(raw_refresh_token)
        token.blacklist()
    except TokenError:
        # Token already expired, malformed, or previously blacklisted.
        return


def set_refresh_cookie(response: HttpResponse, refresh_token: str) -> None:
    """Attach the HttpOnly refresh token cookie to an HTTP response."""
    max_age = int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())
    response.set_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=settings.JWT_REFRESH_COOKIE_SECURE,
        samesite=settings.JWT_REFRESH_COOKIE_SAMESITE,
        path=settings.JWT_REFRESH_COOKIE_PATH,
    )


def clear_refresh_cookie(response: HttpResponse) -> None:
    """Remove the HttpOnly refresh token cookie from the client."""
    response.delete_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        path=settings.JWT_REFRESH_COOKIE_PATH,
        samesite=settings.JWT_REFRESH_COOKIE_SAMESITE,
    )


def _enqueue_email_task(task_callable, user_id: str, action_label: str) -> None:
    """Dispatch an account notification task without failing the transaction on broker error."""
    try:
        task_callable(user_id)
    except Exception:
        logger.exception(
            "Unable to enqueue %s email task for user %s; decision remains committed.",
            action_label,
            user_id,
        )


def dispatch_activation_email(user_id: str) -> None:
    """Dispatch Celery activation email without letting broker errors fail approval."""
    _enqueue_email_task(send_account_activation_email.delay, user_id, "activation")


def dispatch_rejection_email(user_id: str) -> None:
    """Dispatch Celery rejection email without letting broker errors fail rejection."""
    _enqueue_email_task(send_account_rejection_email.delay, user_id, "rejection")


def _validate_admin_target_for_review(target_user: User, acting_admin: User) -> None:
    if target_user.id == acting_admin.id:
        raise AccountServiceError(
            detail="Administrators cannot approve or reject their own account.",
            code="CANNOT_MODIFY_SELF",
            http_status=status.HTTP_400_BAD_REQUEST,
        )
    if target_user.role == User.Role.ADMIN or target_user.is_superuser:
        raise AccountServiceError(
            detail="Administrator accounts cannot be modified through the approval workflow.",
            code="CANNOT_MODIFY_ADMIN",
            http_status=status.HTTP_400_BAD_REQUEST,
        )
    if not target_user.is_active:
        raise AccountServiceError(
            detail="Inactive accounts cannot be processed through the approval workflow.",
            code="ACCOUNT_INACTIVE",
            http_status=status.HTTP_400_BAD_REQUEST,
        )


def approve_user(*, user_id, acting_admin: User) -> User:
    """Approve a pending user account and enqueue an activation email on commit."""
    with transaction.atomic():
        target_user = User.objects.select_for_update().filter(pk=user_id).first()
        if target_user is None:
            raise AccountServiceError(
                detail="User not found.",
                code="USER_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        _validate_admin_target_for_review(target_user, acting_admin)

        if target_user.approval_status == User.ApprovalStatus.APPROVED:
            raise AccountServiceError(
                detail="This user account is already approved.",
                code="ALREADY_APPROVED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if target_user.approval_status == User.ApprovalStatus.REJECTED:
            raise AccountServiceError(
                detail="Rejected accounts cannot be approved directly.",
                code="ALREADY_REJECTED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        target_user.approval_status = User.ApprovalStatus.APPROVED
        target_user.save(update_fields=["approval_status"])

        approved_user_id = str(target_user.id)
        transaction.on_commit(lambda: dispatch_activation_email(approved_user_id))

    return target_user


def reject_user(*, user_id, acting_admin: User) -> User:
    """Reject a pending user account."""
    with transaction.atomic():
        target_user = User.objects.select_for_update().filter(pk=user_id).first()
        if target_user is None:
            raise AccountServiceError(
                detail="User not found.",
                code="USER_NOT_FOUND",
                http_status=status.HTTP_404_NOT_FOUND,
            )

        _validate_admin_target_for_review(target_user, acting_admin)

        if target_user.approval_status == User.ApprovalStatus.REJECTED:
            raise AccountServiceError(
                detail="This user account is already rejected.",
                code="ALREADY_REJECTED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )
        if target_user.approval_status == User.ApprovalStatus.APPROVED:
            raise AccountServiceError(
                detail="Approved accounts cannot be rejected through this endpoint.",
                code="ALREADY_APPROVED",
                http_status=status.HTTP_400_BAD_REQUEST,
            )

        target_user.approval_status = User.ApprovalStatus.REJECTED
        target_user.save(update_fields=["approval_status"])

        rejected_user_id = str(target_user.id)
        transaction.on_commit(lambda: dispatch_rejection_email(rejected_user_id))

    return target_user

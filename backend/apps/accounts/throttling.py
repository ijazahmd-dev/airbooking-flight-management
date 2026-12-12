"""Custom DRF throttle classes that apply limits to public and regular users while exempting admins."""

from rest_framework.throttling import ScopedRateThrottle, UserRateThrottle

from .models import User


def _is_authenticated_admin(request) -> bool:
    user = getattr(request, "user", None)
    return bool(
        user
        and getattr(user, "is_authenticated", False)
        and getattr(user, "role", None) == User.Role.ADMIN
    )


class NonAdminUserRateThrottle(UserRateThrottle):
    """Apply the general authenticated user rate limit to non-admin accounts."""

    def allow_request(self, request, view):
        if _is_authenticated_admin(request):
            return True
        return super().allow_request(request, view)


class NonAdminScopedRateThrottle(ScopedRateThrottle):
    """Apply endpoint-specific rate limits while keeping administrator workflows unthrottled."""

    def allow_request(self, request, view):
        if _is_authenticated_admin(request):
            return True
        return super().allow_request(request, view)


"""Object-level and role-based permissions for bookings."""

from rest_framework.permissions import BasePermission

from apps.accounts.models import User
from apps.accounts.permissions import IsApprovedUser


class IsBookingOwnerOrAdmin(BasePermission):
    """Allow approved users to access their own bookings, or admins to access any booking."""

    message = "You do not have permission to access this booking."

    def has_permission(self, request, view) -> bool:
        return IsApprovedUser().has_permission(request, view)

    def has_object_permission(self, request, view, obj) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (obj.user_id == user.id or user.role == User.Role.ADMIN)
        )

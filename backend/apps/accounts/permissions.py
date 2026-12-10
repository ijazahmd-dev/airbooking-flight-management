"""Access control permissions for AirBooking accounts."""

from rest_framework.permissions import BasePermission

from .models import User


class IsApprovedUser(BasePermission):
    """Allow access only to authenticated, active, and admin-approved users."""

    message = "Your account must be approved by an administrator to access this resource."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == User.ApprovalStatus.APPROVED
        )


class IsAdminUserRole(BasePermission):
    """Allow access only to active, approved administrators."""

    message = "Administrator privileges are required to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == User.ApprovalStatus.APPROVED
            and user.role == User.Role.ADMIN
        )

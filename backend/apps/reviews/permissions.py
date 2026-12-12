"""Permissions for review submission, editing, and admin moderation."""

from rest_framework.permissions import BasePermission

from apps.accounts.models import User
from apps.accounts.permissions import IsApprovedUser


class IsReviewOwner(BasePermission):
    """Allow approved users to modify only their own flight reviews."""

    message = "You do not have permission to modify this review."

    def has_permission(self, request, view) -> bool:
        return IsApprovedUser().has_permission(request, view)

    def has_object_permission(self, request, view, obj) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == User.ApprovalStatus.APPROVED
            and obj.user_id == user.id
        )


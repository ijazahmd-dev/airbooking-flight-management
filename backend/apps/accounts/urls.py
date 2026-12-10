"""URL routes for accounts authentication and admin user approval."""

from django.urls import path

from .views import (
    AdminUsersListView,
    ApproveUserView,
    CookieTokenRefreshView,
    CSRFTokenView,
    LoginView,
    LogoutView,
    MeView,
    PendingUsersListView,
    RegisterView,
    RejectUserView,
)

urlpatterns = [
    # Authentication
    path("auth/csrf/", CSRFTokenView.as_view(), name="auth-csrf"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="auth-token-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    # Admin user management
    path("admin/users/pending/", PendingUsersListView.as_view(), name="admin-users-pending"),
    path("admin/users/", AdminUsersListView.as_view(), name="admin-users-list"),
    path("admin/users/<uuid:user_id>/approve/", ApproveUserView.as_view(), name="admin-user-approve"),
    path("admin/users/<uuid:user_id>/reject/", RejectUserView.as_view(), name="admin-user-reject"),
]

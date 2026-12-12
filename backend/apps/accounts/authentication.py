"""Custom JWT authentication enforcing approved user status."""

from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed, InvalidToken, TokenError

from .services import approved_user_authentication_rule


class ApprovedJWTAuthentication(JWTAuthentication):
    """Ensure only active, admin-approved users can authenticate with JWTs."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if not approved_user_authentication_rule(user):
            raise AuthenticationFailed(
                "User account is not active or approved.",
                code="account_not_approved",
            )
        return user


class OptionalJWTAuthentication(ApprovedJWTAuthentication):
    """Authenticate valid approved JWTs on public endpoints without rejecting anonymous/stale requests."""

    def authenticate(self, request):
        try:
            return super().authenticate(request)
        except (AuthenticationFailed, InvalidToken, TokenError):
            return None


class ApprovedJWTScheme(OpenApiAuthenticationExtension):
    """Register ApprovedJWTAuthentication with drf-spectacular OpenAPI schema."""

    target_class = "apps.accounts.authentication.ApprovedJWTAuthentication"
    name = "jwtAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }


class OptionalJWTScheme(OpenApiAuthenticationExtension):
    """Do not emit a duplicate jwtAuth scheme for OptionalJWTAuthentication on public endpoints."""

    target_class = "apps.accounts.authentication.OptionalJWTAuthentication"
    name = "optionalJwtAuth"

    def get_security_requirement(self, auto_schema):
        return {}

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }

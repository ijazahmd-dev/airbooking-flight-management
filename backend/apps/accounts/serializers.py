"""Serializers for user authentication, profile, and admin management."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User


class UserProfileSerializer(serializers.ModelSerializer):
    """Safe user profile representation without sensitive internal fields."""

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "approval_status",
            "date_joined",
        )
        read_only_fields = fields


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Allows an authenticated user to update only non-privileged profile fields."""

    class Meta:
        model = User
        fields = ("first_name", "last_name")

    def validate_first_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("First name cannot be empty.")
        return cleaned

    def validate_last_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Last name cannot be empty.")
        return cleaned


class AdminUserSerializer(serializers.ModelSerializer):
    """Administrator view of user accounts."""

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "approval_status",
            "is_active",
            "date_joined",
            "last_login",
        )
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Public registration payload validation."""

    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    password_confirm = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate_first_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("First name is required.")
        return cleaned

    def validate_last_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Last name is required.")
        return cleaned

    def validate_email(self, value: str) -> str:
        normalized = User.objects.normalize_email(value).strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email address already exists.")
        return normalized

    def validate(self, attrs: dict) -> dict:
        password = attrs.get("password", "")
        password_confirm = attrs.get("password_confirm", "")

        if password != password_confirm:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})

        candidate_user = User(
            email=attrs.get("email", ""),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        try:
            validate_password(password, user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        return attrs


class LoginSerializer(serializers.Serializer):
    """Email and password login payload."""

    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})


class RegistrationResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()
    user = UserProfileSerializer()


class AuthTokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    user = UserProfileSerializer()


class AccessTokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()


class MessageResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()


class ErrorDetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
    code = serializers.CharField(required=False)


class AdminUserActionResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()
    user = AdminUserSerializer()

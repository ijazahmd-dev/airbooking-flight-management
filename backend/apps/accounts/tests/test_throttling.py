"""Security tests for rate throttling on authentication endpoints."""

from unittest.mock import patch

from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from apps.accounts.models import User


class AuthThrottlingTests(APITestCase):
    """Verify request throttling protects login and registration endpoints."""

    def setUp(self) -> None:
        cache.clear()
        self.login_url = reverse("auth-login")
        self.user = User.objects.create_user(
            email="throttle@airbooking.local",
            password="StrongPassword123!",
            first_name="Throttle",
            last_name="Test",
            approval_status=User.ApprovalStatus.APPROVED,
        )

    def tearDown(self) -> None:
        cache.clear()

    def test_login_endpoint_enforces_rate_limit(self) -> None:
        payload = {"email": self.user.email, "password": "WrongPassword!"}
        with patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"auth_login": "2/minute"}):
            res1 = self.client.post(self.login_url, payload, format="json")
            res2 = self.client.post(self.login_url, payload, format="json")
            res3 = self.client.post(self.login_url, payload, format="json")

        self.assertEqual(res1.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(res2.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(res3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


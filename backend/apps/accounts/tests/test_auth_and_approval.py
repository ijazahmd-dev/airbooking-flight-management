"""Automated tests for authentication, JWT cookies, CSRF, admin approval, and Celery email."""

from unittest.mock import patch
import smtplib

from celery.exceptions import Retry
from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.accounts.tasks import (
    send_account_activation_email,
    send_account_rejection_email,
)


class AuthAndApprovalTests(APITestCase):
    """Comprehensive tests for Phase 2 authentication and user approval workflow."""

    def setUp(self) -> None:
        cache.clear()
        self.register_url = reverse("auth-register")
        self.login_url = reverse("auth-login")
        self.refresh_url = reverse("auth-token-refresh")
        self.logout_url = reverse("auth-logout")
        self.me_url = reverse("auth-me")
        self.csrf_url = reverse("auth-csrf")
        self.pending_users_url = reverse("admin-users-pending")
        self.admin_users_url = reverse("admin-users-list")

        self.password = "StrongPass123!"
        self.admin = User.objects.create_superuser(
            email="admin@airbooking.local",
            password=self.password,
            first_name="System",
            last_name="Admin",
        )
        self.approved_user = User.objects.create_user(
            email="approved@airbooking.local",
            password=self.password,
            first_name="Alice",
            last_name="Approved",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.pending_user = User.objects.create_user(
            email="pending@airbooking.local",
            password=self.password,
            first_name="Bob",
            last_name="Pending",
            approval_status=User.ApprovalStatus.PENDING,
        )
        self.rejected_user = User.objects.create_user(
            email="rejected@airbooking.local",
            password=self.password,
            first_name="Carl",
            last_name="Rejected",
            approval_status=User.ApprovalStatus.REJECTED,
        )
        self.inactive_user = User.objects.create_user(
            email="inactive@airbooking.local",
            password=self.password,
            first_name="Dana",
            last_name="Inactive",
            approval_status=User.ApprovalStatus.APPROVED,
            is_active=False,
        )

    def _csrf_client(self) -> tuple[APIClient, str]:
        client = APIClient(enforce_csrf_checks=True)
        resp = client.get(self.csrf_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        csrf_token = client.cookies["csrftoken"].value
        return client, csrf_token

    # ------------------------------------------------------------------
    # Registration Tests
    # ------------------------------------------------------------------
    def test_registration_creates_pending_user_without_tokens(self) -> None:
        payload = {
            "first_name": "New",
            "last_name": "Traveler",
            "email": "NewTraveler@Example.com",
            "password": self.password,
            "password_confirm": self.password,
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertNotIn(settings.JWT_REFRESH_COOKIE_NAME, response.cookies)

        user = User.objects.get(email="newtraveler@example.com")
        self.assertEqual(user.approval_status, User.ApprovalStatus.PENDING)
        self.assertEqual(user.role, User.Role.USER)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertTrue(user.check_password(self.password))

    def test_registration_rejects_duplicate_email_case_insensitive(self) -> None:
        payload = {
            "first_name": "Dup",
            "last_name": "User",
            "email": "APPROVED@AIRBOOKING.LOCAL",
            "password": self.password,
            "password_confirm": self.password,
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_registration_rejects_invalid_input(self) -> None:
        payload = {
            "first_name": "   ",
            "last_name": "User",
            "email": "not-an-email",
            "password": "123",
            "password_confirm": "456",
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_registration_cannot_assign_admin_role_or_approved_status(self) -> None:
        payload = {
            "first_name": "Hacker",
            "last_name": "Attempt",
            "email": "escalate@airbooking.local",
            "password": self.password,
            "password_confirm": self.password,
            "role": "ADMIN",
            "approval_status": "APPROVED",
            "is_staff": True,
            "is_superuser": True,
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(email="escalate@airbooking.local")
        self.assertEqual(user.role, User.Role.USER)
        self.assertEqual(user.approval_status, User.ApprovalStatus.PENDING)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)

    # ------------------------------------------------------------------
    # Login Tests
    # ------------------------------------------------------------------
    def test_approved_user_can_login(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertEqual(response.data["user"]["email"], self.approved_user.email)
        self.assertNotIn("password", response.data["user"])

        cookie = response.cookies.get(settings.JWT_REFRESH_COOKIE_NAME)
        self.assertIsNotNone(cookie)
        self.assertTrue(cookie["httponly"])

    def test_pending_user_cannot_login(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.pending_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["code"], "ACCOUNT_PENDING")
        self.assertNotIn("access", response.data)
        self.assertNotIn(settings.JWT_REFRESH_COOKIE_NAME, response.cookies)

    def test_rejected_user_cannot_login(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.rejected_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["code"], "ACCOUNT_REJECTED")
        self.assertNotIn("access", response.data)

    def test_invalid_password_rejected(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(response.data["code"], "INVALID_CREDENTIALS")

    def test_inactive_user_cannot_login(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.inactive_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["code"], "ACCOUNT_INACTIVE")

    # ------------------------------------------------------------------
    # JWT Refresh, Rotation, Blacklist, Logout & CSRF Tests
    # ------------------------------------------------------------------
    def test_jwt_refresh_rotation_blacklists_previous_token(self) -> None:
        login_res = self.client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        first_refresh = login_res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value

        refresh_res = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", refresh_res.data)
        self.assertNotIn("refresh", refresh_res.data)

        second_refresh = refresh_res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value
        self.assertNotEqual(first_refresh, second_refresh)

        # Replay of rotated-out first refresh token must fail
        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = first_refresh
        replay_res = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(replay_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_refresh_token_and_clears_cookie(self) -> None:
        login_res = self.client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": self.password},
            format="json",
        )
        refresh_val = login_res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value

        logout_res = self.client.post(self.logout_url, {}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertEqual(logout_res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value, "")

        # Attempting to use blacklisted refresh token must be rejected
        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = refresh_val
        refresh_after_logout = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(refresh_after_logout.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_missing_or_invalid_refresh_cookie_rejected(self) -> None:
        missing_res = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(missing_res.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = "not.a.valid.jwt"
        invalid_res = self.client.post(self.refresh_url, {}, format="json")
        self.assertEqual(invalid_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_csrf_protection_enforced_on_login_refresh_and_logout(self) -> None:
        client, csrf_token = self._csrf_client()

        # Without X-CSRFToken header -> 403 Forbidden
        no_csrf_login = client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(no_csrf_login.status_code, status.HTTP_403_FORBIDDEN)

        # With valid X-CSRFToken header -> 200 OK
        headers = {"HTTP_X_CSRFTOKEN": csrf_token}
        ok_login = client.post(
            self.login_url,
            {"email": self.approved_user.email, "password": self.password},
            format="json",
            **headers,
        )
        self.assertEqual(ok_login.status_code, status.HTTP_200_OK)

        # Refresh without CSRF -> 403; with CSRF -> 200
        no_csrf_refresh = client.post(self.refresh_url, {}, format="json")
        self.assertEqual(no_csrf_refresh.status_code, status.HTTP_403_FORBIDDEN)
        ok_refresh = client.post(self.refresh_url, {}, format="json", **headers)
        self.assertEqual(ok_refresh.status_code, status.HTTP_200_OK)

        # Logout without CSRF -> 403; with CSRF -> 200
        no_csrf_logout = client.post(self.logout_url, {}, format="json")
        self.assertEqual(no_csrf_logout.status_code, status.HTTP_403_FORBIDDEN)
        ok_logout = client.post(self.logout_url, {}, format="json", **headers)
        self.assertEqual(ok_logout.status_code, status.HTTP_200_OK)

    def test_me_endpoint_and_rejected_user_token_blocked(self) -> None:
        self.client.force_authenticate(user=self.approved_user)
        res = self.client.get(self.me_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["email"], self.approved_user.email)
        self.assertNotIn("password", res.data)

        patch_res = self.client.patch(
            self.me_url,
            {"first_name": "Updated", "role": "ADMIN"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.approved_user.refresh_from_db()
        self.assertEqual(self.approved_user.first_name, "Updated")
        self.assertEqual(self.approved_user.role, User.Role.USER)

        # Verify rejected user with an issued JWT cannot access /me/
        self.client.force_authenticate(user=None)
        token = str(RefreshToken.for_user(self.rejected_user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        blocked = self.client.get(self.me_url)
        self.assertEqual(blocked.status_code, status.HTTP_401_UNAUTHORIZED)

    # ------------------------------------------------------------------
    # Admin User Approval & Permission Tests
    # ------------------------------------------------------------------
    def test_admin_can_view_pending_and_all_users(self) -> None:
        self.client.force_authenticate(user=self.admin)

        pending_res = self.client.get(self.pending_users_url)
        self.assertEqual(pending_res.status_code, status.HTTP_200_OK)
        pending_emails = [u["email"] for u in pending_res.data["results"]]
        self.assertIn(self.pending_user.email, pending_emails)
        self.assertNotIn(self.approved_user.email, pending_emails)

        all_res = self.client.get(self.admin_users_url)
        self.assertEqual(all_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(all_res.data["count"], 4)

    def test_non_admin_and_unauthenticated_cannot_access_admin_endpoints(self) -> None:
        unauth_res = self.client.get(self.pending_users_url)
        self.assertEqual(unauth_res.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.approved_user)
        user_res = self.client.get(self.pending_users_url)
        self.assertEqual(user_res.status_code, status.HTTP_403_FORBIDDEN)

        approve_url = reverse("admin-user-approve", kwargs={"user_id": self.pending_user.id})
        user_approve_res = self.client.post(approve_url)
        self.assertEqual(user_approve_res.status_code, status.HTTP_403_FORBIDDEN)

    @patch("apps.accounts.services.send_account_activation_email.delay")
    def test_admin_approve_user_triggers_activation_email_on_commit(self, mock_delay) -> None:
        self.client.force_authenticate(user=self.admin)
        approve_url = reverse("admin-user-approve", kwargs={"user_id": self.pending_user.id})

        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(approve_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertEqual(self.pending_user.approval_status, User.ApprovalStatus.APPROVED)
        mock_delay.assert_called_once_with(str(self.pending_user.id))

        # Approving already-approved user must fail cleanly
        repeat_res = self.client.post(approve_url)
        self.assertEqual(repeat_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(repeat_res.data["code"], "ALREADY_APPROVED")

    @patch(
        "apps.accounts.services.send_account_activation_email.delay",
        side_effect=RuntimeError("Redis broker unreachable"),
    )
    def test_email_broker_failure_does_not_undo_approval(self, mock_delay) -> None:
        self.client.force_authenticate(user=self.admin)
        approve_url = reverse("admin-user-approve", kwargs={"user_id": self.pending_user.id})

        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(approve_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertEqual(self.pending_user.approval_status, User.ApprovalStatus.APPROVED)
        mock_delay.assert_called_once()

    @patch("apps.accounts.services.send_account_rejection_email.delay")
    def test_admin_can_reject_pending_user_and_guards_apply(self, mock_reject_delay) -> None:
        self.client.force_authenticate(user=self.admin)
        reject_url = reverse("admin-user-reject", kwargs={"user_id": self.pending_user.id})

        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(reject_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertEqual(self.pending_user.approval_status, User.ApprovalStatus.REJECTED)
        mock_reject_delay.assert_called_once_with(str(self.pending_user.id))

        # Rejecting already-rejected user fails cleanly
        repeat_res = self.client.post(reject_url)
        self.assertEqual(repeat_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(repeat_res.data["code"], "ALREADY_REJECTED")

        # Self-action is prevented
        self_reject_url = reverse("admin-user-reject", kwargs={"user_id": self.admin.id})
        self_res = self.client.post(self_reject_url)
        self.assertEqual(self_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self_res.data["code"], "CANNOT_MODIFY_SELF")

    @patch(
        "apps.accounts.services.send_account_rejection_email.delay",
        side_effect=RuntimeError("Redis broker unreachable"),
    )
    def test_rejection_email_broker_failure_does_not_undo_rejection(self, mock_delay) -> None:
        self.client.force_authenticate(user=self.admin)
        reject_url = reverse("admin-user-reject", kwargs={"user_id": self.pending_user.id})

        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(reject_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertEqual(self.pending_user.approval_status, User.ApprovalStatus.REJECTED)
        mock_delay.assert_called_once()

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="sender@airbooking.test",
    )
    def test_activation_email_task_sends_email_for_approved_user(self) -> None:
        mail.outbox.clear()
        sent = send_account_activation_email(str(self.approved_user.id))
        self.assertTrue(sent)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].from_email, "sender@airbooking.test")
        self.assertEqual(mail.outbox[0].to, [self.approved_user.email])
        self.assertIn("Approved", mail.outbox[0].subject)

        # Pending user should not receive activation email
        mail.outbox.clear()
        skipped = send_account_activation_email(str(self.pending_user.id))
        self.assertFalse(skipped)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="sender@airbooking.test",
    )
    def test_rejection_email_task_sends_email_for_rejected_user(self) -> None:
        mail.outbox.clear()
        sent = send_account_rejection_email(str(self.rejected_user.id))
        self.assertTrue(sent)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].from_email, "sender@airbooking.test")
        self.assertEqual(mail.outbox[0].to, [self.rejected_user.email])
        self.assertIn("Registration", mail.outbox[0].subject)

        # Approved user should not receive rejection email
        mail.outbox.clear()
        skipped = send_account_rejection_email(str(self.approved_user.id))
        self.assertFalse(skipped)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(
        EMAIL_HOST_USER="smtp-user@gmail.com",
        EMAIL_HOST_PASSWORD="super-secret-app-password",
    )
    @patch(
        "apps.accounts.tasks.send_mail",
        side_effect=smtplib.SMTPAuthenticationError(
            535,
            b"5.7.8 Authentication failed for smtp-user@gmail.com with super-secret-app-password",
        ),
    )
    def test_email_delivery_failure_retries_and_redacts_credentials(self, mock_send_mail) -> None:
        with patch.object(
            send_account_activation_email,
            "retry",
            side_effect=Retry("retrying"),
        ) as mock_retry:
            with self.assertLogs("apps.accounts.tasks", level="ERROR") as captured_logs:
                with self.assertRaises(Retry):
                    send_account_activation_email(str(self.approved_user.id))

        mock_send_mail.assert_called_once()
        mock_retry.assert_called_once()
        combined_logs = "\n".join(captured_logs.output)
        self.assertNotIn("super-secret-app-password", combined_logs)
        self.assertNotIn("smtp-user@gmail.com", combined_logs)
        self.assertIn("[REDACTED]", combined_logs)

    def test_smtp_settings_configured_and_hidden_from_api_responses(self) -> None:
        for attr in (
            "EMAIL_BACKEND",
            "EMAIL_HOST",
            "EMAIL_PORT",
            "EMAIL_USE_TLS",
            "EMAIL_USE_SSL",
            "EMAIL_HOST_USER",
            "EMAIL_HOST_PASSWORD",
            "DEFAULT_FROM_EMAIL",
        ):
            self.assertTrue(hasattr(settings, attr), f"Missing setting {attr}")

        self.client.force_authenticate(user=self.approved_user)
        me_res = self.client.get(self.me_url)
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertNotIn("EMAIL_HOST_PASSWORD", str(me_res.data))


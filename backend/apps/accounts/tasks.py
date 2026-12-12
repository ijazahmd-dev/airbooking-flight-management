"""Asynchronous Celery tasks for account lifecycle notifications."""

import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import User

logger = logging.getLogger(__name__)


def _sanitize_email_error(exc: Exception) -> str:
    """Return a log-safe error summary without exposing SMTP credentials."""
    detail = str(exc) or exc.__class__.__name__
    for secret in (
        getattr(settings, "EMAIL_HOST_PASSWORD", ""),
        getattr(settings, "EMAIL_HOST_USER", ""),
    ):
        if secret:
            detail = detail.replace(secret, "[REDACTED]")
    return f"{exc.__class__.__name__}: {detail}"


def _send_account_status_email(
    task,
    *,
    user_id: str,
    expected_status: str,
    subject: str,
    message_builder,
    label: str,
) -> bool:
    """Send an account status notification email and retry on delivery failure."""
    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        logger.warning("%s email skipped: user %s does not exist.", label, user_id)
        return False

    if user.approval_status != expected_status:
        logger.info(
            "%s email skipped: user %s has approval_status=%s.",
            label,
            user_id,
            user.approval_status,
        )
        return False

    try:
        send_mail(
            subject=subject,
            message=message_builder(user),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info("%s email sent to user %s.", label, user_id)
        return True
    except Exception as exc:
        logger.error(
            "Failed to send %s email for user %s (%s).",
            label.lower(),
            user_id,
            _sanitize_email_error(exc),
        )
        raise task.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def send_account_activation_email(self, user_id: str) -> bool:
    """Send an activation email once a user account is approved."""
    return _send_account_status_email(
        self,
        user_id=user_id,
        expected_status=User.ApprovalStatus.APPROVED,
        subject="Your AirBooking Account Has Been Approved",
        message_builder=lambda user: (
            f"Hello {user.first_name},\n\n"
            "Your AirBooking account has been approved by an administrator and is now active.\n"
            "You can now log in to search flights and manage your bookings.\n\n"
            "Best regards,\n"
            "The AirBooking Team"
        ),
        label="Activation",
    )


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def send_account_rejection_email(self, user_id: str) -> bool:
    """Send a notification email when a user registration is rejected."""
    return _send_account_status_email(
        self,
        user_id=user_id,
        expected_status=User.ApprovalStatus.REJECTED,
        subject="Update on Your AirBooking Account Registration",
        message_builder=lambda user: (
            f"Hello {user.first_name},\n\n"
            "Thank you for registering with AirBooking.\n"
            "After reviewing your registration request, our administrators were unable to approve your account at this time.\n"
            "If you believe this was a mistake, please contact support.\n\n"
            "Best regards,\n"
            "The AirBooking Team"
        ),
        label="Rejection",
    )

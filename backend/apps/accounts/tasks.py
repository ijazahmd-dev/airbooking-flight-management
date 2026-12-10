"""Asynchronous Celery tasks for account lifecycle notifications."""

import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import User

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def send_account_activation_email(self, user_id: str) -> bool:
    """Send an activation email once a user account is approved."""
    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        logger.warning("Activation email skipped: user %s does not exist.", user_id)
        return False

    if user.approval_status != User.ApprovalStatus.APPROVED:
        logger.info(
            "Activation email skipped: user %s has approval_status=%s.",
            user_id,
            user.approval_status,
        )
        return False

    subject = "Your AirBooking Account Has Been Approved"
    message = (
        f"Hello {user.first_name},\n\n"
        "Your AirBooking account has been approved by an administrator and is now active.\n"
        "You can now log in to search flights and manage your bookings.\n\n"
        "Best regards,\n"
        "The AirBooking Team"
    )

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info("Activation email sent to %s (%s).", user.email, user_id)
        return True
    except Exception as exc:
        logger.exception("Failed to send activation email to %s.", user.email)
        raise self.retry(exc=exc)

"""Asynchronous Celery delivery worker and periodic outbox recovery task."""

from datetime import timedelta
import logging

from celery import shared_task
from django.core.cache import cache
from django.db.models import Q
from django.utils import timezone

from .models import Notification
from .services import (
    CLAIM_STALE_SECONDS,
    MIN_RECOVERY_AGE_SECONDS,
    REDISPATCH_COOLDOWN_SECONDS,
    claim_notification_for_delivery,
    enqueue_notification_delivery,
    is_permanent_email_error,
    mark_notification_failure,
    mark_notification_sent,
    render_notification_email,
    sanitize_notification_error,
    send_rendered_email,
)

logger = logging.getLogger(__name__)

MAX_DELIVERY_RETRIES = 3
BASE_RETRY_DELAY_SECONDS = 30
RECOVERY_LOCK_KEY = "airbooking:lock:recover_pending_notifications"
RECOVERY_LOCK_TTL_SECONDS = 45


@shared_task(bind=True, max_retries=MAX_DELIVERY_RETRIES)
def send_notification_email(self, notification_id: str) -> str:
    """
    Deliver a persisted Notification via email without holding DB locks over SMTP I/O.

    Returns a short status code describing the execution outcome.
    """
    claimed = claim_notification_for_delivery(notification_id)
    if claimed is None:
        return "skipped"

    try:
        text_body, html_body = render_notification_email(claimed)
        send_rendered_email(claimed, text_body, html_body)
        mark_notification_sent(str(claimed.id))
        logger.info(
            "Delivered notification %s (%s).",
            claimed.id,
            claimed.notification_type,
        )
        return "sent"
    except Exception as exc:
        sanitized = sanitize_notification_error(exc)
        permanent = is_permanent_email_error(exc)
        retries_used = int(getattr(self.request, "retries", 0) or 0)
        exhausted = retries_used >= self.max_retries

        if permanent or exhausted:
            mark_notification_failure(
                str(claimed.id),
                error_message=sanitized,
                terminal=True,
            )
            logger.error(
                "Terminal failure delivering notification %s (%s): %s",
                claimed.id,
                claimed.notification_type,
                sanitized,
            )
            return "failed_permanent" if permanent else "failed_max_retries"

        delay = BASE_RETRY_DELAY_SECONDS * (2**retries_used)
        mark_notification_failure(
            str(claimed.id),
            error_message=sanitized,
            terminal=False,
            retry_delay_seconds=delay,
        )
        logger.warning(
            "Transient failure delivering notification %s (retry %s/%s in %ss): %s",
            claimed.id,
            retries_used + 1,
            self.max_retries,
            delay,
            sanitized,
        )
        raise self.retry(exc=exc, countdown=delay)


@shared_task(bind=True)
def recover_pending_notifications(
    self,
    *,
    min_age_seconds: int = MIN_RECOVERY_AGE_SECONDS,
    batch_size: int = 50,
) -> dict[str, int]:
    """
    Periodically recover committed PENDING notifications that were never enqueued or got stuck.

    Guards against concurrent recovery sweeps and excessive redispatching.
    """
    try:
        acquired = bool(cache.add(RECOVERY_LOCK_KEY, "1", timeout=RECOVERY_LOCK_TTL_SECONDS))
    except Exception:
        acquired = True

    if not acquired:
        return {"scanned": 0, "dispatched": 0}

    try:
        now = timezone.now()
        age_cutoff = now - timedelta(seconds=min_age_seconds)
        stale_cutoff = now - timedelta(seconds=CLAIM_STALE_SECONDS)
        cooldown_cutoff = now - timedelta(seconds=REDISPATCH_COOLDOWN_SECONDS)

        candidates = list(
            Notification.objects.filter(
                status=Notification.NotificationStatus.PENDING,
                created_at__lte=age_cutoff,
            )
            .filter(Q(next_retry_at__isnull=True) | Q(next_retry_at__lte=now))
            .filter(
                Q(processing_started_at__isnull=True)
                | Q(processing_started_at__lte=stale_cutoff)
            )
            .filter(
                Q(last_dispatched_at__isnull=True)
                | Q(last_dispatched_at__lte=cooldown_cutoff)
            )
            .order_by("created_at")[:batch_size]
        )

        dispatched = 0
        for item in candidates:
            # Clear stale crash claim so a newly queued worker can immediately claim it.
            if (
                item.processing_started_at is not None
                and item.processing_started_at <= stale_cutoff
            ):
                Notification.objects.filter(pk=item.pk).update(
                    processing_started_at=None,
                    updated_at=now,
                )
            if enqueue_notification_delivery(str(item.id)):
                dispatched += 1

        return {"scanned": len(candidates), "dispatched": dispatched}
    finally:
        try:
            cache.delete(RECOVERY_LOCK_KEY)
        except Exception:
            pass


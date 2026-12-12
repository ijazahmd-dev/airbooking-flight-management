"""Celery background tasks for quota-aware flight status synchronization."""

from datetime import timedelta
import logging

from celery import shared_task
from django.core.cache import cache
from django.utils import timezone

from .models import Flight
from .providers import ProviderError
from .services import (
    LIVE_TRACKING_FUTURE_WINDOW_HOURS,
    is_airlabs_enabled,
    record_provider_health,
    sync_flight_status,
)

logger = logging.getLogger(__name__)

SYNC_LOCK_TTL_SECONDS = 60
BATCH_SYNC_LOCK_TTL_SECONDS = 120
MAX_FLIGHTS_PER_SYNC_BATCH = 20

TERMINAL_FLIGHT_STATUSES = {
    Flight.FlightStatus.LANDED,
    Flight.FlightStatus.CANCELLED,
}


def _acquire_lock(key: str, timeout: int) -> bool:
    try:
        return bool(cache.add(key, "1", timeout=timeout))
    except Exception:
        # If Redis is temporarily unavailable, proceed safely without lock crash.
        return True


def _release_lock(key: str) -> None:
    try:
        cache.delete(key)
    except Exception:
        return


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def sync_single_flight_status(self, flight_id: str) -> str:
    """Refresh status for one eligible flight with deduplication and safe retries."""
    if not is_airlabs_enabled():
        return "disabled"

    lock_key = f"airbooking:lock:sync_flight:{flight_id}"
    if not _acquire_lock(lock_key, SYNC_LOCK_TTL_SECONDS):
        return "locked"

    try:
        flight = Flight.objects.filter(pk=flight_id).first()
        if flight is None:
            return "not_found"

        now = timezone.now()
        cutoff = now - timedelta(hours=6)
        if flight.flight_status in TERMINAL_FLIGHT_STATUSES or flight.departure_time < cutoff:
            return "skipped_historical"
        if flight.departure_time > now + timedelta(hours=LIVE_TRACKING_FUTURE_WINDOW_HOURS):
            return "skipped_future"

        try:
            sync_flight_status(flight)
            return "synced"
        except ProviderError as exc:
            record_provider_health(succeeded=False, error_message=exc.message)
            if not exc.retryable:
                logger.info(
                    "Non-retryable AirLabs error for flight %s (%s).",
                    flight.flight_number,
                    exc.code,
                )
                return f"failed:{exc.code}"
            raise self.retry(exc=exc, countdown=60 * (2**self.request.retries))
    finally:
        _release_lock(lock_key)


@shared_task(bind=True)
def sync_upcoming_flight_statuses(self) -> dict:
    """Periodically sync upcoming/active flights while respecting provider quotas."""
    if not is_airlabs_enabled():
        return {"status": "disabled", "synced": 0, "failed": 0}

    batch_lock_key = "airbooking:lock:sync_flight_batch"
    if not _acquire_lock(batch_lock_key, BATCH_SYNC_LOCK_TTL_SECONDS):
        return {"status": "locked", "synced": 0, "failed": 0}

    synced = 0
    failed = 0
    try:
        now = timezone.now()
        window_start = now - timedelta(hours=6)
        window_end = now + timedelta(hours=LIVE_TRACKING_FUTURE_WINDOW_HOURS)

        eligible_flights = list(
            Flight.objects.filter(
                departure_time__gte=window_start,
                departure_time__lte=window_end,
            )
            .exclude(flight_status__in=TERMINAL_FLIGHT_STATUSES)
            .order_by("status_last_synced_at", "departure_time")[:MAX_FLIGHTS_PER_SYNC_BATCH]
        )

        for flight in eligible_flights:
            try:
                sync_flight_status(flight)
                synced += 1
            except ProviderError as exc:
                failed += 1
                record_provider_health(succeeded=False, error_message=exc.message)
                if exc.code in {"PROVIDER_AUTH_FAILED", "PROVIDER_RATE_LIMITED", "PROVIDER_NOT_CONFIGURED"}:
                    logger.warning(
                        "Stopping batch flight status sync early due to %s.",
                        exc.code,
                    )
                    break

        return {"status": "completed", "synced": synced, "failed": failed}
    finally:
        _release_lock(batch_lock_key)

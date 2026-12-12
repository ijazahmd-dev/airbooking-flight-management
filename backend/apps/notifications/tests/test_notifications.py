"""Unit, worker concurrency, transition, and Admin API tests for notifications."""

from datetime import timedelta
from decimal import Decimal
import smtplib
from unittest.mock import patch

from django.core import mail
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.flights.models import Flight
from apps.flights.providers.base import NormalizedFlightStatus
from apps.flights.services import (
    _persist_synced_flight_status,
    sync_flight_status,
    update_flight,
)
from apps.notifications.models import Notification
from apps.notifications.services import (
    CLAIM_STALE_SECONDS,
    claim_notification_for_delivery,
    create_outbox_notification,
    render_notification_email,
    sanitize_notification_error,
)
from apps.notifications.tasks import (
    recover_pending_notifications,
    send_notification_email,
)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class NotificationSystemTests(APITestCase):
    """Verify Notification model, outbox guarantees, worker safety, transitions, and Admin APIs."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="traveler@example.com",
            password="StrongPassword123!",
            first_name="Alice",
            last_name="Thompson",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.other_user = User.objects.create_user(
            email="other@example.com",
            password="StrongPassword123!",
            first_name="Bob",
            last_name="Miller",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.admin = User.objects.create_user(
            email="admin@example.com",
            password="StrongPassword123!",
            first_name="Admin",
            last_name="Manager",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.ADMIN,
        )

        now = timezone.now()
        self.flight = Flight.objects.create(
            flight_number="AB201",
            flight_iata="AB201",
            airline="AirBooking Express",
            airline_iata="AB",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Dubai International Airport",
            destination_iata="DXB",
            departure_time=now + timedelta(hours=10),
            arrival_time=now + timedelta(hours=14),
            ticket_price=Decimal("320.00"),
            total_seats=100,
            available_seats=90,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        self.confirmed_booking = Booking.objects.create(
            booking_reference="AB-NOTIF01",
            user=self.user,
            flight=self.flight,
            seats=2,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("640.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.pending_booking = Booking.objects.create(
            booking_reference="AB-NOTIF02",
            user=self.other_user,
            flight=self.flight,
            seats=1,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("320.00"),
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )

    def test_notification_model_validation_constraints_and_idempotency(self) -> None:
        notif = Notification.objects.create(
            user=self.user,
            booking=self.confirmed_booking,
            flight=self.flight,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="model-test-1",
            recipient_email=self.user.email,
            subject="Subject",
            context_snapshot={"booking_reference": "AB-NOTIF01"},
        )
        notif.full_clean()
        self.assertIsNotNone(notif.id)
        self.assertEqual(notif.status, Notification.NotificationStatus.PENDING)
        self.assertEqual(notif.attempt_count, 0)

        # Sensitive context snapshot keys are rejected.
        bad = Notification(
            user=self.user,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="model-test-bad",
            recipient_email=self.user.email,
            subject="Bad",
            context_snapshot={"email_host_password": "secret"},
        )
        with self.assertRaises(ValidationError):
            bad.full_clean()

        # Duplicate idempotency key blocked at DB level.
        with self.assertRaises(IntegrityError):
            Notification.objects.create(
                user=self.user,
                notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
                idempotency_key="model-test-1",
                recipient_email=self.user.email,
                subject="Dup",
                context_snapshot={},
            )

    def test_transactional_outbox_commit_rollback_and_broker_failure_recovery(self) -> None:
        from django.db import transaction

        # Rollback creates no Notification row and schedules no enqueue.
        with patch("apps.notifications.services.enqueue_notification_delivery") as mock_enq:
            try:
                with transaction.atomic():
                    create_outbox_notification(
                        user=self.user,
                        booking=self.confirmed_booking,
                        flight=self.flight,
                        notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
                        idempotency_key="rollback-test",
                        subject="Should rollback",
                        context_snapshot={},
                    )
                    raise RuntimeError("Simulated DB rollback")
            except RuntimeError:
                pass
        self.assertFalse(Notification.objects.filter(idempotency_key="rollback-test").exists())
        mock_enq.assert_not_called()

        # Broker failure leaves Notification PENDING and periodic recovery redispatches it.
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=RuntimeError("Redis unreachable"),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                notif, created = create_outbox_notification(
                    user=self.user,
                    booking=self.confirmed_booking,
                    flight=self.flight,
                    notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
                    idempotency_key="broker-down-test",
                    subject="Recoverable",
                    context_snapshot={"booking_reference": "AB-NOTIF01"},
                )
        self.assertTrue(created)
        notif.refresh_from_db()
        self.assertEqual(notif.status, Notification.NotificationStatus.PENDING)

        # Backdate created_at beyond min_age and run recovery task.
        Notification.objects.filter(pk=notif.pk).update(
            created_at=timezone.now() - timedelta(minutes=2)
        )
        with patch("apps.notifications.tasks.send_notification_email.delay") as mock_delay:
            res = recover_pending_notifications.apply().get()
            self.assertEqual(res["dispatched"], 1)
            mock_delay.assert_called_once_with(str(notif.id))

            # Immediate second sweep respects redispatch cooldown without duplicate spamming.
            res2 = recover_pending_notifications.apply().get()
            self.assertEqual(res2["dispatched"], 0)
            mock_delay.assert_called_once()

    def test_delivery_worker_success_concurrency_claim_stale_recovery_and_html_escaping(self) -> None:
        notif = Notification.objects.create(
            user=self.user,
            booking=self.confirmed_booking,
            flight=self.flight,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="worker-deliver-1",
            recipient_email=self.user.email,
            subject="Booking Confirmed",
            context_snapshot={
                "customer_name": "<script>alert(1)</script> Alice",
                "booking_reference": "AB-NOTIF01",
                "airline": "AirBooking Express",
                "flight_number": "AB201",
                "origin": "COK Airport",
                "origin_iata": "COK",
                "destination": "DXB Airport",
                "destination_iata": "DXB",
                "departure_display": "TBD",
                "arrival_display": "TBD",
                "seats": 2,
                "total_amount": "640.00",
                "booking_url": "http://localhost:5173/my-trips/1",
            },
        )

        # Concurrent claim simulation: second worker cannot claim already-claimed notification.
        claimed_first = claim_notification_for_delivery(str(notif.id))
        claimed_second = claim_notification_for_delivery(str(notif.id))
        self.assertIsNotNone(claimed_first)
        self.assertIsNone(claimed_second)

        # Stale worker crash recovery allows re-claiming when claim exceeds TTL.
        Notification.objects.filter(pk=notif.id).update(
            processing_started_at=timezone.now() - timedelta(seconds=CLAIM_STALE_SECONDS + 30)
        )
        res = send_notification_email.apply(args=(str(notif.id),)).get()
        self.assertEqual(res, "sent")

        notif.refresh_from_db()
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(notif.attempt_count, 1)
        self.assertIsNotNone(notif.sent_at)
        self.assertEqual(len(mail.outbox), 1)
        html_alt = mail.outbox[0].alternatives[0][0]
        self.assertNotIn("<script>alert(1)</script>", html_alt)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", html_alt)

        # Re-running worker on already SENT notification skips cleanly.
        repeat_res = send_notification_email.apply(args=(str(notif.id),)).get()
        self.assertEqual(repeat_res, "skipped")
        self.assertEqual(len(mail.outbox), 1)

    @override_settings(
        EMAIL_HOST_PASSWORD="super-secret-smtp-password",
        EMAIL_HOST_USER="mailer@example.com",
    )
    def test_error_sanitization_transient_retry_and_permanent_failure(self) -> None:
        raw_err = smtplib.SMTPAuthenticationError(
            535,
            b"Invalid login for mailer@example.com with super-secret-smtp-password password=leak",
        )
        sanitized = sanitize_notification_error(raw_err)
        self.assertNotIn("super-secret-smtp-password", sanitized)
        self.assertNotIn("mailer@example.com", sanitized)
        self.assertIn("[REDACTED]", sanitized)

        perm_notif = Notification.objects.create(
            user=self.user,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="perm-fail-1",
            recipient_email=self.user.email,
            subject="Confirmed",
            context_snapshot={"booking_reference": "AB-NOTIF01"},
        )
        with patch(
            "apps.notifications.tasks.send_rendered_email",
            side_effect=raw_err,
        ):
            outcome = send_notification_email.apply(args=(str(perm_notif.id),)).get()
        self.assertEqual(outcome, "failed_permanent")
        perm_notif.refresh_from_db()
        self.assertEqual(perm_notif.status, Notification.NotificationStatus.FAILED)
        self.assertEqual(perm_notif.attempt_count, 1)
        self.assertNotIn("super-secret-smtp-password", perm_notif.last_error)

        # Transient failure retries via Celery and succeeds on retry when SMTP recovers.
        trans_notif = Notification.objects.create(
            user=self.user,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="trans-fail-1",
            recipient_email=self.user.email,
            subject="Confirmed",
            context_snapshot={"booking_reference": "AB-NOTIF01"},
        )
        call_counter = {"n": 0}

        def _flaky_send(n, text_body, html_body):
            call_counter["n"] += 1
            if call_counter["n"] == 1:
                raise TimeoutError("SMTP connection timed out")

        with patch("apps.notifications.tasks.send_rendered_email", side_effect=_flaky_send):
            outcome2 = send_notification_email.apply(args=(str(trans_notif.id),)).get()
        self.assertEqual(outcome2, "sent")
        trans_notif.refresh_from_db()
        self.assertEqual(trans_notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(trans_notif.attempt_count, 2)

    def test_flight_delay_and_cancellation_transitions_and_safeguards(self) -> None:
        # 1. DEMO / CACHED-stale / unmapped statuses do NOT trigger notifications.
        demo_norm = NormalizedFlightStatus(
            flight_id=str(self.flight.id),
            flight_number=self.flight.flight_number,
            flight_iata=self.flight.flight_iata,
            airline=self.flight.airline,
            airline_iata=self.flight.airline_iata,
            origin=self.flight.origin,
            origin_iata=self.flight.origin_iata,
            destination=self.flight.destination,
            destination_iata=self.flight.destination_iata,
            scheduled_departure=self.flight.departure_time.isoformat(),
            estimated_departure=(self.flight.departure_time + timedelta(minutes=30)).isoformat(),
            actual_departure=None,
            scheduled_arrival=self.flight.arrival_time.isoformat(),
            estimated_arrival=None,
            actual_arrival=None,
            departure_delay_minutes=30,
            arrival_delay_minutes=None,
            departure_terminal=None,
            departure_gate=None,
            arrival_terminal=None,
            arrival_gate=None,
            aircraft_icao=None,
            normalized_status=Flight.FlightStatus.DELAYED,
            status_mapped=True,
            provider_raw_status="delayed",
            data_source="DEMO",
            is_stale=False,
            last_updated=timezone.now().isoformat(),
        )
        _persist_synced_flight_status(self.flight, demo_norm)
        self.assertEqual(Notification.objects.count(), 0)

        stale_norm = NormalizedFlightStatus(**{**demo_norm.to_dict(), "data_source": "CACHED", "is_stale": True})
        _persist_synced_flight_status(self.flight, stale_norm)
        self.assertEqual(Notification.objects.count(), 0)

        unmapped_norm = NormalizedFlightStatus(**{**demo_norm.to_dict(), "data_source": "LIVE", "status_mapped": False})
        _persist_synced_flight_status(self.flight, unmapped_norm)
        self.assertEqual(Notification.objects.count(), 0)

        # Reset flight status to SCHEDULED cleanly before LIVE test.
        self.flight.flight_status = Flight.FlightStatus.SCHEDULED
        self.flight.departure_delay_minutes = None
        self.flight.save(update_fields=["flight_status", "departure_delay_minutes", "updated_at"])

        # 2. Genuine LIVE mapped delay creates notification for confirmed booking only.
        live_delay = NormalizedFlightStatus(
            **{**demo_norm.to_dict(), "data_source": "LIVE", "status_mapped": True, "is_stale": False}
        )
        _persist_synced_flight_status(self.flight, live_delay)
        self.assertEqual(
            Notification.objects.filter(notification_type=Notification.NotificationType.FLIGHT_DELAYED).count(),
            1,
        )
        notif = Notification.objects.get(notification_type=Notification.NotificationType.FLIGHT_DELAYED)
        self.assertEqual(notif.booking_id, self.confirmed_booking.id)

        # 3. Repeated identical LIVE sync produces zero duplicates.
        _persist_synced_flight_status(self.flight, live_delay)
        self.assertEqual(
            Notification.objects.filter(notification_type=Notification.NotificationType.FLIGHT_DELAYED).count(),
            1,
        )

        # 4. Changed delay duration produces a new notification.
        worse_delay = NormalizedFlightStatus(
            **{
                **live_delay.to_dict(),
                "departure_delay_minutes": 75,
                "estimated_departure": (self.flight.departure_time + timedelta(minutes=75)).isoformat(),
            }
        )
        _persist_synced_flight_status(self.flight, worse_delay)
        self.assertEqual(
            Notification.objects.filter(notification_type=Notification.NotificationType.FLIGHT_DELAYED).count(),
            2,
        )

        # 5. Unrelated admin flight update (ticket_price) produces zero notifications.
        before_count = Notification.objects.count()
        self.flight.refresh_from_db()
        update_flight(self.flight, {"ticket_price": Decimal("350.00")})
        self.assertEqual(Notification.objects.count(), before_count)

        # 6. Trustworthy cancellation alerts confirmed bookings without altering booking/payment/seats.
        payment = Payment.objects.create(
            booking=self.confirmed_booking,
            amount=self.confirmed_booking.total_amount,
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.CARD,
        )
        self.flight.refresh_from_db()
        seats_before = self.flight.available_seats
        update_flight(self.flight, {"flight_status": Flight.FlightStatus.CANCELLED})

        self.assertEqual(
            Notification.objects.filter(notification_type=Notification.NotificationType.FLIGHT_CANCELLED).count(),
            1,
        )
        self.confirmed_booking.refresh_from_db()
        payment.refresh_from_db()
        self.flight.refresh_from_db()
        self.assertEqual(self.confirmed_booking.booking_status, Booking.BookingStatus.CONFIRMED)
        self.assertEqual(payment.payment_status, Payment.PaymentStatus.SUCCESS)
        self.assertEqual(self.flight.available_seats, seats_before)

    def test_insignificant_delay_under_15_minutes_ignored_and_meaningful_delay_triggers(self) -> None:
        # 10-minute minor shift without transitioning to DELAYED is ignored.
        minor_shift = NormalizedFlightStatus(
            flight_id=str(self.flight.id),
            flight_number=self.flight.flight_number,
            flight_iata=self.flight.flight_iata,
            airline=self.flight.airline,
            airline_iata=self.flight.airline_iata,
            origin=self.flight.origin,
            origin_iata=self.flight.origin_iata,
            destination=self.flight.destination,
            destination_iata=self.flight.destination_iata,
            scheduled_departure=self.flight.departure_time.isoformat(),
            estimated_departure=(self.flight.departure_time + timedelta(minutes=10)).isoformat(),
            actual_departure=None,
            scheduled_arrival=self.flight.arrival_time.isoformat(),
            estimated_arrival=None,
            actual_arrival=None,
            departure_delay_minutes=10,
            arrival_delay_minutes=None,
            departure_terminal=None,
            departure_gate=None,
            arrival_terminal=None,
            arrival_gate=None,
            aircraft_icao=None,
            normalized_status=Flight.FlightStatus.SCHEDULED,
            status_mapped=True,
            provider_raw_status="scheduled",
            data_source="LIVE",
            is_stale=False,
            last_updated=timezone.now().isoformat(),
        )
        _persist_synced_flight_status(self.flight, minor_shift)
        self.assertEqual(Notification.objects.count(), 0)

        # Admin shifting scheduled departure by >= 15 minutes creates delay notification.
        self.flight.refresh_from_db()
        update_flight(
            self.flight,
            {"departure_time": self.flight.departure_time + timedelta(minutes=20)},
        )
        notif = Notification.objects.get(
            booking=self.confirmed_booking,
            notification_type=Notification.NotificationType.FLIGHT_DELAYED,
        )
        self.assertEqual(
            notif.subject,
            f"Important Flight Update: {self.flight.flight_number} – Departure Delayed",
        )

    def test_multiple_confirmed_passengers_multiple_bookings_and_fault_isolation(self) -> None:
        second_confirmed_same_user = Booking.objects.create(
            booking_reference="AB-NOTIF03",
            user=self.user,
            flight=self.flight,
            seats=1,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("320.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        confirmed_other_user = Booking.objects.create(
            booking_reference="AB-NOTIF04",
            user=self.other_user,
            flight=self.flight,
            seats=1,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("320.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        Booking.objects.create(
            booking_reference="AB-FAIL05",
            user=self.other_user,
            flight=self.flight,
            seats=1,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("320.00"),
            booking_status=Booking.BookingStatus.FAILED,
        )
        Booking.objects.create(
            booking_reference="AB-CANC06",
            user=self.other_user,
            flight=self.flight,
            seats=1,
            unit_price=Decimal("320.00"),
            total_amount=Decimal("320.00"),
            booking_status=Booking.BookingStatus.CANCELLED,
        )

        # Simulate first passenger's enqueue raising/failing while others succeed.
        calls = {"seen": []}

        def _flaky_enqueue(nid: str) -> bool:
            calls["seen"].append(nid)
            if len(calls["seen"]) == 1:
                return False
            send_notification_email.apply(args=(nid,))
            return True

        with patch(
            "apps.notifications.services.enqueue_notification_delivery",
            side_effect=_flaky_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                update_flight(self.flight, {"flight_status": Flight.FlightStatus.CANCELLED})

        notifs = Notification.objects.filter(
            flight=self.flight,
            notification_type=Notification.NotificationType.FLIGHT_CANCELLED,
        )
        self.assertEqual(notifs.count(), 3)
        self.assertEqual(
            set(notifs.values_list("booking_id", flat=True)),
            {
                self.confirmed_booking.id,
                second_confirmed_same_user.id,
                confirmed_other_user.id,
            },
        )
        self.assertEqual(len(calls["seen"]), 3)
        self.assertEqual(
            notifs.filter(status=Notification.NotificationStatus.SENT).count(),
            2,
        )

    def test_admin_notification_api_permissions_filtering_queries_and_retry(self) -> None:
        sent_notif = Notification.objects.create(
            user=self.user,
            booking=self.confirmed_booking,
            flight=self.flight,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
            idempotency_key="admin-api-sent",
            recipient_email=self.user.email,
            subject="Booking Confirmed",
            context_snapshot={"booking_reference": "AB-NOTIF01"},
            status=Notification.NotificationStatus.SENT,
            attempt_count=1,
            sent_at=timezone.now(),
        )
        failed_notif = Notification.objects.create(
            user=self.user,
            booking=self.confirmed_booking,
            flight=self.flight,
            notification_type=Notification.NotificationType.FLIGHT_DELAYED,
            idempotency_key="admin-api-failed",
            recipient_email=self.user.email,
            subject="Flight Delayed",
            context_snapshot={"booking_reference": "AB-NOTIF01"},
            status=Notification.NotificationStatus.FAILED,
            attempt_count=3,
            last_error="SMTPConnectError: Timed out",
        )

        # Normal user is denied across all admin notification endpoints.
        self.client.force_authenticate(user=self.user)
        for method, url in (
            ("get", reverse("admin-notification-list")),
            ("get", reverse("admin-notification-detail", kwargs={"id": failed_notif.id})),
            ("post", reverse("admin-notification-retry", kwargs={"id": failed_notif.id})),
        ):
            resp = getattr(self.client, method)(url)
            self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Admin listing executes in constant bounded queries (no N+1).
        self.client.force_authenticate(user=self.admin)
        with self.assertNumQueries(2):
            list_resp = self.client.get(reverse("admin-notification-list"))
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data["count"], 2)

        # Filter by status & search.
        filtered_resp = self.client.get(
            reverse("admin-notification-list"),
            {"status": "FAILED", "search": "AB-NOTIF01"},
        )
        self.assertEqual(filtered_resp.data["count"], 1)
        self.assertEqual(filtered_resp.data["results"][0]["id"], str(failed_notif.id))

        # Cannot retry SENT notification.
        bad_retry = self.client.post(
            reverse("admin-notification-retry", kwargs={"id": sent_notif.id})
        )
        self.assertEqual(bad_retry.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(bad_retry.data["code"], "NOTIFICATION_NOT_FAILED")

        # Retrying FAILED preserves idempotency key and delivers on commit.
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=lambda nid: send_notification_email.apply(args=(nid,)),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                retry_resp = self.client.post(
                    reverse("admin-notification-retry", kwargs={"id": failed_notif.id})
                )
        self.assertEqual(retry_resp.status_code, status.HTTP_200_OK)
        failed_notif.refresh_from_db()
        self.assertEqual(failed_notif.idempotency_key, "admin-api-failed")
        self.assertEqual(failed_notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(len(mail.outbox), 1)

"""End-to-end integration tests for booking, payment, cancellation, and flight alerts."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core import mail
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.bookings.services import process_simulated_payment
from apps.flights.models import Flight
from apps.flights.providers.base import NormalizedFlightStatus
from apps.flights.services import sync_flight_status, update_flight
from apps.notifications.models import Notification
from apps.notifications.tasks import send_notification_email


def _inline_enqueue(notification_id: str) -> bool:
    send_notification_email.apply(args=(notification_id,))
    return True


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class NotificationIntegrationWorkflowTests(APITestCase):
    """Verify full Scenarios A through G across HTTP APIs, services, workers, and outbox."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="passenger@example.com",
            password="StrongPassword123!",
            first_name="Maya",
            last_name="Nair",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.admin = User.objects.create_user(
            email="ops@example.com",
            password="StrongPassword123!",
            first_name="Ops",
            last_name="Admin",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.ADMIN,
        )
        now = timezone.now()
        self.flight = Flight.objects.create(
            flight_number="AB505",
            flight_iata="AB505",
            airline="AirBooking Air",
            airline_iata="AB",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Singapore Changi Airport",
            destination_iata="SIN",
            departure_time=now + timedelta(hours=12),
            arrival_time=now + timedelta(hours=16),
            ticket_price=Decimal("210.00"),
            total_seats=50,
            available_seats=50,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )

    def _create_pending_booking(self, seats: int = 2) -> Booking:
        self.client.force_authenticate(user=self.user)
        resp = self.client.post(
            reverse("booking-list-create"),
            {"flight": str(self.flight.id), "seats": seats},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        return Booking.objects.get(pk=resp.data["id"])

    def test_scenario_a_successful_booking_and_confirmation_email(self) -> None:
        booking = self._create_pending_booking(seats=2)
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                pay_resp = self.client.post(
                    reverse("booking-pay", kwargs={"id": booking.id}),
                    {"payment_method": "CARD"},
                    format="json",
                )

        self.assertEqual(pay_resp.status_code, status.HTTP_200_OK)
        booking.refresh_from_db()
        self.assertEqual(booking.booking_status, Booking.BookingStatus.CONFIRMED)

        notif = Notification.objects.get(
            booking=booking,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
        )
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(booking.booking_reference, mail.outbox[0].subject)
        self.assertIn("simulated payment workflow", mail.outbox[0].body.lower())
        self.assertIn("not an airline-issued ticket", mail.outbox[0].body.lower())

        # Re-running delivery worker never creates duplicate emails.
        send_notification_email.apply(args=(str(notif.id),)).get()
        self.assertEqual(len(mail.outbox), 1)

    def test_scenario_b_failed_payment_notification_and_seat_restoration(self) -> None:
        booking = self._create_pending_booking(seats=3)
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 47)

        # Even if Celery enqueue fails on broker error, booking becomes FAILED & seats restore.
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=RuntimeError("Broker offline"),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                failed_booking = process_simulated_payment(
                    booking_id=booking.id,
                    acting_user=self.user,
                    payment_method=Payment.PaymentMethod.CARD,
                    outcome_override=Payment.PaymentStatus.FAILED,
                )

        self.assertEqual(failed_booking.booking_status, Booking.BookingStatus.FAILED)
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 50)

        notif = Notification.objects.get(
            booking=booking,
            notification_type=Notification.NotificationType.PAYMENT_FAILED,
        )
        self.assertEqual(notif.status, Notification.NotificationStatus.PENDING)

        # Worker later delivers it cleanly.
        send_notification_email.apply(args=(str(notif.id),)).get()
        notif.refresh_from_db()
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(len(mail.outbox), 1)
        self.assertNotIn("refund has been processed", mail.outbox[0].body.lower())

    def test_scenario_c_cancellation_email_and_seat_restoration(self) -> None:
        booking = self._create_pending_booking(seats=2)
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                cancel_resp = self.client.post(
                    reverse("booking-cancel", kwargs={"id": booking.id})
                )

        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK)
        booking.refresh_from_db()
        self.flight.refresh_from_db()
        self.assertEqual(booking.booking_status, Booking.BookingStatus.CANCELLED)
        self.assertEqual(self.flight.available_seats, 50)

        notif = Notification.objects.get(
            booking=booking,
            notification_type=Notification.NotificationType.BOOKING_CANCELLED,
        )
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("no real refund transaction is performed", mail.outbox[0].body.lower())

        # Repeated cancel request rejected without duplicate notification.
        repeat_resp = self.client.post(reverse("booking-cancel", kwargs={"id": booking.id}))
        self.assertEqual(repeat_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            Notification.objects.filter(booking=booking, notification_type=Notification.NotificationType.BOOKING_CANCELLED).count(),
            1,
        )

    def test_scenario_d_live_airlabs_flight_delay_and_deduplication(self) -> None:
        booking = self._create_pending_booking(seats=1)
        process_simulated_payment(
            booking_id=booking.id,
            acting_user=self.user,
            payment_method=Payment.PaymentMethod.UPI,
        )
        Notification.objects.all().delete()
        mail.outbox.clear()

        live_delay = NormalizedFlightStatus(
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
            estimated_departure=(self.flight.departure_time + timedelta(minutes=45)).isoformat(),
            actual_departure=None,
            scheduled_arrival=self.flight.arrival_time.isoformat(),
            estimated_arrival=None,
            actual_arrival=None,
            departure_delay_minutes=45,
            arrival_delay_minutes=None,
            departure_terminal="T1",
            departure_gate="G4",
            arrival_terminal=None,
            arrival_gate=None,
            aircraft_icao="A320",
            normalized_status=Flight.FlightStatus.DELAYED,
            status_mapped=True,
            provider_raw_status="delayed",
            data_source="LIVE",
            is_stale=False,
            last_updated=timezone.now().isoformat(),
        )

        class _FakeProvider:
            def fetch_flight_status(self, flight_obj):
                return live_delay

        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                sync_flight_status(self.flight, provider=_FakeProvider())

        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("45 minutes", mail.outbox[0].body)

        # Identical subsequent sync generates no second email.
        self.flight.refresh_from_db()
        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                sync_flight_status(self.flight, provider=_FakeProvider())
        self.assertEqual(len(mail.outbox), 1)

    def test_scenario_e_flight_cancellation_preserves_booking_and_payment(self) -> None:
        booking = self._create_pending_booking(seats=2)
        process_simulated_payment(
            booking_id=booking.id,
            acting_user=self.user,
            payment_method=Payment.PaymentMethod.NET_BANKING,
        )
        Notification.objects.all().delete()
        mail.outbox.clear()

        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                update_flight(self.flight, {"flight_status": Flight.FlightStatus.CANCELLED})

        booking.refresh_from_db()
        self.flight.refresh_from_db()
        self.assertEqual(booking.booking_status, Booking.BookingStatus.CONFIRMED)
        self.assertEqual(booking.payment.payment_status, Payment.PaymentStatus.SUCCESS)
        self.assertEqual(self.flight.available_seats, 48)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("contact airbooking air directly", mail.outbox[0].body.lower())

    def test_scenario_f_transient_smtp_failure_and_celery_retry(self) -> None:
        booking = self._create_pending_booking(seats=1)
        attempts = {"count": 0}

        def _flaky_smtp(n, text_body, html_body):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise ConnectionRefusedError("SMTP temporarily unreachable")

        with (
            patch(
                "apps.notifications.tasks.send_notification_email.delay",
                side_effect=_inline_enqueue,
            ),
            patch(
                "apps.notifications.tasks.send_rendered_email",
                side_effect=_flaky_smtp,
            ),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                process_simulated_payment(
                    booking_id=booking.id,
                    acting_user=self.user,
                    payment_method=Payment.PaymentMethod.CARD,
                )

        notif = Notification.objects.get(
            booking=booking,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
        )
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(notif.attempt_count, 2)

    def test_scenario_g_permanent_failure_admin_inspection_and_retry(self) -> None:
        booking = self._create_pending_booking(seats=1)

        with (
            patch(
                "apps.notifications.tasks.send_notification_email.delay",
                side_effect=_inline_enqueue,
            ),
            patch(
                "apps.notifications.tasks.send_rendered_email",
                side_effect=ValueError("Permanent bad SMTP configuration"),
            ),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                process_simulated_payment(
                    booking_id=booking.id,
                    acting_user=self.user,
                    payment_method=Payment.PaymentMethod.WALLET,
                )

        notif = Notification.objects.get(
            booking=booking,
            notification_type=Notification.NotificationType.BOOKING_CONFIRMED,
        )
        self.assertEqual(notif.status, Notification.NotificationStatus.FAILED)

        # Normal user cannot inspect or retry.
        self.client.force_authenticate(user=self.user)
        forbidden = self.client.post(
            reverse("admin-notification-retry", kwargs={"id": notif.id})
        )
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Admin inspects & retries.
        self.client.force_authenticate(user=self.admin)
        detail_resp = self.client.get(
            reverse("admin-notification-detail", kwargs={"id": notif.id})
        )
        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_resp.data["status"], "FAILED")

        with patch(
            "apps.notifications.tasks.send_notification_email.delay",
            side_effect=_inline_enqueue,
        ):
            with self.captureOnCommitCallbacks(execute=True):
                retry_resp = self.client.post(
                    reverse("admin-notification-retry", kwargs={"id": notif.id})
                )
        self.assertEqual(retry_resp.status_code, status.HTTP_200_OK)
        notif.refresh_from_db()
        self.assertEqual(notif.status, Notification.NotificationStatus.SENT)
        self.assertEqual(len(mail.outbox), 1)

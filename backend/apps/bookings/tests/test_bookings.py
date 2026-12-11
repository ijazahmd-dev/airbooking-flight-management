"""Comprehensive unit, integration, and concurrency tests for bookings & simulated payments."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.db import connections
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase, APITransactionTestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.bookings.services import process_simulated_payment
from apps.bookings.tasks import expire_stale_pending_bookings, expire_unpaid_booking
from apps.flights.models import Flight


class BookingAndPaymentTests(APITestCase):
    """Tests for booking creation, simulated payment, cancellation, and permissions."""

    def setUp(self) -> None:
        self.bookings_url = reverse("booking-list-create")
        self.admin = User.objects.create_superuser(
            email="booking-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Booking",
            last_name="Admin",
        )
        self.user_a = User.objects.create_user(
            email="alice-book@airbooking.local",
            password="StrongPassword123!",
            first_name="Alice",
            last_name="Traveler",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.user_b = User.objects.create_user(
            email="bob-book@airbooking.local",
            password="StrongPassword123!",
            first_name="Bob",
            last_name="Traveler",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.pending_user = User.objects.create_user(
            email="pending-book@airbooking.local",
            password="StrongPassword123!",
            first_name="Pending",
            last_name="User",
            approval_status=User.ApprovalStatus.PENDING,
        )
        self.rejected_user = User.objects.create_user(
            email="rejected-book@airbooking.local",
            password="StrongPassword123!",
            first_name="Rejected",
            last_name="User",
            approval_status=User.ApprovalStatus.REJECTED,
        )

        dep = timezone.now() + timedelta(days=5)
        self.flight = Flight.objects.create(
            flight_number="AB101",
            airline="AirBooking Air",
            airline_iata="AB",
            flight_iata="AB101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=dep,
            arrival_time=dep + timedelta(hours=3),
            ticket_price=Decimal("125.50"),
            total_seats=10,
            available_seats=10,
            flight_status=Flight.FlightStatus.ON_TIME,
        )

    def test_approved_user_can_create_booking_with_server_pricing_and_snapshot(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post(
            self.bookings_url,
            {
                "flight": str(self.flight.id),
                "seats": 3,
                "unit_price": "1.00",
                "total_amount": "1.00",
                "booking_status": "CONFIRMED",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["booking_status"], Booking.BookingStatus.PENDING_PAYMENT)
        self.assertEqual(res.data["seats"], 3)
        self.assertEqual(res.data["unit_price"], "125.50")
        self.assertEqual(res.data["total_amount"], "376.50")
        self.assertTrue(res.data["booking_reference"].startswith("AB-"))

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 7)

        # Updating flight price later must preserve booking price snapshot
        self.flight.ticket_price = Decimal("200.00")
        self.flight.save()
        booking = Booking.objects.get(pk=res.data["id"])
        self.assertEqual(booking.unit_price, Decimal("125.50"))
        self.assertEqual(booking.total_amount, Decimal("376.50"))

    def test_unauthenticated_pending_and_rejected_users_cannot_book(self) -> None:
        payload = {"flight": str(self.flight.id), "seats": 1}

        unauth = self.client.post(self.bookings_url, payload, format="json")
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.pending_user)
        pending_res = self.client.post(self.bookings_url, payload, format="json")
        self.assertEqual(pending_res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.rejected_user)
        rejected_res = self.client.post(self.bookings_url, payload, format="json")
        self.assertEqual(rejected_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_booking_with_insufficient_or_invalid_seats_rejected(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        res_too_many = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 11},
            format="json",
        )
        self.assertEqual(res_too_many.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res_too_many.data["code"], "INSUFFICIENT_SEATS")

        res_zero = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 0},
            format="json",
        )
        self.assertEqual(res_zero.status_code, status.HTTP_400_BAD_REQUEST)

        res_neg = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": -2},
            format="json",
        )
        self.assertEqual(res_neg.status_code, status.HTTP_400_BAD_REQUEST)

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

    @patch(
        "apps.bookings.services.expire_unpaid_booking.apply_async",
        side_effect=RuntimeError("Celery broker offline"),
    )
    def test_celery_broker_failure_does_not_corrupt_booking_creation(self, _mock_async) -> None:
        self.client.force_authenticate(user=self.user_a)
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(
                self.bookings_url,
                {"flight": str(self.flight.id), "seats": 2},
                format="json",
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 8)

    def test_successful_payment_and_duplicate_payment_rejected(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 2},
            format="json",
        )
        booking_id = create_res.data["id"]

        pay_url = reverse("booking-pay", kwargs={"id": booking_id})
        pay_res = self.client.post(
            pay_url,
            {"payment_method": "UPI", "payment_status": "FAILED"},
            format="json",
        )
        self.assertEqual(pay_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            pay_res.data["booking"]["booking_status"],
            Booking.BookingStatus.CONFIRMED,
        )
        self.assertEqual(
            pay_res.data["booking"]["payment"]["payment_status"],
            Payment.PaymentStatus.SUCCESS,
        )
        self.assertEqual(pay_res.data["booking"]["payment"]["payment_method"], "UPI")

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 8)

        # Duplicate payment must fail
        dup_res = self.client.post(pay_url, {"payment_method": "CARD"}, format="json")
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(dup_res.data["code"], "PAYMENT_ALREADY_COMPLETED")

    def test_failed_payment_restores_seats_once_and_blocks_retry(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 4},
            format="json",
        )
        booking_id = create_res.data["id"]
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 6)

        # Controlled service-level simulated failure
        failed_booking = process_simulated_payment(
            booking_id=booking_id,
            acting_user=self.user_a,
            payment_method=Payment.PaymentMethod.CARD,
            outcome_override=Payment.PaymentStatus.FAILED,
        )
        self.assertEqual(failed_booking.booking_status, Booking.BookingStatus.FAILED)
        self.assertEqual(failed_booking.payment.payment_status, Payment.PaymentStatus.FAILED)
        self.assertTrue(failed_booking.seats_restored)

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

        # Repeated payment or cancellation must be rejected and never restore seats again
        pay_url = reverse("booking-pay", kwargs={"id": booking_id})
        retry_pay = self.client.post(pay_url, {"payment_method": "CARD"}, format="json")
        self.assertEqual(retry_pay.status_code, status.HTTP_400_BAD_REQUEST)

        cancel_url = reverse("booking-cancel", kwargs={"id": booking_id})
        retry_cancel = self.client.post(cancel_url)
        self.assertEqual(retry_cancel.status_code, status.HTTP_400_BAD_REQUEST)

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

    def test_cancellation_of_confirmed_booking_and_duplicate_cancellation(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 3},
            format="json",
        )
        booking_id = create_res.data["id"]

        pay_url = reverse("booking-pay", kwargs={"id": booking_id})
        self.client.post(pay_url, {"payment_method": "CARD"}, format="json")

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 7)

        cancel_url = reverse("booking-cancel", kwargs={"id": booking_id})
        cancel_res = self.client.post(cancel_url)
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            cancel_res.data["booking"]["booking_status"],
            Booking.BookingStatus.CANCELLED,
        )

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

        # Duplicate cancellation must fail and never double-restore seats
        dup_cancel = self.client.post(cancel_url)
        self.assertEqual(dup_cancel.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(dup_cancel.data["code"], "ALREADY_CANCELLED")
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

    def test_cancellation_after_flight_departure_rejected(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 2},
            format="json",
        )
        booking_id = create_res.data["id"]
        self.client.post(
            reverse("booking-pay", kwargs={"id": booking_id}),
            {"payment_method": "CARD"},
            format="json",
        )

        # Move flight departure into the past / departed
        Flight.objects.filter(pk=self.flight.id).update(
            departure_time=timezone.now() - timedelta(hours=1),
            flight_status=Flight.FlightStatus.DEPARTED,
        )

        cancel_res = self.client.post(
            reverse("booking-cancel", kwargs={"id": booking_id})
        )
        self.assertEqual(cancel_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(cancel_res.data["code"], "FLIGHT_ALREADY_DEPARTED")

    def test_users_cannot_access_other_users_bookings_and_admin_can(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        create_res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 1},
            format="json",
        )
        booking_id = create_res.data["id"]
        detail_url = reverse("booking-detail", kwargs={"id": booking_id})
        pay_url = reverse("booking-pay", kwargs={"id": booking_id})
        cancel_url = reverse("booking-cancel", kwargs={"id": booking_id})

        # User B cannot list, view, pay, or cancel User A's booking
        self.client.force_authenticate(user=self.user_b)
        list_b = self.client.get(self.bookings_url)
        self.assertEqual(list_b.status_code, status.HTTP_200_OK)
        self.assertEqual(list_b.data["count"], 0)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(pay_url, {"payment_method": "CARD"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.post(cancel_url).status_code, status.HTTP_403_FORBIDDEN)

        # Admin can list, inspect, and cancel
        self.client.force_authenticate(user=self.admin)
        list_admin = self.client.get(self.bookings_url)
        self.assertEqual(list_admin.status_code, status.HTTP_200_OK)
        self.assertEqual(list_admin.data["count"], 1)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post(cancel_url).status_code, status.HTTP_200_OK)

    def test_flight_with_booking_cannot_be_deleted_by_admin(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 1},
            format="json",
        )

        self.client.force_authenticate(user=self.admin)
        admin_flight_url = reverse("admin-flight-detail", kwargs={"id": self.flight.id})
        del_res = self.client.delete(admin_flight_url)
        self.assertEqual(del_res.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(del_res.data["code"], "FLIGHT_HAS_BOOKINGS")

    def test_booking_snapshot_fields_immutable_after_creation(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 1},
            format="json",
        )
        booking = Booking.objects.get(pk=res.data["id"])
        booking.total_amount = Decimal("1.00")
        with self.assertRaises(ValidationError):
            booking.save()

    def test_optional_unpaid_booking_expiry_restores_seats_once(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post(
            self.bookings_url,
            {"flight": str(self.flight.id), "seats": 2},
            format="json",
        )
        booking_id = res.data["id"]
        Booking.objects.filter(pk=booking_id).update(
            created_at=timezone.now() - timedelta(minutes=20)
        )

        expired = expire_stale_pending_bookings(expiry_minutes=15)
        self.assertEqual(expired, 1)

        booking = Booking.objects.get(pk=booking_id)
        self.assertEqual(booking.booking_status, Booking.BookingStatus.CANCELLED)
        self.assertTrue(booking.seats_restored)
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)

        # Running expiry again is a safe no-op
        self.assertFalse(expire_unpaid_booking(str(booking_id)))
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 10)


class ConcurrentBookingTests(APITransactionTestCase):
    """Verify PostgreSQL select_for_update prevents overbooking under concurrent requests."""

    def test_concurrent_bookings_prevent_overbooking(self) -> None:
        user1 = User.objects.create_user(
            email="race1@airbooking.local",
            password="StrongPassword123!",
            first_name="Race",
            last_name="One",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        user2 = User.objects.create_user(
            email="race2@airbooking.local",
            password="StrongPassword123!",
            first_name="Race",
            last_name="Two",
            approval_status=User.ApprovalStatus.APPROVED,
        )

        dep = timezone.now() + timedelta(days=5)
        flight = Flight.objects.create(
            flight_number="RC101",
            airline="Race Air",
            airline_iata="RC",
            flight_iata="RC101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=dep,
            arrival_time=dep + timedelta(hours=3),
            ticket_price=Decimal("100.00"),
            total_seats=4,
            available_seats=4,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        bookings_url = reverse("booking-list-create")

        def attempt_booking(acting_user: User) -> int:
            try:
                client = APIClient()
                client.force_authenticate(user=acting_user)
                response = client.post(
                    bookings_url,
                    {"flight": str(flight.id), "seats": 3},
                    format="json",
                )
                return response.status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(attempt_booking, user1),
                executor.submit(attempt_booking, user2),
            ]
            statuses = sorted(f.result() for f in futures)

        self.assertEqual(statuses, [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST])
        flight.refresh_from_db()
        self.assertEqual(flight.available_seats, 1)
        self.assertEqual(Booking.objects.filter(flight=flight).count(), 1)

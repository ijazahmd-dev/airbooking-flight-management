"""Tests for My Trips filtering, pagination, booking details, and admin bookings listing."""

from datetime import timedelta
from decimal import Decimal

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.bookings.services import process_simulated_payment
from apps.flights.models import Flight


class MyTripsAndAdminBookingsTests(APITestCase):
    """Verify Phase 5 filtering, ordering, pagination, permissions, and detail fields."""

    def setUp(self) -> None:
        self.bookings_url = reverse("booking-list-create")
        self.admin_bookings_url = reverse("admin-booking-list")

        self.admin = User.objects.create_superuser(
            email="trips-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Trips",
            last_name="Admin",
        )
        self.user_a = User.objects.create_user(
            email="alice-trips@airbooking.local",
            password="StrongPassword123!",
            first_name="Alice",
            last_name="Flyer",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.user_b = User.objects.create_user(
            email="bob-trips@airbooking.local",
            password="StrongPassword123!",
            first_name="Bob",
            last_name="Flyer",
            approval_status=User.ApprovalStatus.APPROVED,
        )

        now = timezone.now()
        self.upcoming_flight = Flight.objects.create(
            flight_number="MT101",
            airline="Trip Air",
            airline_iata="MT",
            flight_iata="MT101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=now + timedelta(days=5),
            arrival_time=now + timedelta(days=5, hours=3),
            ticket_price=Decimal("100.00"),
            total_seats=50,
            available_seats=50,
            flight_status=Flight.FlightStatus.ON_TIME,
        )

        self.past_flight = Flight.objects.create(
            flight_number="MT102",
            airline="Trip Air",
            airline_iata="MT",
            flight_iata="MT102",
            origin="Indira Gandhi International Airport",
            origin_iata="DEL",
            destination="Cochin International Airport",
            destination_iata="COK",
            departure_time=now - timedelta(days=3),
            arrival_time=now - timedelta(days=3) + timedelta(hours=3),
            ticket_price=Decimal("110.00"),
            total_seats=50,
            available_seats=48,
            flight_status=Flight.FlightStatus.LANDED,
        )

        # User A: confirmed upcoming, pending upcoming, failed upcoming, past confirmed
        self.booking_a_confirmed = Booking.objects.create(
            user=self.user_a,
            flight=self.upcoming_flight,
            seats=2,
            unit_price=Decimal("100.00"),
            total_amount=Decimal("200.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        Payment.objects.create(
            booking=self.booking_a_confirmed,
            amount=Decimal("200.00"),
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.CARD,
        )

        self.booking_a_pending = Booking.objects.create(
            user=self.user_a,
            flight=self.upcoming_flight,
            seats=1,
            unit_price=Decimal("100.00"),
            total_amount=Decimal("100.00"),
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )

        self.booking_a_failed = Booking.objects.create(
            user=self.user_a,
            flight=self.upcoming_flight,
            seats=1,
            unit_price=Decimal("100.00"),
            total_amount=Decimal("100.00"),
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )
        self.booking_a_failed = process_simulated_payment(
            booking_id=self.booking_a_failed.id,
            acting_user=self.user_a,
            payment_method=Payment.PaymentMethod.UPI,
            outcome_override=Payment.PaymentStatus.FAILED,
        )

        self.booking_a_past = Booking.objects.create(
            user=self.user_a,
            flight=self.past_flight,
            seats=2,
            unit_price=Decimal("110.00"),
            total_amount=Decimal("220.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        Payment.objects.create(
            booking=self.booking_a_past,
            amount=Decimal("220.00"),
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.WALLET,
        )

        # User B: one cancelled booking
        self.booking_b_cancelled = Booking.objects.create(
            user=self.user_b,
            flight=self.upcoming_flight,
            seats=1,
            unit_price=Decimal("100.00"),
            total_amount=Decimal("100.00"),
            booking_status=Booking.BookingStatus.CANCELLED,
            seats_restored=True,
        )

    def test_user_sees_only_own_bookings_and_cannot_view_other_users_booking(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res = self.client.get(self.bookings_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 4)
        returned_ids = {item["id"] for item in res.data["results"]}
        self.assertNotIn(str(self.booking_b_cancelled.id), returned_ids)

        other_detail_url = reverse("booking-detail", kwargs={"id": self.booking_b_cancelled.id})
        self.assertEqual(self.client.get(other_detail_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_view_all_bookings_and_mine_filter_works(self) -> None:
        # Unauthenticated & normal user blocked from /api/admin/bookings/
        self.assertEqual(
            self.client.get(self.admin_bookings_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.client.force_authenticate(user=self.user_a)
        self.assertEqual(
            self.client.get(self.admin_bookings_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin sees all 5 bookings on /api/admin/bookings/
        self.client.force_authenticate(user=self.admin)
        admin_res = self.client.get(self.admin_bookings_url)
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_res.data["count"], 5)

        # Admin searching by booking_reference
        ref_res = self.client.get(
            self.admin_bookings_url,
            {"search": self.booking_b_cancelled.booking_reference},
        )
        self.assertEqual(ref_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ref_res.data["count"], 1)
        self.assertEqual(ref_res.data["results"][0]["user_email"], self.user_b.email)

        # Admin using ?mine=true on /api/bookings/ sees only admin's own (0)
        mine_res = self.client.get(self.bookings_url, {"mine": "true"})
        self.assertEqual(mine_res.status_code, status.HTTP_200_OK)
        self.assertEqual(mine_res.data["count"], 0)

    def test_booking_and_payment_status_filters(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        res_confirmed = self.client.get(
            self.bookings_url, {"booking_status": Booking.BookingStatus.CONFIRMED}
        )
        self.assertEqual(res_confirmed.status_code, status.HTTP_200_OK)
        self.assertEqual(res_confirmed.data["count"], 2)

        res_failed_pay = self.client.get(
            self.bookings_url, {"payment_status": Payment.PaymentStatus.FAILED}
        )
        self.assertEqual(res_failed_pay.status_code, status.HTTP_200_OK)
        self.assertEqual(res_failed_pay.data["count"], 1)
        self.assertEqual(res_failed_pay.data["results"][0]["id"], str(self.booking_a_failed.id))

        # Pending payment filter matches unpaid PENDING_PAYMENT bookings
        res_pending_pay = self.client.get(
            self.bookings_url, {"payment_status": Payment.PaymentStatus.PENDING}
        )
        self.assertEqual(res_pending_pay.status_code, status.HTTP_200_OK)
        self.assertEqual(res_pending_pay.data["count"], 1)
        self.assertEqual(res_pending_pay.data["results"][0]["id"], str(self.booking_a_pending.id))

    def test_upcoming_and_past_trip_filters_and_date_validation(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        upcoming_res = self.client.get(self.bookings_url, {"trip_type": "upcoming"})
        self.assertEqual(upcoming_res.status_code, status.HTTP_200_OK)
        self.assertEqual(upcoming_res.data["count"], 3)

        past_res = self.client.get(self.bookings_url, {"trip_type": "past"})
        self.assertEqual(past_res.status_code, status.HTTP_200_OK)
        self.assertEqual(past_res.data["count"], 1)
        self.assertEqual(past_res.data["results"][0]["id"], str(self.booking_a_past.id))

        bad_range = self.client.get(
            self.bookings_url,
            {"departure_from": "2026-12-30", "departure_to": "2026-12-01"},
        )
        self.assertEqual(bad_range.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pagination_and_booking_details_fields(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        p1 = self.client.get(self.bookings_url, {"page": 1, "page_size": 2})
        self.assertEqual(p1.status_code, status.HTTP_200_OK)
        self.assertEqual(p1.data["count"], 4)
        self.assertEqual(len(p1.data["results"]), 2)
        self.assertIsNotNone(p1.data["next"])

        detail_res = self.client.get(
            reverse("booking-detail", kwargs={"id": self.booking_a_confirmed.id})
        )
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data["user_email"], self.user_a.email)
        self.assertEqual(detail_res.data["user_full_name"], "Alice Flyer")
        self.assertEqual(detail_res.data["unit_price"], "100.00")
        self.assertEqual(detail_res.data["total_amount"], "200.00")
        self.assertTrue(detail_res.data["can_cancel"])
        self.assertEqual(detail_res.data["flight"]["flight_number"], "MT101")
        self.assertEqual(detail_res.data["payment"]["payment_status"], "SUCCESS")

        # Past confirmed booking reports can_cancel=False and rejects cancel
        past_detail = self.client.get(
            reverse("booking-detail", kwargs={"id": self.booking_a_past.id})
        )
        self.assertEqual(past_detail.status_code, status.HTTP_200_OK)
        self.assertFalse(past_detail.data["can_cancel"])

        cancel_past = self.client.post(
            reverse("booking-cancel", kwargs={"id": self.booking_a_past.id})
        )
        self.assertEqual(cancel_past.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(cancel_past.data["code"], "FLIGHT_ALREADY_DEPARTED")


"""Tests for admin dashboard statistics, analytics, and admin user management."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.flights.models import Flight


class AdminDashboardAndUserManagementTests(APITestCase):
    """Verify dashboard aggregations, revenue rules, permissions, and user filtering."""

    def setUp(self) -> None:
        self.stats_url = reverse("admin-dashboard-stats")
        self.admin_users_url = reverse("admin-users-list")

        self.admin = User.objects.create_superuser(
            email="dash-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Dash",
            last_name="Admin",
        )
        self.user_approved = User.objects.create_user(
            email="alice-dash@airbooking.local",
            password="StrongPassword123!",
            first_name="Alice",
            last_name="Approved",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.user_pending = User.objects.create_user(
            email="bob-pending@airbooking.local",
            password="StrongPassword123!",
            first_name="Bob",
            last_name="Waiting",
            approval_status=User.ApprovalStatus.PENDING,
        )
        self.user_rejected = User.objects.create_user(
            email="carl-rejected@airbooking.local",
            password="StrongPassword123!",
            first_name="Carl",
            last_name="Declined",
            approval_status=User.ApprovalStatus.REJECTED,
        )

    def test_dashboard_permissions_and_empty_dataset(self) -> None:
        # Unauthenticated -> 401
        self.assertEqual(
            self.client.get(self.stats_url).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Normal approved user -> 403
        self.client.force_authenticate(user=self.user_approved)
        self.assertEqual(
            self.client.get(self.stats_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin on empty flights/bookings -> 200 with zeroed metrics
        self.client.force_authenticate(user=self.admin)
        res = self.client.get(self.stats_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["flights"]["total_flights"], 0)
        self.assertEqual(res.data["bookings"]["total_bookings"], 0)
        self.assertEqual(res.data["bookings"]["simulated_booking_revenue"], "0.00")
        self.assertEqual(len(res.data["booking_trends"]), 14)
        self.assertEqual(res.data["top_routes"], [])

        # Invalid days query rejected
        bad_days = self.client.get(self.stats_url, {"days": 365})
        self.assertEqual(bad_days.status_code, status.HTTP_400_BAD_REQUEST)

    def test_dashboard_stats_revenue_trends_and_distributions(self) -> None:
        now = timezone.now()

        upcoming_active = Flight.objects.create(
            flight_number="DS101",
            airline="Dash Air",
            airline_iata="DS",
            flight_iata="DS101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=now + timedelta(days=4),
            arrival_time=now + timedelta(days=4, hours=3),
            ticket_price=Decimal("150.00"),
            total_seats=100,
            available_seats=96,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        past_flight = Flight.objects.create(
            flight_number="DS102",
            airline="Dash Air",
            airline_iata="DS",
            flight_iata="DS102",
            origin="Indira Gandhi International Airport",
            origin_iata="DEL",
            destination="Chhatrapati Shivaji Maharaj International Airport",
            destination_iata="BOM",
            departure_time=now - timedelta(days=2),
            arrival_time=now - timedelta(days=2) + timedelta(hours=2),
            ticket_price=Decimal("100.00"),
            total_seats=80,
            available_seats=80,
            flight_status=Flight.FlightStatus.LANDED,
        )
        Flight.objects.create(
            flight_number="DS103",
            airline="Dash Air",
            airline_iata="DS",
            flight_iata="DS103",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Kempegowda International Airport",
            destination_iata="BLR",
            departure_time=now + timedelta(days=6),
            arrival_time=now + timedelta(days=6, hours=1),
            ticket_price=Decimal("70.00"),
            total_seats=60,
            available_seats=60,
            flight_status=Flight.FlightStatus.CANCELLED,
        )

        # Confirmed booking #1 -> counts toward simulated revenue ($300.00)
        b_conf_1 = Booking.objects.create(
            user=self.user_approved,
            flight=upcoming_active,
            seats=2,
            unit_price=Decimal("150.00"),
            total_amount=Decimal("300.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        Payment.objects.create(
            booking=b_conf_1,
            amount=Decimal("300.00"),
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.CARD,
        )

        # Confirmed booking #2 -> counts toward simulated revenue ($100.00)
        b_conf_2 = Booking.objects.create(
            user=self.user_approved,
            flight=past_flight,
            seats=1,
            unit_price=Decimal("100.00"),
            total_amount=Decimal("100.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        Payment.objects.create(
            booking=b_conf_2,
            amount=Decimal("100.00"),
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.UPI,
        )

        # Pending, Failed, Cancelled -> must NOT be included in simulated revenue
        Booking.objects.create(
            user=self.user_approved,
            flight=upcoming_active,
            seats=1,
            unit_price=Decimal("150.00"),
            total_amount=Decimal("150.00"),
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )
        b_failed = Booking.objects.create(
            user=self.user_approved,
            flight=upcoming_active,
            seats=2,
            unit_price=Decimal("150.00"),
            total_amount=Decimal("300.00"),
            booking_status=Booking.BookingStatus.FAILED,
            seats_restored=True,
        )
        Payment.objects.create(
            booking=b_failed,
            amount=Decimal("300.00"),
            payment_status=Payment.PaymentStatus.FAILED,
            payment_method=Payment.PaymentMethod.CARD,
            failure_reason="Declined",
        )
        Booking.objects.create(
            user=self.user_approved,
            flight=upcoming_active,
            seats=1,
            unit_price=Decimal("150.00"),
            total_amount=Decimal("150.00"),
            booking_status=Booking.BookingStatus.CANCELLED,
            seats_restored=True,
        )

        self.client.force_authenticate(user=self.admin)
        res = self.client.get(self.stats_url, {"days": 7})
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # User stats
        self.assertEqual(res.data["users"]["total_users"], 4)
        self.assertEqual(res.data["users"]["pending_users"], 1)
        self.assertEqual(res.data["users"]["approved_users"], 2)
        self.assertEqual(res.data["users"]["rejected_users"], 1)

        # Flight stats
        self.assertEqual(res.data["flights"]["total_flights"], 3)
        self.assertEqual(res.data["flights"]["upcoming_flights"], 1)
        self.assertEqual(res.data["flights"]["cancelled_flights"], 1)

        # Booking stats & revenue (only $300 + $100 = $400.00)
        self.assertEqual(res.data["bookings"]["total_bookings"], 5)
        self.assertEqual(res.data["bookings"]["confirmed_bookings"], 2)
        self.assertEqual(res.data["bookings"]["pending_payment_bookings"], 1)
        self.assertEqual(res.data["bookings"]["failed_bookings"], 1)
        self.assertEqual(res.data["bookings"]["cancelled_bookings"], 1)
        self.assertEqual(res.data["bookings"]["simulated_booking_revenue"], "400.00")

        # Trends & distributions
        self.assertEqual(len(res.data["booking_trends"]), 7)
        today_bucket = res.data["booking_trends"][-1]
        self.assertEqual(today_bucket["bookings"], 5)
        self.assertEqual(today_bucket["confirmed"], 2)
        self.assertEqual(today_bucket["simulated_revenue"], "400.00")

        booking_dist = {
            item["status"]: item["count"]
            for item in res.data["booking_status_distribution"]
        }
        self.assertEqual(booking_dist["CONFIRMED"], 2)
        self.assertEqual(booking_dist["FAILED"], 1)

        payment_dist = {
            item["status"]: item["count"]
            for item in res.data["payment_status_distribution"]
        }
        self.assertEqual(payment_dist["SUCCESS"], 2)
        self.assertEqual(payment_dist["FAILED"], 1)

        # Top routes: COK -> DEL has 4 bookings, DEL -> BOM has 1
        self.assertEqual(res.data["top_routes"][0]["route"], "COK → DEL")
        self.assertEqual(res.data["top_routes"][0]["bookings_count"], 4)
        self.assertEqual(res.data["top_routes"][0]["simulated_revenue"], "300.00")

        # Recent lists & pending queue
        self.assertEqual(len(res.data["recent_bookings"]), 5)
        self.assertEqual(len(res.data["recent_registrations"]), 4)
        self.assertEqual(len(res.data["pending_approvals"]), 1)
        self.assertEqual(res.data["pending_approvals"][0]["email"], self.user_pending.email)

    @patch("apps.accounts.services.send_account_activation_email.delay")
    def test_user_search_filtering_and_approval_permissions(self, mock_delay) -> None:
        # Regular user cannot access admin users or approve/reject
        self.client.force_authenticate(user=self.user_approved)
        self.assertEqual(
            self.client.get(self.admin_users_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        approve_url = reverse("admin-user-approve", kwargs={"user_id": self.user_pending.id})
        reject_url = reverse("admin-user-reject", kwargs={"user_id": self.user_pending.id})
        self.assertEqual(self.client.post(approve_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post(reject_url).status_code, status.HTTP_403_FORBIDDEN)

        # Admin search & filter
        self.client.force_authenticate(user=self.admin)
        search_res = self.client.get(self.admin_users_url, {"search": "Waiting"})
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(search_res.data["count"], 1)
        self.assertEqual(search_res.data["results"][0]["email"], self.user_pending.email)

        status_res = self.client.get(
            self.admin_users_url,
            {"approval_status": User.ApprovalStatus.REJECTED},
        )
        self.assertEqual(status_res.status_code, status.HTTP_200_OK)
        self.assertEqual(status_res.data["count"], 1)
        self.assertEqual(status_res.data["results"][0]["email"], self.user_rejected.email)

        # Admin approves pending user -> triggers Celery activation email on commit
        with self.captureOnCommitCallbacks(execute=True):
            app_res = self.client.post(approve_url)
        self.assertEqual(app_res.status_code, status.HTTP_200_OK)
        mock_delay.assert_called_once_with(str(self.user_pending.id))


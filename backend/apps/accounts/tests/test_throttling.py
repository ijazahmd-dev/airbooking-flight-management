"""Security tests for application-level rate throttling and admin exemptions."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework.throttling import AnonRateThrottle

from apps.accounts.models import User
from apps.accounts.throttling import (
    NonAdminScopedRateThrottle,
    NonAdminUserRateThrottle,
)
from apps.bookings.models import Booking
from apps.flights.models import Flight


class ApiThrottlingTests(APITestCase):
    """Verify endpoint-specific throttling, 429 responses, and admin exemptions."""

    def setUp(self) -> None:
        cache.clear()
        self.login_url = reverse("auth-login")
        self.register_url = reverse("auth-register")
        self.flights_url = reverse("flight-list")
        self.bookings_url = reverse("booking-list-create")
        self.reviews_url = reverse("review-create")

        self.user = User.objects.create_user(
            email="throttle@airbooking.local",
            password="StrongPassword123!",
            first_name="Throttle",
            last_name="Test",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.admin = User.objects.create_user(
            email="throttle-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Admin",
            last_name="Ops",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.ADMIN,
        )
        now = timezone.now()
        self.future_flight = Flight.objects.create(
            flight_number="AB901",
            airline="AirBooking Air",
            origin="Cochin International",
            origin_iata="COK",
            destination="Dubai International",
            destination_iata="DXB",
            departure_time=now + timedelta(days=2),
            arrival_time=now + timedelta(days=2, hours=4),
            ticket_price=Decimal("200.00"),
            total_seats=50,
            available_seats=50,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        self.past_flight = Flight.objects.create(
            flight_number="AB902",
            airline="AirBooking Air",
            origin="Cochin International",
            origin_iata="COK",
            destination="Singapore Changi",
            destination_iata="SIN",
            departure_time=now - timedelta(days=1),
            arrival_time=now - timedelta(hours=20),
            ticket_price=Decimal("250.00"),
            total_seats=50,
            available_seats=50,
            flight_status=Flight.FlightStatus.LANDED,
        )

    def tearDown(self) -> None:
        cache.clear()

    def test_login_and_register_endpoints_enforce_rate_limits(self) -> None:
        login_payload = {"email": self.user.email, "password": "WrongPassword!"}
        with patch.dict(
            NonAdminScopedRateThrottle.THROTTLE_RATES,
            {"auth_login": "2/minute", "auth_register": "2/hour"},
        ):
            r1 = self.client.post(self.login_url, login_payload, format="json")
            r2 = self.client.post(self.login_url, login_payload, format="json")
            r3 = self.client.post(self.login_url, login_payload, format="json")
            self.assertEqual(r1.status_code, status.HTTP_401_UNAUTHORIZED)
            self.assertEqual(r2.status_code, status.HTTP_401_UNAUTHORIZED)
            self.assertEqual(r3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
            self.assertIn("Retry-After", r3.headers)

            reg_payload = {
                "first_name": "Test",
                "last_name": "One",
                "email": "reg1@airbooking.local",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
            }
            g1 = self.client.post(self.register_url, reg_payload, format="json")
            g2 = self.client.post(
                self.register_url,
                {**reg_payload, "email": "reg2@airbooking.local"},
                format="json",
            )
            g3 = self.client.post(
                self.register_url,
                {**reg_payload, "email": "reg3@airbooking.local"},
                format="json",
            )
            self.assertEqual(g1.status_code, status.HTTP_201_CREATED)
            self.assertEqual(g2.status_code, status.HTTP_201_CREATED)
            self.assertEqual(g3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_anonymous_general_api_throttle(self) -> None:
        with patch.dict(AnonRateThrottle.THROTTLE_RATES, {"anon": "2/hour"}):
            self.assertEqual(self.client.get(self.flights_url).status_code, status.HTTP_200_OK)
            self.assertEqual(self.client.get(self.flights_url).status_code, status.HTTP_200_OK)
            res3 = self.client.get(self.flights_url)
            self.assertEqual(res3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_booking_get_does_not_exhaust_booking_create_or_pay_limits(self) -> None:
        self.client.force_authenticate(user=self.user)
        with patch.dict(
            NonAdminScopedRateThrottle.THROTTLE_RATES,
            {"booking_create": "1/hour", "booking_pay": "1/hour"},
        ):
            # Repeated GET /api/bookings/ must never consume POST booking_create quota.
            for _ in range(3):
                get_resp = self.client.get(self.bookings_url, {"mine": "true"})
                self.assertEqual(get_resp.status_code, status.HTTP_200_OK)

            b1 = self.client.post(
                self.bookings_url,
                {"flight": str(self.future_flight.id), "seats": 1},
                format="json",
            )
            self.assertEqual(b1.status_code, status.HTTP_201_CREATED)

            b2 = self.client.post(
                self.bookings_url,
                {"flight": str(self.future_flight.id), "seats": 1},
                format="json",
            )
            self.assertEqual(b2.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

            # Payment endpoint enforces booking_pay throttle.
            pay_url = reverse("booking-pay", kwargs={"id": b1.data["id"]})
            p1 = self.client.post(pay_url, {"payment_method": "CARD"}, format="json")
            self.assertEqual(p1.status_code, status.HTTP_200_OK)
            p2 = self.client.post(pay_url, {"payment_method": "CARD"}, format="json")
            self.assertEqual(p2.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_review_create_and_admin_exemption(self) -> None:
        confirmed_done = Booking.objects.create(
            booking_reference="AB-THR01",
            user=self.user,
            flight=self.past_flight,
            seats=1,
            unit_price=Decimal("250.00"),
            total_amount=Decimal("250.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.client.force_authenticate(user=self.user)
        with patch.dict(
            NonAdminScopedRateThrottle.THROTTLE_RATES,
            {"review_create": "1/hour"},
        ):
            r1 = self.client.post(
                self.reviews_url,
                {"booking": str(confirmed_done.id), "rating": 5},
                format="json",
            )
            self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
            r2 = self.client.post(
                self.reviews_url,
                {"booking": str(confirmed_done.id), "rating": 4},
                format="json",
            )
            self.assertEqual(r2.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Admin users are exempt from ordinary user & scoped throttling limits.
        self.client.force_authenticate(user=self.admin)
        with (
            patch.dict(NonAdminUserRateThrottle.THROTTLE_RATES, {"user": "1/hour"}),
            patch.dict(
                NonAdminScopedRateThrottle.THROTTLE_RATES,
                {"booking_create": "1/hour"},
            ),
        ):
            for _ in range(3):
                resp = self.client.get(reverse("admin-dashboard-stats"))
                self.assertEqual(resp.status_code, status.HTTP_200_OK)

"""Comprehensive tests for passenger reviews, eligibility, summaries, and admin moderation."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking
from apps.flights.models import Flight
from apps.reviews.models import FlightReview, MAX_REVIEW_COMMENT_LENGTH
from apps.reviews.services import (
    REVIEW_STATUS_ELIGIBLE,
    REVIEW_STATUS_NOT_ELIGIBLE,
    REVIEW_STATUS_SUBMITTED,
)


class PassengerReviewsTests(APITestCase):
    """End-to-end API, service, model, and security tests for FlightReview."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="alice@example.com",
            password="StrongPassword123!",
            first_name="Alice",
            last_name="Thompson",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.other_user = User.objects.create_user(
            email="bob@example.com",
            password="StrongPassword123!",
            first_name="Bob",
            last_name="Miller",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.USER,
        )
        self.pending_user = User.objects.create_user(
            email="pending@example.com",
            password="StrongPassword123!",
            first_name="Pending",
            last_name="Traveler",
            approval_status=User.ApprovalStatus.PENDING,
            role=User.Role.USER,
        )
        self.admin = User.objects.create_user(
            email="admin@example.com",
            password="StrongPassword123!",
            first_name="Admin",
            last_name="User",
            approval_status=User.ApprovalStatus.APPROVED,
            role=User.Role.ADMIN,
        )

        now = timezone.now()
        self.landed_flight = Flight.objects.create(
            flight_number="AB101",
            flight_iata="AB101",
            airline="AirBooking Express",
            airline_iata="AB",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Dubai International Airport",
            destination_iata="DXB",
            departure_time=now - timedelta(hours=8),
            arrival_time=now - timedelta(hours=4),
            ticket_price=Decimal("250.00"),
            total_seats=120,
            available_seats=100,
            flight_status=Flight.FlightStatus.LANDED,
        )
        self.past_scheduled_flight = Flight.objects.create(
            flight_number="AB102",
            flight_iata="AB102",
            airline="AirBooking Express",
            airline_iata="AB",
            origin="Indira Gandhi International Airport",
            origin_iata="DEL",
            destination="Chhatrapati Shivaji Maharaj International",
            destination_iata="BOM",
            departure_time=now - timedelta(hours=5),
            arrival_time=now - timedelta(hours=2),
            ticket_price=Decimal("140.00"),
            total_seats=150,
            available_seats=140,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        self.in_flight_departed = Flight.objects.create(
            flight_number="AB103",
            flight_iata="AB103",
            airline="AirBooking Express",
            airline_iata="AB",
            origin="Heathrow Airport",
            origin_iata="LHR",
            destination="John F. Kennedy International Airport",
            destination_iata="JFK",
            departure_time=now - timedelta(hours=2),
            arrival_time=now + timedelta(hours=5),
            ticket_price=Decimal("680.00"),
            total_seats=200,
            available_seats=180,
            flight_status=Flight.FlightStatus.DEPARTED,
        )
        self.cancelled_past_flight = Flight.objects.create(
            flight_number="AB104",
            flight_iata="AB104",
            airline="AirBooking Express",
            airline_iata="AB",
            origin="Singapore Changi Airport",
            origin_iata="SIN",
            destination="Tokyo Haneda Airport",
            destination_iata="HND",
            departure_time=now - timedelta(hours=9),
            arrival_time=now - timedelta(hours=3),
            ticket_price=Decimal("420.00"),
            total_seats=160,
            available_seats=160,
            flight_status=Flight.FlightStatus.CANCELLED,
        )

        self.confirmed_landed_booking = self._create_booking(
            ref="AB-REV001",
            user=self.user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.confirmed_past_arrival_booking = self._create_booking(
            ref="AB-REV002",
            user=self.user,
            flight=self.past_scheduled_flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.confirmed_departed_booking = self._create_booking(
            ref="AB-REV003",
            user=self.user,
            flight=self.in_flight_departed,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.pending_landed_booking = self._create_booking(
            ref="AB-REV004",
            user=self.user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.PENDING_PAYMENT,
        )
        self.failed_landed_booking = self._create_booking(
            ref="AB-REV005",
            user=self.user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.FAILED,
        )
        self.cancelled_booking = self._create_booking(
            ref="AB-REV006",
            user=self.user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.CANCELLED,
        )
        self.confirmed_cancelled_flight_booking = self._create_booking(
            ref="AB-REV007",
            user=self.user,
            flight=self.cancelled_past_flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.other_user_booking = self._create_booking(
            ref="AB-REV008",
            user=self.other_user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )

    @staticmethod
    def _create_booking(
        *,
        ref: str,
        user: User,
        flight: Flight,
        booking_status: str,
        seats: int = 1,
    ) -> Booking:
        return Booking.objects.create(
            booking_reference=ref,
            user=user,
            flight=flight,
            seats=seats,
            unit_price=flight.ticket_price,
            total_amount=flight.ticket_price * seats,
            booking_status=booking_status,
        )

    def test_submit_review_success_for_confirmed_landed_booking(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("review-create"),
            {
                "booking": str(self.confirmed_landed_booking.id),
                "rating": 5,
                "comment": "  Smooth boarding and punctual arrival.  ",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["rating"], 5)
        self.assertEqual(response.data["comment"], "Smooth boarding and punctual arrival.")
        self.assertEqual(response.data["booking"], self.confirmed_landed_booking.id)
        self.assertEqual(response.data["flight"], self.landed_flight.id)

        booking_resp = self.client.get(
            reverse("booking-detail", kwargs={"id": self.confirmed_landed_booking.id})
        )
        self.assertEqual(booking_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(booking_resp.data["review_eligibility"], REVIEW_STATUS_SUBMITTED)
        self.assertEqual(booking_resp.data["review"]["rating"], 5)

    def test_submit_review_success_when_arrival_time_passed_even_if_scheduled(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("review-create"),
            {
                "booking": str(self.confirmed_past_arrival_booking.id),
                "rating": 4,
                "comment": "Arrived on schedule.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["rating"], 4)

    def test_departed_flight_before_arrival_cannot_be_reviewed(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("review-create"),
            {"booking": str(self.confirmed_departed_booking.id), "rating": 5},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], "JOURNEY_NOT_COMPLETED")

    def test_cancelled_flight_cannot_be_reviewed(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("review-create"),
            {"booking": str(self.confirmed_cancelled_flight_booking.id), "rating": 2},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], "FLIGHT_CANCELLED")

    def test_non_confirmed_bookings_cannot_be_reviewed(self) -> None:
        self.client.force_authenticate(user=self.user)
        for booking in (
            self.pending_landed_booking,
            self.failed_landed_booking,
            self.cancelled_booking,
        ):
            response = self.client.post(
                reverse("review-create"),
                {"booking": str(booking.id), "rating": 4},
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(response.data["code"], "BOOKING_NOT_CONFIRMED")

    def test_cannot_review_other_users_booking(self) -> None:
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("review-create"),
            {"booking": str(self.other_user_booking.id), "rating": 5},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["code"], "PERMISSION_DENIED")

    def test_pending_user_cannot_submit_review(self) -> None:
        self.client.force_authenticate(user=self.pending_user)
        response = self.client.post(
            reverse("review-create"),
            {"booking": str(self.confirmed_landed_booking.id), "rating": 5},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_duplicate_review_prevented_and_integrity_error_handled(self) -> None:
        self.client.force_authenticate(user=self.user)
        first = self.client.post(
            reverse("review-create"),
            {"booking": str(self.confirmed_landed_booking.id), "rating": 5},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            reverse("review-create"),
            {"booking": str(self.confirmed_landed_booking.id), "rating": 4},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(second.data["code"], "REVIEW_ALREADY_EXISTS")

        # Simulate concurrent race passing initial .exists() check and hitting DB IntegrityError.
        with (
            patch("apps.reviews.services.FlightReview.objects.filter") as mock_filter,
            patch(
                "apps.reviews.services.FlightReview.objects.create",
                side_effect=IntegrityError("duplicate key"),
            ),
        ):
            mock_filter.return_value.exists.return_value = False
            raced = self.client.post(
                reverse("review-create"),
                {"booking": str(self.confirmed_past_arrival_booking.id), "rating": 5},
                format="json",
            )
        self.assertEqual(raced.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(raced.data["code"], "REVIEW_ALREADY_EXISTS")

    def test_validation_for_rating_range_and_comment_length(self) -> None:
        self.client.force_authenticate(user=self.user)
        for bad_rating in (0, 6):
            resp = self.client.post(
                reverse("review-create"),
                {"booking": str(self.confirmed_landed_booking.id), "rating": bad_rating},
                format="json",
            )
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        too_long = "a" * (MAX_REVIEW_COMMENT_LENGTH + 1)
        resp_long = self.client.post(
            reverse("review-create"),
            {
                "booking": str(self.confirmed_landed_booking.id),
                "rating": 4,
                "comment": too_long,
            },
            format="json",
        )
        self.assertEqual(resp_long.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_review_owner_only_and_immutable_relations(self) -> None:
        review = FlightReview.objects.create(
            booking=self.confirmed_landed_booking,
            user=self.user,
            flight=self.landed_flight,
            rating=3,
            comment="Initial comment",
        )

        # Other user cannot edit.
        self.client.force_authenticate(user=self.other_user)
        forbidden_resp = self.client.patch(
            reverse("review-update", kwargs={"id": review.id}),
            {"rating": 1},
            format="json",
        )
        self.assertEqual(forbidden_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Owner cannot tamper with booking/user/flight/is_visible.
        self.client.force_authenticate(user=self.user)
        tamper_resp = self.client.patch(
            reverse("review-update", kwargs={"id": review.id}),
            {"rating": 5, "flight": str(self.past_scheduled_flight.id)},
            format="json",
        )
        self.assertEqual(tamper_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Owner update succeeds.
        ok_resp = self.client.patch(
            reverse("review-update", kwargs={"id": review.id}),
            {"rating": 5, "comment": "Updated positive review"},
            format="json",
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_resp.data["rating"], 5)
        self.assertEqual(ok_resp.data["comment"], "Updated positive review")

        # Model-level immutability guard also blocks changing relations directly.
        review.refresh_from_db()
        review.flight = self.past_scheduled_flight
        with self.assertRaises(ValidationError):
            review.save()

    def test_public_reviews_list_summary_and_pagination_hide_pii(self) -> None:
        # Create 12 visible reviews and 1 hidden review on landed_flight.
        reviews = []
        for idx in range(12):
            reviewer = User.objects.create_user(
                email=f"reviewer{idx}@example.com",
                password="StrongPassword123!",
                first_name=f"Passenger{idx}",
                last_name="Last",
                approval_status=User.ApprovalStatus.APPROVED,
            )
            booking = self._create_booking(
                ref=f"AB-PUB{idx:03d}",
                user=reviewer,
                flight=self.landed_flight,
                booking_status=Booking.BookingStatus.CONFIRMED,
            )
            reviews.append(
                FlightReview.objects.create(
                    booking=booking,
                    user=reviewer,
                    flight=self.landed_flight,
                    rating=(idx % 5) + 1,
                    comment=f"Review #{idx}",
                    is_visible=True,
                )
            )

        hidden_booking = self._create_booking(
            ref="AB-PUBHID",
            user=self.other_user,
            flight=self.landed_flight,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        FlightReview.objects.create(
            booking=hidden_booking,
            user=self.other_user,
            flight=self.landed_flight,
            rating=1,
            comment="Hidden review should not affect public output",
            is_visible=False,
        )

        # Unauthenticated access works and paginates with page_size=10.
        self.client.force_authenticate(user=None)
        list_resp = self.client.get(
            reverse("flight-review-list", kwargs={"flight_id": self.landed_flight.id})
        )
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data["count"], 12)
        self.assertEqual(len(list_resp.data["results"]), 10)
        first_item = list_resp.data["results"][0]
        self.assertNotIn("email", first_item)
        self.assertNotIn("user", first_item)
        self.assertNotIn("booking", first_item)
        self.assertTrue(first_item["reviewer_display_name"].endswith(" L."))

        # Summary aggregates only visible reviews.
        summary_resp = self.client.get(
            reverse("flight-review-summary", kwargs={"flight_id": self.landed_flight.id})
        )
        self.assertEqual(summary_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(summary_resp.data["total_reviews"], 12)
        dist = summary_resp.data["rating_distribution"]
        # Ratings assigned for idx=0..11: (idx % 5)+1 -> 1:3, 2:3, 3:2, 4:2, 5:2 -> sum=33 -> avg=2.75
        self.assertEqual(dist, {"5": 2, "4": 2, "3": 2, "2": 3, "1": 3})
        self.assertEqual(summary_resp.data["average_rating"], 2.75)

        # Empty summary returns null average and 0 counts.
        empty_summary = self.client.get(
            reverse(
                "flight-review-summary",
                kwargs={"flight_id": self.past_scheduled_flight.id},
            )
        )
        self.assertEqual(empty_summary.status_code, status.HTTP_200_OK)
        self.assertIsNone(empty_summary.data["average_rating"])
        self.assertEqual(empty_summary.data["total_reviews"], 0)
        self.assertEqual(
            empty_summary.data["rating_distribution"],
            {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0},
        )

    def test_booking_eligibility_endpoint_and_query_efficiency(self) -> None:
        self.client.force_authenticate(user=self.user)

        # Already review one of the eligible bookings so only one remains eligible.
        FlightReview.objects.create(
            booking=self.confirmed_past_arrival_booking,
            user=self.user,
            flight=self.past_scheduled_flight,
            rating=5,
            comment="Great!",
        )

        # Eligible filter returns only confirmed, completed, unreviewed bookings.
        eligible_resp = self.client.get(
            reverse("booking-list-create"),
            {"mine": "true", "review_eligible": "true"},
        )
        self.assertEqual(eligible_resp.status_code, status.HTTP_200_OK)
        eligible_ids = {item["id"] for item in eligible_resp.data["results"]}
        self.assertEqual(eligible_ids, {str(self.confirmed_landed_booking.id)})
        self.assertEqual(
            eligible_resp.data["results"][0]["review_eligibility"],
            REVIEW_STATUS_ELIGIBLE,
        )

        # All bookings for user show distinct ELIGIBLE / SUBMITTED / NOT_ELIGIBLE statuses without N+1 queries.
        with self.assertNumQueries(2):
            all_resp = self.client.get(reverse("booking-list-create"), {"mine": "true"})
        self.assertEqual(all_resp.status_code, status.HTTP_200_OK)
        by_ref = {row["booking_reference"]: row for row in all_resp.data["results"]}
        self.assertEqual(by_ref["AB-REV001"]["review_eligibility"], REVIEW_STATUS_ELIGIBLE)
        self.assertEqual(by_ref["AB-REV002"]["review_eligibility"], REVIEW_STATUS_SUBMITTED)
        self.assertEqual(by_ref["AB-REV003"]["review_eligibility"], REVIEW_STATUS_NOT_ELIGIBLE)
        self.assertEqual(by_ref["AB-REV004"]["review_eligibility"], REVIEW_STATUS_NOT_ELIGIBLE)
        self.assertEqual(by_ref["AB-REV006"]["review_eligibility"], REVIEW_STATUS_NOT_ELIGIBLE)
        self.assertEqual(by_ref["AB-REV007"]["review_eligibility"], REVIEW_STATUS_NOT_ELIGIBLE)

    def test_admin_moderation_permissions_and_visibility_toggle(self) -> None:
        review = FlightReview.objects.create(
            booking=self.confirmed_landed_booking,
            user=self.user,
            flight=self.landed_flight,
            rating=5,
            comment="Moderation test review",
        )

        # Normal user denied across all admin review endpoints.
        self.client.force_authenticate(user=self.user)
        for method, url in (
            ("get", reverse("admin-review-list")),
            ("get", reverse("admin-review-detail", kwargs={"id": review.id})),
            ("post", reverse("admin-review-hide", kwargs={"id": review.id})),
            ("post", reverse("admin-review-restore", kwargs={"id": review.id})),
        ):
            resp = getattr(self.client, method)(url)
            self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Admin lists, filters, hides, and restores.
        self.client.force_authenticate(user=self.admin)
        admin_list = self.client.get(reverse("admin-review-list"), {"rating": 5})
        self.assertEqual(admin_list.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_list.data["count"], 1)
        self.assertEqual(admin_list.data["results"][0]["booking_reference"], "AB-REV001")

        hide_resp = self.client.post(reverse("admin-review-hide", kwargs={"id": review.id}))
        self.assertEqual(hide_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(hide_resp.data["review"]["is_visible"])

        # Hidden review absent from public list and summary.
        public_after_hide = self.client.get(
            reverse("flight-review-list", kwargs={"flight_id": self.landed_flight.id})
        )
        self.assertEqual(public_after_hide.data["count"], 0)
        summary_after_hide = self.client.get(
            reverse("flight-review-summary", kwargs={"flight_id": self.landed_flight.id})
        )
        self.assertEqual(summary_after_hide.data["total_reviews"], 0)
        self.assertIsNone(summary_after_hide.data["average_rating"])

        # Restore brings it back.
        restore_resp = self.client.post(
            reverse("admin-review-restore", kwargs={"id": review.id})
        )
        self.assertEqual(restore_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(restore_resp.data["review"]["is_visible"])

        public_after_restore = self.client.get(
            reverse("flight-review-list", kwargs={"flight_id": self.landed_flight.id})
        )
        self.assertEqual(public_after_restore.data["count"], 1)

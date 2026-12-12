"""Automated tests for Flight model, public search, details, and admin CRUD."""

from datetime import datetime, timedelta, timezone as dt_timezone
from decimal import Decimal
from unittest.mock import patch

from django.core.management import call_command
from django.db.models.deletion import ProtectedError
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.flights.models import Flight


@override_settings(AIRLABS_ENABLED=False, AIRLABS_API_KEY="")
class FlightManagementAndSearchTests(APITestCase):
    """Comprehensive tests for Phase 3 flight management and search."""

    def setUp(self) -> None:
        self.public_list_url = reverse("flight-list")
        self.public_search_alias_url = reverse("flight-search")
        self.admin_list_url = reverse("admin-flight-list-create")

        self.admin = User.objects.create_superuser(
            email="flight-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Flight",
            last_name="Admin",
        )
        self.user = User.objects.create_user(
            email="traveler@airbooking.local",
            password="StrongPassword123!",
            first_name="Regular",
            last_name="User",
            approval_status=User.ApprovalStatus.APPROVED,
        )

        self.base_dep = datetime(2026, 12, 20, 6, 30, tzinfo=dt_timezone.utc)

        self.flight_cok_del = Flight.objects.create(
            flight_number="AI101",
            airline="Air India",
            airline_iata="AI",
            flight_iata="AI101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=self.base_dep,
            arrival_time=self.base_dep + timedelta(hours=3, minutes=15),
            ticket_price=Decimal("145.00"),
            total_seats=180,
            available_seats=42,
            flight_status=Flight.FlightStatus.ON_TIME,
        )

        self.flight_cok_bom = Flight.objects.create(
            flight_number="6E204",
            airline="IndiGo",
            airline_iata="6E",
            flight_iata="6E204",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Chhatrapati Shivaji Maharaj International Airport",
            destination_iata="BOM",
            departure_time=self.base_dep + timedelta(hours=4),
            arrival_time=self.base_dep + timedelta(hours=6),
            ticket_price=Decimal("89.50"),
            total_seats=150,
            available_seats=100,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )

        self.flight_next_day = Flight.objects.create(
            flight_number="UK305",
            airline="Vistara",
            airline_iata="UK",
            flight_iata="UK305",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=self.base_dep + timedelta(days=1, hours=2),
            arrival_time=self.base_dep + timedelta(days=1, hours=5),
            ticket_price=Decimal("220.00"),
            total_seats=160,
            available_seats=15,
            flight_status=Flight.FlightStatus.DELAYED,
        )

        self.cancelled_flight = Flight.objects.create(
            flight_number="AI999",
            airline="Air India",
            airline_iata="AI",
            flight_iata="AI999",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=self.base_dep + timedelta(hours=8),
            arrival_time=self.base_dep + timedelta(hours=11),
            ticket_price=Decimal("110.00"),
            total_seats=180,
            available_seats=180,
            flight_status=Flight.FlightStatus.CANCELLED,
        )

    def _valid_flight_payload(self, **overrides) -> dict:
        dep = (self.base_dep + timedelta(days=3)).isoformat()
        arr = (self.base_dep + timedelta(days=3, hours=2, minutes=30)).isoformat()
        payload = {
            "flight_number": "sq401",
            "airline": "Singapore Airlines",
            "airline_iata": "sq",
            "origin": "Changi Airport",
            "origin_iata": "sin",
            "destination": "Cochin International Airport",
            "destination_iata": "cok",
            "departure_time": dep,
            "arrival_time": arr,
            "ticket_price": "310.00",
            "total_seats": 200,
        }
        payload.update(overrides)
        return payload

    # ------------------------------------------------------------------
    # Admin Flight CRUD & Permissions
    # ------------------------------------------------------------------
    def test_admin_can_create_update_and_delete_flight(self) -> None:
        self.client.force_authenticate(user=self.admin)

        create_res = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(),
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        flight_id = create_res.data["id"]
        self.assertEqual(create_res.data["flight_number"], "SQ401")
        self.assertEqual(create_res.data["origin_iata"], "SIN")
        self.assertEqual(create_res.data["destination_iata"], "COK")
        self.assertEqual(create_res.data["available_seats"], 200)
        self.assertEqual(create_res.data["flight_status"], Flight.FlightStatus.SCHEDULED)

        detail_url = reverse("admin-flight-detail", kwargs={"id": flight_id})
        patch_res = self.client.patch(
            detail_url,
            {"flight_status": Flight.FlightStatus.BOARDING, "ticket_price": "325.00"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["flight_status"], Flight.FlightStatus.BOARDING)
        self.assertEqual(patch_res.data["ticket_price"], "325.00")

        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Flight.objects.filter(id=flight_id).exists())

    def test_non_admin_and_unauthenticated_cannot_manage_flights(self) -> None:
        detail_url = reverse("admin-flight-detail", kwargs={"id": self.flight_cok_del.id})

        # Unauthenticated
        self.assertEqual(self.client.get(self.admin_list_url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.post(self.admin_list_url, self._valid_flight_payload(), format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_401_UNAUTHORIZED)

        # Normal approved user
        self.client.force_authenticate(user=self.user)
        self.assertEqual(self.client.get(self.admin_list_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(self.admin_list_url, self._valid_flight_payload(), format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(detail_url, {"ticket_price": "99.00"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_invalid_flight_data_rejected(self) -> None:
        self.client.force_authenticate(user=self.admin)

        # Departure >= Arrival
        res_time = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(arrival_time=(self.base_dep + timedelta(days=2)).isoformat()),
            format="json",
        )
        self.assertEqual(res_time.status_code, status.HTTP_400_BAD_REQUEST)

        # Non-positive price
        res_price = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(ticket_price="0.00"),
            format="json",
        )
        self.assertEqual(res_price.status_code, status.HTTP_400_BAD_REQUEST)

        # Available seats > Total seats
        res_seats = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(total_seats=50, available_seats=60),
            format="json",
        )
        self.assertEqual(res_seats.status_code, status.HTTP_400_BAD_REQUEST)

        # Same origin & destination IATA
        res_same = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(origin_iata="COK", destination_iata="COK"),
            format="json",
        )
        self.assertEqual(res_same.status_code, status.HTTP_400_BAD_REQUEST)

        # Duplicate flight_number + departure_time
        res_dup = self.client.post(
            self.admin_list_url,
            self._valid_flight_payload(
                flight_number=self.flight_cok_del.flight_number,
                departure_time=self.flight_cok_del.departure_time.isoformat(),
                arrival_time=(self.flight_cok_del.departure_time + timedelta(hours=2)).isoformat(),
            ),
            format="json",
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

    @patch.object(Flight, "delete", side_effect=ProtectedError("Cannot delete", set()))
    def test_delete_protected_flight_returns_conflict(self, _mock_delete) -> None:
        self.client.force_authenticate(user=self.admin)
        detail_url = reverse("admin-flight-detail", kwargs={"id": self.flight_cok_del.id})
        res = self.client.delete(detail_url)
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(res.data["code"], "FLIGHT_HAS_BOOKINGS")

    # ------------------------------------------------------------------
    # Public Flight Search & Details
    # ------------------------------------------------------------------
    def test_public_users_can_search_flights_and_cancelled_excluded(self) -> None:
        res = self.client.get(self.public_list_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = {item["id"] for item in res.data["results"]}
        self.assertEqual(res.data["count"], 3)
        self.assertNotIn(str(self.cancelled_flight.id), ids)

        # Alias route /api/flights/search/ works identically
        alias_res = self.client.get(self.public_search_alias_url)
        self.assertEqual(alias_res.status_code, status.HTTP_200_OK)
        self.assertEqual(alias_res.data["count"], 3)

        # Admin endpoint still sees cancelled flight
        self.client.force_authenticate(user=self.admin)
        admin_res = self.client.get(self.admin_list_url)
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_res.data["count"], 4)

    def test_origin_and_destination_filters_by_iata_and_name(self) -> None:
        # By IATA
        res_iata = self.client.get(
            self.public_list_url,
            {"origin": "cok", "destination": "del"},
        )
        self.assertEqual(res_iata.status_code, status.HTTP_200_OK)
        self.assertEqual(res_iata.data["count"], 2)

        # By airport name substring & city alias (kochi -> Cochin/COK)
        res_name = self.client.get(
            self.public_list_url,
            {"origin": "Cochin", "destination": "Chhatrapati"},
        )
        self.assertEqual(res_name.status_code, status.HTTP_200_OK)
        self.assertEqual(res_name.data["count"], 1)
        self.assertEqual(res_name.data["results"][0]["flight_number"], "6E204")

        res_alias = self.client.get(
            self.public_list_url,
            {"origin": "kochi", "destination": "Delhi"},
        )
        self.assertEqual(res_alias.status_code, status.HTTP_200_OK)
        self.assertEqual(res_alias.data["count"], 2)

    def test_departure_date_filtering(self) -> None:
        res_day1 = self.client.get(self.public_list_url, {"departure_date": "2026-12-20"})
        self.assertEqual(res_day1.status_code, status.HTTP_200_OK)
        self.assertEqual(res_day1.data["count"], 2)

        res_day2 = self.client.get(self.public_list_url, {"departure_date": "2026-12-21"})
        self.assertEqual(res_day2.status_code, status.HTTP_200_OK)
        self.assertEqual(res_day2.data["count"], 1)
        self.assertEqual(res_day2.data["results"][0]["flight_number"], "UK305")

    def test_price_filtering_and_validation(self) -> None:
        res_range = self.client.get(
            self.public_list_url,
            {"min_price": "100", "max_price": "160"},
        )
        self.assertEqual(res_range.status_code, status.HTTP_200_OK)
        self.assertEqual(res_range.data["count"], 1)
        self.assertEqual(res_range.data["results"][0]["flight_number"], "AI101")

        # Invalid min > max
        res_bad = self.client.get(
            self.public_list_url,
            {"min_price": "300", "max_price": "100"},
        )
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)

        # min_seats availability filter
        res_seats = self.client.get(self.public_list_url, {"min_seats": 50})
        self.assertEqual(res_seats.status_code, status.HTTP_200_OK)
        self.assertEqual(res_seats.data["count"], 1)
        self.assertEqual(res_seats.data["results"][0]["flight_number"], "6E204")

    def test_pagination_and_ordering(self) -> None:
        res_p1 = self.client.get(
            self.public_list_url,
            {"page": 1, "page_size": 2, "ordering": "ticket_price"},
        )
        self.assertEqual(res_p1.status_code, status.HTTP_200_OK)
        self.assertEqual(res_p1.data["count"], 3)
        self.assertEqual(len(res_p1.data["results"]), 2)
        self.assertEqual(res_p1.data["results"][0]["flight_number"], "6E204")
        self.assertIsNotNone(res_p1.data["next"])

        res_p2 = self.client.get(
            self.public_list_url,
            {"page": 2, "page_size": 2, "ordering": "ticket_price"},
        )
        self.assertEqual(res_p2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_p2.data["results"]), 1)
        self.assertEqual(res_p2.data["results"][0]["flight_number"], "UK305")

    def test_public_flight_detail_endpoint(self) -> None:
        detail_url = reverse("flight-detail", kwargs={"id": self.flight_cok_del.id})
        res = self.client.get(detail_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["flight_number"], "AI101")
        self.assertEqual(res.data["duration_minutes"], 195)
        self.assertEqual(res.data["available_seats"], 42)
        self.assertNotIn("created_at", res.data)
        self.assertNotIn("updated_at", res.data)

    def test_seed_flights_command_is_idempotent(self) -> None:
        initial_count = Flight.objects.count()
        call_command("seed_flights")
        after_first = Flight.objects.count()
        self.assertGreater(after_first, initial_count)

        call_command("seed_flights")
        self.assertEqual(Flight.objects.count(), after_first)


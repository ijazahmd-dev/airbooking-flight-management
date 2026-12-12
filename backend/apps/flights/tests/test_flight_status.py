"""Tests for AirLabs adapter, status mapping, Redis caching, fallback, Celery sync, and data protection."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.core.cache import cache
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
import requests
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.bookings.models import Booking, Payment
from apps.flights.models import Flight
from apps.flights.providers.mapping import map_airlabs_status
from apps.flights.services import get_provider_health
from apps.flights.tasks import sync_single_flight_status, sync_upcoming_flight_statuses


def _mock_http_response(*, status_code: int = 200, json_data=None, json_error: bool = False):
    resp = MagicMock()
    resp.status_code = status_code
    if json_error:
        resp.json.side_effect = ValueError("Invalid JSON")
    else:
        resp.json.return_value = json_data
    return resp


class FlightStatusIntegrationTests(APITestCase):
    """Verify AirLabs integration, fallback states, caching, Celery sync, and inventory protection."""

    def setUp(self) -> None:
        cache.clear()
        now = timezone.now()
        self.flight = Flight.objects.create(
            flight_number="AI101",
            airline="Air India",
            airline_iata="AI",
            flight_iata="AI101",
            origin="Cochin International Airport",
            origin_iata="COK",
            destination="Indira Gandhi International Airport",
            destination_iata="DEL",
            departure_time=now + timedelta(hours=3),
            arrival_time=now + timedelta(hours=6),
            ticket_price=Decimal("199.00"),
            total_seats=120,
            available_seats=85,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        self.status_url = reverse("flight-status", kwargs={"id": self.flight.id})

        self.user = User.objects.create_user(
            email="status-user@airbooking.local",
            password="StrongPassword123!",
            first_name="Status",
            last_name="User",
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.booking = Booking.objects.create(
            user=self.user,
            flight=self.flight,
            seats=2,
            unit_price=Decimal("199.00"),
            total_amount=Decimal("398.00"),
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.payment = Payment.objects.create(
            booking=self.booking,
            amount=Decimal("398.00"),
            payment_status=Payment.PaymentStatus.SUCCESS,
            payment_method=Payment.PaymentMethod.CARD,
        )

    def tearDown(self) -> None:
        cache.clear()

    # ------------------------------------------------------------------
    # Status Mapping Tests
    # ------------------------------------------------------------------
    def test_status_mapping_known_and_unknown_values(self) -> None:
        self.assertEqual(
            map_airlabs_status("scheduled", existing_status=Flight.FlightStatus.ON_TIME),
            (Flight.FlightStatus.SCHEDULED, True),
        )
        self.assertEqual(
            map_airlabs_status(
                "scheduled",
                departure_delay_minutes=25,
                existing_status=Flight.FlightStatus.ON_TIME,
            ),
            (Flight.FlightStatus.DELAYED, True),
        )
        self.assertEqual(
            map_airlabs_status("en-route", existing_status=Flight.FlightStatus.SCHEDULED),
            (Flight.FlightStatus.DEPARTED, True),
        )
        self.assertEqual(
            map_airlabs_status("active", existing_status=Flight.FlightStatus.SCHEDULED),
            (Flight.FlightStatus.DEPARTED, True),
        )
        self.assertEqual(
            map_airlabs_status("landed", existing_status=Flight.FlightStatus.DEPARTED),
            (Flight.FlightStatus.LANDED, True),
        )
        self.assertEqual(
            map_airlabs_status("cancelled", existing_status=Flight.FlightStatus.ON_TIME),
            (Flight.FlightStatus.CANCELLED, True),
        )
        self.assertEqual(
            map_airlabs_status("boarding", existing_status=Flight.FlightStatus.ON_TIME),
            (Flight.FlightStatus.BOARDING, True),
        )

        # Unknown status must preserve existing DB status
        self.assertEqual(
            map_airlabs_status("diverted_custom", existing_status=Flight.FlightStatus.ON_TIME),
            (Flight.FlightStatus.ON_TIME, False),
        )
        self.assertEqual(
            map_airlabs_status(None, existing_status=Flight.FlightStatus.DELAYED),
            (Flight.FlightStatus.DELAYED, False),
        )

    # ------------------------------------------------------------------
    # AirLabs Success, Caching & Data Protection
    # ------------------------------------------------------------------
    @override_settings(
        AIRLABS_ENABLED=True,
        AIRLABS_API_KEY="secret-test-key-should-never-leak",
        FLIGHT_STATUS_CACHE_TTL_SECONDS=180,
    )
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_airlabs_success_cache_hit_and_inventory_protection(self, mock_get) -> None:
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": {
                    "flight_iata": "AI101",
                    "airline_name": "Air India",
                    "airline_iata": "AI",
                    "dep_iata": "COK",
                    "arr_iata": "DEL",
                    "dep_time_utc": "2026-12-12 06:30",
                    "dep_estimated_utc": "2026-12-12 06:50",
                    "arr_time_utc": "2026-12-12 09:45",
                    "dep_delayed": 20,
                    "dep_terminal": "T3",
                    "dep_gate": "G12",
                    "arr_terminal": "T3",
                    "arr_gate": "A4",
                    "aircraft_icao": "A320",
                    "status": "delayed",
                    "updated": 1765500000,
                    # Malicious/unrelated fields that must NEVER overwrite local inventory
                    "ticket_price": "1.00",
                    "available_seats": 0,
                }
            },
        )

        # First call -> LIVE from AirLabs
        res1 = self.client.get(self.status_url)
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res1.data["data_source"], "LIVE")
        self.assertFalse(res1.data["is_stale"])
        self.assertEqual(res1.data["normalized_status"], Flight.FlightStatus.DELAYED)
        self.assertEqual(res1.data["departure_terminal"], "T3")
        self.assertEqual(res1.data["departure_gate"], "G12")
        self.assertEqual(res1.data["departure_delay_minutes"], 20)
        self.assertEqual(res1.data["aircraft_icao"], "A320")
        self.assertNotIn("secret-test-key", str(res1.data))
        mock_get.assert_called_once()

        # Verify DB status & telemetry updated, while price/seats/bookings untouched
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.flight_status, Flight.FlightStatus.DELAYED)
        self.assertEqual(self.flight.ticket_price, Decimal("199.00"))
        self.assertEqual(self.flight.total_seats, 120)
        self.assertEqual(self.flight.available_seats, 85)
        self.assertIsNotNone(self.flight.status_last_synced_at)

        self.booking.refresh_from_db()
        self.payment.refresh_from_db()
        self.assertEqual(self.booking.booking_status, Booking.BookingStatus.CONFIRMED)
        self.assertEqual(self.booking.total_amount, Decimal("398.00"))
        self.assertEqual(self.payment.payment_status, Payment.PaymentStatus.SUCCESS)

        # Second call within TTL -> CACHED without calling AirLabs again
        res2 = self.client.get(self.status_url)
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data["data_source"], "CACHED")
        self.assertFalse(res2.data["is_stale"])
        mock_get.assert_called_once()

        # Provider health recorded cleanly
        health = get_provider_health()
        self.assertTrue(health["enabled"])
        self.assertTrue(health["last_request_succeeded"])
        self.assertEqual(health["synced_flights_count"], 1)
        self.assertNotIn("secret-test-key", str(health))

    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_missing_provider_fields_and_unknown_status_preserve_db_status(self, mock_get) -> None:
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": {
                    "flight_iata": "AI101",
                    "status": "mystery_provider_code",
                    "dep_terminal": None,
                    "dep_gate": None,
                }
            },
        )

        res = self.client.get(self.status_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data_source"], "LIVE")
        self.assertEqual(res.data["normalized_status"], Flight.FlightStatus.ON_TIME)
        self.assertFalse(res.data["status_mapped"])
        self.assertIsNone(res.data["departure_terminal"])

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.flight_status, Flight.FlightStatus.ON_TIME)

    # ------------------------------------------------------------------
    # Disabled, Missing Key & Error Fallback Tests
    # ------------------------------------------------------------------
    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_missing_api_key_uses_demo_fallback_without_http_calls(self, mock_get) -> None:
        res = self.client.get(self.status_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data_source"], "DEMO")
        self.assertFalse(res.data["is_stale"])
        self.assertEqual(res.data["normalized_status"], Flight.FlightStatus.ON_TIME)
        mock_get.assert_not_called()

    @override_settings(AIRLABS_ENABLED=False, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_disabled_integration_makes_no_external_calls(self, mock_get) -> None:
        res = self.client.get(self.status_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data_source"], "DEMO")
        mock_get.assert_not_called()

    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_error_responses_and_stale_cached_fallback(self, mock_get) -> None:
        # 1. Auth error (401) with no prior cache -> DEMO fallback, key never leaked
        mock_get.return_value = _mock_http_response(status_code=401)
        res_auth = self.client.get(self.status_url)
        self.assertEqual(res_auth.status_code, status.HTTP_200_OK)
        self.assertEqual(res_auth.data["data_source"], "DEMO")
        health = get_provider_health()
        self.assertFalse(health["last_request_succeeded"])
        self.assertNotIn("secret-test-key", str(health))

        # 2. Rate limit (429), timeout, invalid JSON -> DEMO fallback when no stale cache
        mock_get.return_value = _mock_http_response(status_code=429)
        self.assertEqual(self.client.get(self.status_url).data["data_source"], "DEMO")

        mock_get.side_effect = requests.Timeout("Read timed out for https://airlabs.co?api_key=secret-test-key")
        self.assertEqual(self.client.get(self.status_url).data["data_source"], "DEMO")
        self.assertNotIn("secret-test-key", str(get_provider_health()))

        mock_get.side_effect = None
        mock_get.return_value = _mock_http_response(status_code=200, json_error=True)
        self.assertEqual(self.client.get(self.status_url).data["data_source"], "DEMO")

        # 3. Populate live cache first, then simulate provider failure on ?refresh=true -> stale CACHED
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={"response": {"flight_iata": "AI101", "status": "boarding", "dep_gate": "B7"}},
        )
        live_res = self.client.get(self.status_url)
        self.assertEqual(live_res.data["data_source"], "LIVE")

        mock_get.side_effect = requests.Timeout("timeout")
        stale_res = self.client.get(self.status_url, {"refresh": "true"})
        self.assertEqual(stale_res.status_code, status.HTTP_200_OK)
        self.assertEqual(stale_res.data["data_source"], "CACHED")
        self.assertTrue(stale_res.data["is_stale"])
        self.assertEqual(stale_res.data["departure_gate"], "B7")

    # ------------------------------------------------------------------
    # Celery Background Synchronization Tests
    # ------------------------------------------------------------------
    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_celery_sync_skips_historical_and_respects_auth_errors(self, mock_get) -> None:
        # Historical flight is skipped without calling AirLabs
        historical = Flight.objects.create(
            flight_number="AI001",
            airline="Air India",
            airline_iata="AI",
            flight_iata="AI001",
            origin="Cochin",
            origin_iata="COK",
            destination="Delhi",
            destination_iata="DEL",
            departure_time=timezone.now() - timedelta(days=2),
            arrival_time=timezone.now() - timedelta(days=2) + timedelta(hours=3),
            ticket_price=Decimal("100.00"),
            total_seats=50,
            available_seats=50,
            flight_status=Flight.FlightStatus.LANDED,
        )
        self.assertEqual(
            sync_single_flight_status.apply(args=(str(historical.id),)).get(),
            "skipped_historical",
        )
        mock_get.assert_not_called()

        # Permanent auth error in AirLabs JSON stops cleanly without infinite retry
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={"error": {"code": "invalid_api_key", "message": "Invalid key"}},
        )
        result = sync_single_flight_status.apply(args=(str(self.flight.id),)).get()
        self.assertEqual(result, "failed:PROVIDER_AUTH_FAILED")

        # Batch sync stops early on auth/rate-limit errors
        batch_res = sync_upcoming_flight_statuses.apply().get()
        self.assertEqual(batch_res["status"], "completed")
        self.assertEqual(batch_res["synced"], 0)
        self.assertEqual(batch_res["failed"], 1)

    # ------------------------------------------------------------------
    # AirLabs Schedule Import & Search Auto-Sync Tests
    # ------------------------------------------------------------------
    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_admin_import_airlabs_schedules_and_search_sync(self, mock_get) -> None:
        admin = User.objects.create_superuser(
            email="airlabs-admin@airbooking.local",
            password="StrongPassword123!",
            first_name="Airlabs",
            last_name="Admin",
        )
        import_url = reverse("admin-flight-import-airlabs")

        # Regular user rejected (403)
        self.client.force_authenticate(user=self.user)
        self.assertEqual(
            self.client.post(
                import_url,
                {"origin_iata": "COK", "destination_iata": "DEL"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin imports live AirLabs /schedules response
        dep_dt = timezone.now() + timedelta(hours=5)
        arr_dt = dep_dt + timedelta(hours=3)
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": [
                    {
                        "flight_iata": "AI9930",
                        "airline_iata": "AI",
                        "dep_iata": "COK",
                        "arr_iata": "DEL",
                        "dep_time_utc": dep_dt.strftime("%Y-%m-%d %H:%M"),
                        "arr_time_utc": arr_dt.strftime("%Y-%m-%d %H:%M"),
                        "dep_terminal": "T3",
                        "dep_gate": "12",
                        "status": "scheduled",
                    }
                ]
            },
        )
        self.client.force_authenticate(user=admin)
        import_res = self.client.post(
            import_url,
            {
                "origin_iata": "COK",
                "destination_iata": "DEL",
                "default_price": "210.00",
                "default_seats": 160,
            },
            format="json",
        )
        self.assertEqual(import_res.status_code, status.HTTP_200_OK)
        self.assertEqual(import_res.data["created"], 1)
        self.assertEqual(import_res.data["updated"], 0)
        created_flight = Flight.objects.get(flight_number="AI9930")
        self.assertEqual(created_flight.ticket_price, Decimal("210.00"))
        self.assertEqual(created_flight.total_seats, 160)
        self.assertEqual(created_flight.departure_gate, "12")

        # Re-importing updates status/gate without altering price/seats
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": [
                    {
                        "flight_iata": "AI9930",
                        "airline_iata": "AI",
                        "dep_iata": "COK",
                        "arr_iata": "DEL",
                        "dep_time_utc": dep_dt.strftime("%Y-%m-%d %H:%M"),
                        "arr_time_utc": arr_dt.strftime("%Y-%m-%d %H:%M"),
                        "dep_gate": "15",
                        "status": "boarding",
                    }
                ]
            },
        )
        reimport_res = self.client.post(
            import_url,
            {
                "origin_iata": "COK",
                "destination_iata": "DEL",
                "default_price": "99.00",
                "default_seats": 10,
            },
            format="json",
        )
        self.assertEqual(reimport_res.status_code, status.HTTP_200_OK)
        self.assertEqual(reimport_res.data["updated"], 1)
        created_flight.refresh_from_db()
        self.assertEqual(created_flight.flight_status, Flight.FlightStatus.BOARDING)
        self.assertEqual(created_flight.departure_gate, "15")
        self.assertEqual(created_flight.ticket_price, Decimal("210.00"))
        self.assertEqual(created_flight.total_seats, 160)

        # Public route search syncs once per cooldown window
        self.client.force_authenticate(user=None)
        search_url = reverse("flight-list")
        call_count_before = mock_get.call_count
        s1 = self.client.get(search_url, {"origin": "kochi", "destination": "Delhi"})
        self.assertEqual(s1.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(s1.data["count"], 1)
        self.assertEqual(mock_get.call_count, call_count_before + 1)

        # Second search hits Redis cooldown without extra AirLabs request
        s2 = self.client.get(search_url, {"origin": "kochi", "destination": "Delhi"})
        self.assertEqual(s2.status_code, status.HTTP_200_OK)
        self.assertEqual(mock_get.call_count, call_count_before + 1)

        # Future dates within and beyond the 30-day window (both route-filtered & date-only) return flights
        future_date_18 = (timezone.now().date() + timedelta(days=18)).isoformat()
        s_future_route = self.client.get(
            search_url,
            {"origin": "kochi", "destination": "Delhi", "departure_date": future_date_18},
        )
        self.assertEqual(s_future_route.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(s_future_route.data["count"], 1)

        future_date_45 = (timezone.now().date() + timedelta(days=45)).isoformat()
        s_future_date_only = self.client.get(search_url, {"departure_date": future_date_45})
        self.assertEqual(s_future_date_only.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(s_future_date_only.data["count"], 1)

    @override_settings(AIRLABS_ENABLED=False, AIRLABS_API_KEY="")
    def test_departure_date_filter_supports_browser_tz_offset(self) -> None:
        # 2026-12-15 20:00 UTC is 2026-12-16 01:30 IST (tz_offset=-330)
        Flight.objects.create(
            flight_number="IX2299",
            airline="Air India Express",
            airline_iata="IX",
            flight_iata="IX2299",
            origin="Cochin",
            origin_iata="COK",
            destination="Delhi",
            destination_iata="DEL",
            departure_time="2026-12-15T20:00:00Z",
            arrival_time="2026-12-15T23:15:00Z",
            ticket_price=Decimal("160.00"),
            total_seats=180,
            available_seats=180,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        search_url = reverse("flight-list")
        # In UTC, it matches Dec 15; with IST offset (-330), it matches Dec 16
        res_ist = self.client.get(
            search_url,
            {"departure_date": "2026-12-16", "tz_offset": -330},
        )
        self.assertEqual(res_ist.status_code, status.HTTP_200_OK)
        flight_nums = [f["flight_number"] for f in res_ist.data["results"]]
        self.assertIn("IX2299", flight_nums)

    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_status_lookup_falls_back_to_schedules_when_flight_endpoint_empty(self, mock_get) -> None:
        mock_get.side_effect = [
            _mock_http_response(status_code=200, json_data={"response": None}),
            _mock_http_response(
                status_code=200,
                json_data={
                    "response": [
                        {
                            "flight_iata": "AI101",
                            "status": "scheduled",
                            "dep_terminal": "T1",
                            "dep_gate": "A2",
                        }
                    ]
                },
            ),
        ]
        res = self.client.get(self.status_url, {"refresh": "true"})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data_source"], "LIVE")
        self.assertEqual(res.data["departure_terminal"], "T1")
        self.assertEqual(res.data["departure_gate"], "A2")

    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_airport_and_airline_autocomplete_suggestions(self, mock_get) -> None:
        suggest_url = reverse("flight-suggestions")

        # Single-letter airport search ("k") uses instant catalog without external API call
        res_k = self.client.get(suggest_url, {"type": "airport", "q": "k"})
        self.assertEqual(res_k.status_code, status.HTTP_200_OK)
        codes_k = [item["iata_code"] for item in res_k.data["results"]]
        self.assertIn("COK", codes_k)
        mock_get.assert_not_called()

        # Global 2+ char airport query enriches via AirLabs /suggest and caches in Redis
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": {
                    "cities": [{"name": "Reykjavik", "city_code": "REK"}],
                    "airports": [
                        {
                            "iata_code": "KEF",
                            "name": "Keflavik International Airport",
                            "city_code": "REK",
                            "country_code": "IS",
                        }
                    ],
                }
            },
        )
        res_kef = self.client.get(suggest_url, {"type": "airport", "q": "reyk"})
        self.assertEqual(res_kef.status_code, status.HTTP_200_OK)
        self.assertIn("KEF", [item["iata_code"] for item in res_kef.data["results"]])
        mock_get.assert_called_once()

        # Airline autocomplete enriches via AirLabs /airlines and prioritizes curated/local carriers
        mock_get.reset_mock()
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": [
                    {"name": "AIR Kerala", "iata_code": "KD"},
                    {"name": "AIRZENA", "iata_code": "LV"},
                    {"name": "Air Albania", "iata_code": "ZB"},
                    {"name": "Air India", "iata_code": "AI"},
                    {"name": "Air Iceland Connect", "iata_code": "NY"},
                    {"name": "Qatar Airways", "iata_code": "QR"},
                ]
            },
        )
        res_air = self.client.get(suggest_url, {"type": "airline", "q": "air"})
        self.assertEqual(res_air.status_code, status.HTTP_200_OK)
        airline_names = [item["name"] for item in res_air.data["results"]]
        self.assertIn("Air India", airline_names)
        self.assertIn("Air India Express", airline_names)
        self.assertEqual(airline_names[0], "Air India")

        # City aliases ("bangalore", "bombay", "trivandrum") return curated hubs reliably
        mock_get.return_value = _mock_http_response(status_code=200, json_data={"response": {}})
        res_blr = self.client.get(suggest_url, {"type": "airport", "q": "bangalore"})
        self.assertEqual(res_blr.status_code, status.HTTP_200_OK)
        self.assertEqual(res_blr.data["results"][0]["iata_code"], "BLR")

        res_trv = self.client.get(suggest_url, {"type": "airport", "q": "trivandrum"})
        self.assertEqual(res_trv.status_code, status.HTTP_200_OK)
        self.assertEqual(res_trv.data["results"][0]["iata_code"], "TRV")

        # Airport queries with spaces (e.g. "new delhi") succeed without failing cache operations
        res_nd = self.client.get(suggest_url, {"type": "airport", "q": "new delhi"})
        self.assertEqual(res_nd.status_code, status.HTTP_200_OK)
        self.assertEqual(res_nd.data["results"][0]["iata_code"], "DEL")

        # Search filters match formatted airport labels, airline names for placeholder DB rows, and flight numbers
        ac_flight = Flight.objects.create(
            flight_number="AC888",
            airline="AC Airlines",
            airline_iata="AC",
            flight_iata="AC888",
            origin="Kempegowda International Airport (Bengaluru)",
            origin_iata="BLR",
            destination="Toronto Pearson International Airport (Toronto)",
            destination_iata="YYZ",
            departure_time=timezone.now() + timedelta(days=5),
            arrival_time=timezone.now() + timedelta(days=5, hours=14),
            ticket_price=Decimal("780.00"),
            total_seats=200,
            available_seats=200,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        search_url = reverse("flight-list")
        res_alias_filter = self.client.get(
            search_url,
            {"origin": "Bangalore", "destination": "Toronto", "airline": "Air Canada"},
        )
        self.assertEqual(res_alias_filter.status_code, status.HTTP_200_OK)
        self.assertEqual(res_alias_filter.data["count"], 1)
        self.assertEqual(res_alias_filter.data["results"][0]["id"], str(ac_flight.id))

        res_flight_num = self.client.get(search_url, {"airline": "AC888"})
        self.assertEqual(res_flight_num.status_code, status.HTTP_200_OK)
        self.assertEqual(res_flight_num.data["count"], 1)

    @override_settings(AIRLABS_ENABLED=True, AIRLABS_API_KEY="secret-test-key")
    @patch("apps.flights.providers.airlabs.requests.Session.get")
    def test_future_flight_not_overwritten_by_todays_landed_airlabs_leg(self, mock_get) -> None:
        # 1. Far-future flight (> 36h out) skips AirLabs /flight completely and stays SCHEDULED
        far_future_dep = timezone.now() + timedelta(days=30)
        far_flight = Flight.objects.create(
            flight_number="6E6218",
            airline="IndiGo",
            airline_iata="6E",
            flight_iata="6E6218",
            origin="Indira Gandhi International Airport",
            origin_iata="DEL",
            destination="Chhatrapati Shivaji Maharaj International Airport",
            destination_iata="BOM",
            departure_time=far_future_dep,
            arrival_time=far_future_dep + timedelta(hours=2, minutes=20),
            ticket_price=Decimal("119.00"),
            total_seats=180,
            available_seats=180,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        far_status_url = reverse("flight-status", kwargs={"id": far_flight.id})
        far_res = self.client.get(far_status_url)
        self.assertEqual(far_res.status_code, status.HTTP_200_OK)
        self.assertEqual(far_res.data["data_source"], "DEMO")
        self.assertEqual(far_res.data["normalized_status"], Flight.FlightStatus.SCHEDULED)
        mock_get.assert_not_called()

        far_flight.refresh_from_db()
        self.assertEqual(far_flight.flight_status, Flight.FlightStatus.SCHEDULED)

        # 2. Upcoming flight within 36h (e.g., tomorrow) ignores prior-day "landed" AirLabs status
        tomorrow_dep = timezone.now() + timedelta(hours=14)
        tomorrow_flight = Flight.objects.create(
            flight_number="6E6219",
            airline="IndiGo",
            airline_iata="6E",
            flight_iata="6E6219",
            origin="DEL",
            origin_iata="DEL",
            destination="BOM",
            destination_iata="BOM",
            departure_time=tomorrow_dep,
            arrival_time=tomorrow_dep + timedelta(hours=2, minutes=20),
            ticket_price=Decimal("119.00"),
            total_seats=180,
            available_seats=180,
            flight_status=Flight.FlightStatus.SCHEDULED,
        )
        mock_get.return_value = _mock_http_response(
            status_code=200,
            json_data={
                "response": {
                    "flight_iata": "6E6219",
                    "status": "landed",
                    "dep_time_utc": (timezone.now() - timedelta(hours=10)).strftime("%Y-%m-%d %H:%M"),
                    "arr_time_utc": (timezone.now() - timedelta(hours=8)).strftime("%Y-%m-%d %H:%M"),
                }
            },
        )
        tomorrow_res = self.client.get(reverse("flight-status", kwargs={"id": tomorrow_flight.id}))
        self.assertEqual(tomorrow_res.status_code, status.HTTP_200_OK)
        self.assertEqual(tomorrow_res.data["normalized_status"], Flight.FlightStatus.SCHEDULED)

        tomorrow_flight.refresh_from_db()
        self.assertEqual(tomorrow_flight.flight_status, Flight.FlightStatus.SCHEDULED)

        # Far-future flight remains bookable by approved user
        self.client.force_authenticate(user=self.user)
        book_res = self.client.post(
            reverse("booking-list-create"),
            {"flight": str(far_flight.id), "seats": 1},
            format="json",
        )
        self.assertEqual(book_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(book_res.data["booking_status"], Booking.BookingStatus.PENDING_PAYMENT)



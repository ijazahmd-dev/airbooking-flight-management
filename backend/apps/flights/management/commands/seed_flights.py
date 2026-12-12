"""Management command to seed realistic upcoming flights for local evaluation."""

from datetime import datetime, time, timedelta, timezone as dt_timezone
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.flights.models import Flight

SAMPLE_FLIGHTS = [
    {
        "flight_number": "AI834",
        "airline": "Air India",
        "airline_iata": "AI",
        "flight_iata": "AI834",
        "origin": "Cochin International Airport (Kochi)",
        "origin_iata": "COK",
        "destination": "Indira Gandhi International Airport (Delhi)",
        "destination_iata": "DEL",
        "day_offset": 1,
        "dep_hour": 7,
        "dep_minute": 30,
        "duration_minutes": 195,
        "ticket_price": Decimal("145.00"),
        "total_seats": 160,
        "flight_status": Flight.FlightStatus.ON_TIME,
    },
    {
        "flight_number": "6E204",
        "airline": "IndiGo",
        "airline_iata": "6E",
        "flight_iata": "6E204",
        "origin": "Cochin International Airport (Kochi)",
        "origin_iata": "COK",
        "destination": "Indira Gandhi International Airport (Delhi)",
        "destination_iata": "DEL",
        "day_offset": 2,
        "dep_hour": 10,
        "dep_minute": 15,
        "duration_minutes": 190,
        "ticket_price": Decimal("128.50"),
        "total_seats": 180,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "AI101",
        "airline": "Air India",
        "airline_iata": "AI",
        "flight_iata": "AI101",
        "origin": "Cochin International Airport (Kochi)",
        "origin_iata": "COK",
        "destination": "Indira Gandhi International Airport (Delhi)",
        "destination_iata": "DEL",
        "day_offset": 4,
        "dep_hour": 8,
        "dep_minute": 30,
        "duration_minutes": 190,
        "ticket_price": Decimal("159.00"),
        "total_seats": 180,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "AI504",
        "airline": "Air India",
        "airline_iata": "AI",
        "flight_iata": "AI504",
        "origin": "Cochin International Airport (Kochi)",
        "origin_iata": "COK",
        "destination": "Indira Gandhi International Airport (Delhi)",
        "destination_iata": "DEL",
        "day_offset": 4,
        "dep_hour": 14,
        "dep_minute": 45,
        "duration_minutes": 200,
        "ticket_price": Decimal("172.00"),
        "total_seats": 150,
        "flight_status": Flight.FlightStatus.ON_TIME,
    },
    {
        "flight_number": "EK533",
        "airline": "Emirates",
        "airline_iata": "EK",
        "flight_iata": "EK533",
        "origin": "Cochin International Airport (Kochi)",
        "origin_iata": "COK",
        "destination": "Dubai International Airport",
        "destination_iata": "DXB",
        "day_offset": 2,
        "dep_hour": 4,
        "dep_minute": 30,
        "duration_minutes": 240,
        "ticket_price": Decimal("295.00"),
        "total_seats": 240,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "AI806",
        "airline": "Air India",
        "airline_iata": "AI",
        "flight_iata": "AI806",
        "origin": "Chhatrapati Shivaji Maharaj International Airport (Mumbai)",
        "origin_iata": "BOM",
        "destination": "Indira Gandhi International Airport (Delhi)",
        "destination_iata": "DEL",
        "day_offset": 1,
        "dep_hour": 9,
        "dep_minute": 0,
        "duration_minutes": 135,
        "ticket_price": Decimal("112.00"),
        "total_seats": 170,
        "flight_status": Flight.FlightStatus.ON_TIME,
    },
    {
        "flight_number": "AI640",
        "airline": "Air India",
        "airline_iata": "AI",
        "flight_iata": "AI640",
        "origin": "Kempegowda International Airport (Bengaluru)",
        "origin_iata": "BLR",
        "destination": "Chhatrapati Shivaji Maharaj International Airport (Mumbai)",
        "destination_iata": "BOM",
        "day_offset": 3,
        "dep_hour": 11,
        "dep_minute": 20,
        "duration_minutes": 105,
        "ticket_price": Decimal("98.00"),
        "total_seats": 144,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "BA142",
        "airline": "British Airways",
        "airline_iata": "BA",
        "flight_iata": "BA142",
        "origin": "Indira Gandhi International Airport (Delhi)",
        "origin_iata": "DEL",
        "destination": "London Heathrow Airport",
        "destination_iata": "LHR",
        "day_offset": 3,
        "dep_hour": 21,
        "dep_minute": 15,
        "duration_minutes": 560,
        "ticket_price": Decimal("680.00"),
        "total_seats": 260,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "SQ403",
        "airline": "Singapore Airlines",
        "airline_iata": "SQ",
        "flight_iata": "SQ403",
        "origin": "Indira Gandhi International Airport (Delhi)",
        "origin_iata": "DEL",
        "destination": "Singapore Changi Airport",
        "destination_iata": "SIN",
        "day_offset": 5,
        "dep_hour": 16,
        "dep_minute": 40,
        "duration_minutes": 345,
        "ticket_price": Decimal("430.00"),
        "total_seats": 220,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
    {
        "flight_number": "6E6114",
        "airline": "IndiGo",
        "airline_iata": "6E",
        "flight_iata": "6E6114",
        "origin": "Rajiv Gandhi International Airport (Hyderabad)",
        "origin_iata": "HYD",
        "destination": "Cochin International Airport (Kochi)",
        "destination_iata": "COK",
        "day_offset": 6,
        "dep_hour": 13,
        "dep_minute": 10,
        "duration_minutes": 95,
        "ticket_price": Decimal("84.00"),
        "total_seats": 180,
        "flight_status": Flight.FlightStatus.SCHEDULED,
    },
]


class Command(BaseCommand):
    help = "Seed realistic sample flights for local flight search, status, and booking evaluation."

    def handle(self, *args, **options) -> None:
        base_date = timezone.now().astimezone(dt_timezone.utc).date()
        created_count = 0

        for item in SAMPLE_FLIGHTS:
            dep_date = base_date + timedelta(days=item["day_offset"])
            departure_dt = datetime.combine(
                dep_date,
                time(item["dep_hour"], item["dep_minute"]),
                tzinfo=dt_timezone.utc,
            )
            arrival_dt = departure_dt + timedelta(minutes=item["duration_minutes"])

            _, created = Flight.objects.get_or_create(
                flight_number=item["flight_number"],
                departure_time=departure_dt,
                defaults={
                    "airline": item["airline"],
                    "airline_iata": item["airline_iata"],
                    "flight_iata": item["flight_iata"],
                    "origin": item["origin"],
                    "origin_iata": item["origin_iata"],
                    "destination": item["destination"],
                    "destination_iata": item["destination_iata"],
                    "arrival_time": arrival_dt,
                    "ticket_price": item["ticket_price"],
                    "total_seats": item["total_seats"],
                    "available_seats": item["total_seats"],
                    "flight_status": item["flight_status"],
                },
            )
            if created:
                created_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {created_count} new sample flight(s); total flights in DB: {Flight.objects.count()}"
            )
        )


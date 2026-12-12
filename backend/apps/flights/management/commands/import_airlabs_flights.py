"""Management command to import live scheduled flights from AirLabs API v9."""

from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError

from apps.flights.services import FlightServiceError, import_flights_from_airlabs

DEFAULT_ROUTES = [
    ("COK", "DEL"),
    ("DEL", "COK"),
    ("BOM", "DEL"),
    ("DEL", "BOM"),
    ("BLR", "BOM"),
    ("BLR", "DEL"),
    ("COK", "DXB"),
    ("DEL", "LHR"),
]


class Command(BaseCommand):
    help = "Import real scheduled flights from AirLabs API v9 (/schedules) into PostgreSQL."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--routes",
            nargs="+",
            default=[f"{o}-{d}" for o, d in DEFAULT_ROUTES],
            help="Routes in ORIGIN-DEST IATA format, e.g. COK-DEL BOM-DEL",
        )
        parser.add_argument("--limit", type=int, default=8, help="Max flights per route")
        parser.add_argument(
            "--days",
            type=int,
            default=30,
            help="Project primary AirLabs schedules across the next N calendar days",
        )
        parser.add_argument(
            "--seats",
            type=int,
            default=180,
            help="Default seat capacity assigned to newly imported flights",
        )

    def handle(self, *args, **options) -> None:
        total_created = 0
        total_updated = 0
        total_fetched = 0

        for route in options["routes"]:
            parts = [p.strip().upper() for p in route.split("-") if p.strip()]
            if len(parts) != 2:
                raise CommandError(f"Invalid route '{route}'. Use ORIGIN-DEST (e.g. COK-DEL).")
            origin_iata, dest_iata = parts
            try:
                summary = import_flights_from_airlabs(
                    origin_iata=origin_iata,
                    destination_iata=dest_iata,
                    limit=options["limit"],
                    default_price=None,
                    default_seats=options["seats"],
                    schedule_days_ahead=options["days"],
                )
            except FlightServiceError as exc:
                self.stderr.write(
                    self.style.WARNING(f"Skipped {origin_iata}->{dest_iata}: {exc.detail}")
                )
                continue

            total_created += summary["created"]
            total_updated += summary["updated"]
            total_fetched += summary["fetched"]
            self.stdout.write(
                f"{origin_iata}->{dest_iata}: fetched={summary['fetched']}, "
                f"created={summary['created']}, updated={summary['updated']}"
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"AirLabs import finished: {total_created} created, "
                f"{total_updated} updated ({total_fetched} fetched)."
            )
        )


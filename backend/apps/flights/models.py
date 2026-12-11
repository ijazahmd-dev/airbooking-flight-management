"""Flight model for AirBooking."""

from decimal import Decimal
import uuid

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q


class Flight(models.Model):
    """Represents a scheduled commercial flight available for search and management."""

    class FlightStatus(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        ON_TIME = "ON_TIME", "On Time"
        DELAYED = "DELAYED", "Delayed"
        BOARDING = "BOARDING", "Boarding"
        DEPARTED = "DEPARTED", "Departed"
        LANDED = "LANDED", "Landed"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    flight_number = models.CharField(max_length=20, db_index=True)
    airline = models.CharField(max_length=120, db_index=True)
    airline_iata = models.CharField(max_length=8, blank=True, default="")
    flight_iata = models.CharField(max_length=20, blank=True, default="", db_index=True)
    origin = models.CharField(max_length=120)
    origin_iata = models.CharField(max_length=8, db_index=True)
    destination = models.CharField(max_length=120)
    destination_iata = models.CharField(max_length=8, db_index=True)
    departure_time = models.DateTimeField(db_index=True)
    arrival_time = models.DateTimeField()
    ticket_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        db_index=True,
    )
    total_seats = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    available_seats = models.PositiveIntegerField()
    flight_status = models.CharField(
        max_length=20,
        choices=FlightStatus.choices,
        default=FlightStatus.SCHEDULED,
        db_index=True,
    )
    departure_terminal = models.CharField(max_length=20, blank=True, default="")
    departure_gate = models.CharField(max_length=20, blank=True, default="")
    arrival_terminal = models.CharField(max_length=20, blank=True, default="")
    arrival_gate = models.CharField(max_length=20, blank=True, default="")
    departure_delay_minutes = models.PositiveIntegerField(null=True, blank=True)
    arrival_delay_minutes = models.PositiveIntegerField(null=True, blank=True)
    aircraft_icao = models.CharField(max_length=20, blank=True, default="")
    status_last_synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "flights_flight"
        ordering = ["departure_time"]
        verbose_name = "Flight"
        verbose_name_plural = "Flights"
        indexes = [
            models.Index(
                fields=["origin_iata", "destination_iata", "departure_time"],
                name="idx_flight_route_departure",
            ),
            models.Index(
                fields=["flight_status", "departure_time"],
                name="idx_flight_status_departure",
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["flight_number", "departure_time"],
                name="uniq_flight_number_departure",
            ),
            models.CheckConstraint(
                condition=Q(departure_time__lt=F("arrival_time")),
                name="chk_flight_departure_before_arrival",
            ),
            models.CheckConstraint(
                condition=Q(ticket_price__gt=0),
                name="chk_flight_positive_price",
            ),
            models.CheckConstraint(
                condition=Q(total_seats__gt=0),
                name="chk_flight_positive_total_seats",
            ),
            models.CheckConstraint(
                condition=Q(available_seats__gte=0) & Q(available_seats__lte=F("total_seats")),
                name="chk_flight_valid_available_seats",
            ),
            models.CheckConstraint(
                condition=~Q(origin_iata=F("destination_iata")),
                name="chk_flight_distinct_airports",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.departure_time and self.arrival_time and self.departure_time >= self.arrival_time:
            raise ValidationError({"arrival_time": "Arrival time must be after departure time."})
        if self.ticket_price is not None and self.ticket_price <= 0:
            raise ValidationError({"ticket_price": "Ticket price must be greater than zero."})
        if self.total_seats is not None and self.total_seats < 1:
            raise ValidationError({"total_seats": "Total seats must be at least 1."})
        if (
            self.available_seats is not None
            and self.total_seats is not None
            and (self.available_seats < 0 or self.available_seats > self.total_seats)
        ):
            raise ValidationError(
                {"available_seats": "Available seats must be between 0 and total seats."}
            )
        if (
            self.origin_iata
            and self.destination_iata
            and self.origin_iata.strip().upper() == self.destination_iata.strip().upper()
        ):
            raise ValidationError(
                {"destination_iata": "Destination airport must be different from origin airport."}
            )

    def save(self, *args, **kwargs) -> None:
        self.flight_number = self.flight_number.strip().upper()
        self.airline = self.airline.strip()
        self.airline_iata = self.airline_iata.strip().upper()
        self.flight_iata = (self.flight_iata or self.flight_number).strip().upper()
        self.origin = self.origin.strip()
        self.origin_iata = self.origin_iata.strip().upper()
        self.destination = self.destination.strip()
        self.destination_iata = self.destination_iata.strip().upper()
        super().save(*args, **kwargs)

    @property
    def duration_minutes(self) -> int:
        if not self.departure_time or not self.arrival_time:
            return 0
        delta = self.arrival_time - self.departure_time
        return max(0, int(delta.total_seconds() // 60))

    def __str__(self) -> str:
        return f"{self.flight_number} ({self.origin_iata} -> {self.destination_iata})"

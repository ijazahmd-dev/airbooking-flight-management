"""Serializers for public flight search and admin flight management."""

from decimal import Decimal
import re

from rest_framework import serializers

from .models import Flight

IATA_PATTERN = re.compile(r"^[A-Za-z0-9]{2,8}$")


class PublicFlightSerializer(serializers.ModelSerializer):
    """Public-facing flight details without internal audit timestamps."""

    duration_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Flight
        fields = (
            "id",
            "flight_number",
            "airline",
            "airline_iata",
            "flight_iata",
            "origin",
            "origin_iata",
            "destination",
            "destination_iata",
            "departure_time",
            "arrival_time",
            "duration_minutes",
            "ticket_price",
            "total_seats",
            "available_seats",
            "flight_status",
        )
        read_only_fields = fields


class AdminFlightSerializer(serializers.ModelSerializer):
    """Full flight representation for administrator management."""

    duration_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Flight
        fields = (
            "id",
            "flight_number",
            "airline",
            "airline_iata",
            "flight_iata",
            "origin",
            "origin_iata",
            "destination",
            "destination_iata",
            "departure_time",
            "arrival_time",
            "duration_minutes",
            "ticket_price",
            "total_seats",
            "available_seats",
            "flight_status",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class AdminFlightWriteSerializer(serializers.ModelSerializer):
    """Validation serializer for creating and updating flights."""

    available_seats = serializers.IntegerField(required=False, min_value=0)
    flight_status = serializers.ChoiceField(
        choices=Flight.FlightStatus.choices,
        required=False,
    )

    class Meta:
        model = Flight
        fields = (
            "flight_number",
            "airline",
            "airline_iata",
            "flight_iata",
            "origin",
            "origin_iata",
            "destination",
            "destination_iata",
            "departure_time",
            "arrival_time",
            "ticket_price",
            "total_seats",
            "available_seats",
            "flight_status",
        )

    def _validate_iata(self, value: str, field_label: str, *, allow_empty: bool = False) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            if allow_empty:
                return ""
            raise serializers.ValidationError(f"{field_label} is required.")
        if not IATA_PATTERN.match(cleaned):
            raise serializers.ValidationError(
                f"{field_label} must be 2 to 8 alphanumeric characters."
            )
        return cleaned

    def validate_flight_number(self, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise serializers.ValidationError("Flight number is required.")
        return cleaned

    def validate_airline(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Airline name is required.")
        return cleaned

    def validate_airline_iata(self, value: str) -> str:
        return self._validate_iata(value, "Airline IATA code", allow_empty=True)

    def validate_flight_iata(self, value: str) -> str:
        return self._validate_iata(value, "Flight IATA code", allow_empty=True)

    def validate_origin(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Origin airport is required.")
        return cleaned

    def validate_origin_iata(self, value: str) -> str:
        return self._validate_iata(value, "Origin IATA code")

    def validate_destination(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Destination airport is required.")
        return cleaned

    def validate_destination_iata(self, value: str) -> str:
        return self._validate_iata(value, "Destination IATA code")

    def validate_ticket_price(self, value):
        if value is None or value <= 0:
            raise serializers.ValidationError("Ticket price must be greater than zero.")
        return value

    def validate_total_seats(self, value: int) -> int:
        if value is None or value < 1:
            raise serializers.ValidationError("Total seats must be at least 1.")
        return value

    def validate(self, attrs: dict) -> dict:
        instance: Flight | None = getattr(self, "instance", None)

        departure_time = attrs.get(
            "departure_time",
            instance.departure_time if instance else None,
        )
        arrival_time = attrs.get(
            "arrival_time",
            instance.arrival_time if instance else None,
        )
        if departure_time and arrival_time and departure_time >= arrival_time:
            raise serializers.ValidationError(
                {"arrival_time": "Arrival datetime must be after departure datetime."}
            )

        origin_iata = attrs.get(
            "origin_iata",
            instance.origin_iata if instance else "",
        )
        destination_iata = attrs.get(
            "destination_iata",
            instance.destination_iata if instance else "",
        )
        if origin_iata and destination_iata and origin_iata == destination_iata:
            raise serializers.ValidationError(
                {"destination_iata": "Destination airport must differ from origin airport."}
            )

        total_seats = attrs.get(
            "total_seats",
            instance.total_seats if instance else None,
        )
        if "available_seats" in attrs:
            available_seats = attrs["available_seats"]
        elif instance is not None:
            available_seats = instance.available_seats
        else:
            available_seats = total_seats
            attrs["available_seats"] = available_seats

        if (
            total_seats is not None
            and available_seats is not None
            and (available_seats < 0 or available_seats > total_seats)
        ):
            raise serializers.ValidationError(
                {"available_seats": "Available seats must be between 0 and total seats."}
            )

        flight_number = attrs.get(
            "flight_number",
            instance.flight_number if instance else None,
        )
        if flight_number and departure_time:
            qs = Flight.objects.filter(
                flight_number=flight_number,
                departure_time=departure_time,
            )
            if instance is not None:
                qs = qs.exclude(pk=instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {
                        "flight_number": (
                            "A flight with this flight number and departure time already exists."
                        )
                    }
                )

        if instance is None and "flight_status" not in attrs:
            attrs["flight_status"] = Flight.FlightStatus.SCHEDULED

        if instance is None and not attrs.get("flight_iata") and flight_number:
            attrs["flight_iata"] = flight_number

        return attrs


class FlightStatusQuerySerializer(serializers.Serializer):
    """Query parameter validation for live flight status lookup."""

    refresh = serializers.BooleanField(required=False, default=False)


class FlightStatusResponseSerializer(serializers.Serializer):
    """Normalized flight status response combining schedule, telemetry, and data source."""

    flight_id = serializers.UUIDField()
    flight_number = serializers.CharField()
    flight_iata = serializers.CharField()
    airline = serializers.CharField()
    airline_iata = serializers.CharField()
    origin = serializers.CharField()
    origin_iata = serializers.CharField()
    destination = serializers.CharField()
    destination_iata = serializers.CharField()
    scheduled_departure = serializers.DateTimeField()
    estimated_departure = serializers.DateTimeField(allow_null=True)
    actual_departure = serializers.DateTimeField(allow_null=True)
    scheduled_arrival = serializers.DateTimeField()
    estimated_arrival = serializers.DateTimeField(allow_null=True)
    actual_arrival = serializers.DateTimeField(allow_null=True)
    departure_delay_minutes = serializers.IntegerField(allow_null=True)
    arrival_delay_minutes = serializers.IntegerField(allow_null=True)
    departure_terminal = serializers.CharField(allow_null=True)
    departure_gate = serializers.CharField(allow_null=True)
    arrival_terminal = serializers.CharField(allow_null=True)
    arrival_gate = serializers.CharField(allow_null=True)
    aircraft_icao = serializers.CharField(allow_null=True)
    normalized_status = serializers.ChoiceField(choices=Flight.FlightStatus.choices)
    status_mapped = serializers.BooleanField()
    provider_raw_status = serializers.CharField(allow_null=True)
    data_source = serializers.ChoiceField(choices=["LIVE", "CACHED", "DEMO"])
    is_stale = serializers.BooleanField()
    last_updated = serializers.DateTimeField()


class AdminAirLabsImportSerializer(serializers.Serializer):
    """Input validation for importing live schedules from AirLabs."""

    origin_iata = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    destination_iata = serializers.CharField(
        max_length=8, required=False, allow_blank=True, default=""
    )
    airline_iata = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    limit = serializers.IntegerField(required=False, min_value=1, max_value=30, default=15)
    default_price = serializers.DecimalField(
        required=False,
        allow_null=True,
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("1.00"),
        default=None,
    )
    default_seats = serializers.IntegerField(required=False, min_value=1, max_value=850, default=180)
    schedule_days_ahead = serializers.IntegerField(required=False, min_value=0, max_value=60, default=0)

    def validate(self, attrs: dict) -> dict:
        origin = attrs.get("origin_iata", "").strip().upper()
        dest = attrs.get("destination_iata", "").strip().upper()
        airline = attrs.get("airline_iata", "").strip().upper()

        for field_name, code in (
            ("origin_iata", origin),
            ("destination_iata", dest),
            ("airline_iata", airline),
        ):
            if code and not IATA_PATTERN.match(code):
                raise serializers.ValidationError({field_name: "Invalid IATA code format."})
            attrs[field_name] = code

        if not (origin or dest or airline):
            raise serializers.ValidationError(
                {"origin_iata": "Provide at least an origin IATA, destination IATA, or airline IATA."}
            )
        if origin and dest and origin == dest:
            raise serializers.ValidationError(
                {"destination_iata": "Destination IATA must differ from origin IATA."}
            )
        return attrs


class AdminAirLabsImportResponseSerializer(serializers.Serializer):
    """Summary returned after importing live AirLabs flight schedules."""

    detail = serializers.CharField()
    fetched = serializers.IntegerField()
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    skipped = serializers.IntegerField()


class FlightSuggestionQuerySerializer(serializers.Serializer):
    """Query parameters for airport or airline autocomplete suggestions."""

    type = serializers.ChoiceField(choices=["airport", "airline"], default="airport")
    q = serializers.CharField(required=False, allow_blank=True, max_length=100, default="")
    limit = serializers.IntegerField(required=False, min_value=1, max_value=20, default=8)


class FlightSuggestionItemSerializer(serializers.Serializer):
    """Normalized autocomplete suggestion item."""

    iata_code = serializers.CharField()
    name = serializers.CharField()
    city = serializers.CharField(required=False, default="")
    country_code = serializers.CharField(required=False, default="")


class FlightSuggestionResponseSerializer(serializers.Serializer):
    """Wrapper response for flight search suggestions."""

    results = FlightSuggestionItemSerializer(many=True)


class FlightSearchQuerySerializer(serializers.Serializer):
    """Validates search query parameters for meaningful API error responses."""

    origin = serializers.CharField(required=False, allow_blank=True, max_length=120)
    destination = serializers.CharField(required=False, allow_blank=True, max_length=120)
    departure_date = serializers.DateField(required=False)
    tz_offset = serializers.IntegerField(required=False, min_value=-840, max_value=840)
    return_date = serializers.DateField(required=False)
    min_price = serializers.DecimalField(
        required=False, max_digits=10, decimal_places=2, min_value=Decimal("0.00")
    )
    max_price = serializers.DecimalField(
        required=False, max_digits=10, decimal_places=2, min_value=Decimal("0.00")
    )
    min_seats = serializers.IntegerField(required=False, min_value=1)
    airline = serializers.CharField(required=False, allow_blank=True, max_length=120)
    status = serializers.ChoiceField(
        required=False,
        choices=Flight.FlightStatus.choices,
    )
    page = serializers.IntegerField(required=False, min_value=1)
    page_size = serializers.IntegerField(required=False, min_value=1, max_value=50)
    ordering = serializers.ChoiceField(
        required=False,
        choices=[
            "departure_time",
            "-departure_time",
            "arrival_time",
            "-arrival_time",
            "ticket_price",
            "-ticket_price",
            "available_seats",
            "-available_seats",
        ],
    )

    def validate(self, attrs: dict) -> dict:
        min_price = attrs.get("min_price")
        max_price = attrs.get("max_price")
        if min_price is not None and max_price is not None and min_price > max_price:
            raise serializers.ValidationError(
                {"min_price": "Minimum price cannot exceed maximum price."}
            )

        departure_date = attrs.get("departure_date")
        return_date = attrs.get("return_date")
        if departure_date and return_date and return_date < departure_date:
            raise serializers.ValidationError(
                {"return_date": "Return date cannot be earlier than departure date."}
            )

        return attrs


class FlightStatusQuerySerializer(serializers.Serializer):
    """Query parameter validation for live flight status lookup."""

    refresh = serializers.BooleanField(required=False, default=False)


class FlightStatusResponseSerializer(serializers.Serializer):
    """Normalized flight status response combining schedule, telemetry, and data source."""

    flight_id = serializers.UUIDField()
    flight_number = serializers.CharField()
    flight_iata = serializers.CharField()
    airline = serializers.CharField()
    airline_iata = serializers.CharField()
    origin = serializers.CharField()
    origin_iata = serializers.CharField()
    destination = serializers.CharField()
    destination_iata = serializers.CharField()
    scheduled_departure = serializers.DateTimeField()
    estimated_departure = serializers.DateTimeField(allow_null=True)
    actual_departure = serializers.DateTimeField(allow_null=True)
    scheduled_arrival = serializers.DateTimeField()
    estimated_arrival = serializers.DateTimeField(allow_null=True)
    actual_arrival = serializers.DateTimeField(allow_null=True)
    departure_delay_minutes = serializers.IntegerField(allow_null=True)
    arrival_delay_minutes = serializers.IntegerField(allow_null=True)
    departure_terminal = serializers.CharField(allow_null=True)
    departure_gate = serializers.CharField(allow_null=True)
    arrival_terminal = serializers.CharField(allow_null=True)
    arrival_gate = serializers.CharField(allow_null=True)
    aircraft_icao = serializers.CharField(allow_null=True)
    normalized_status = serializers.ChoiceField(choices=Flight.FlightStatus.choices)
    status_mapped = serializers.BooleanField()
    provider_raw_status = serializers.CharField(allow_null=True)
    data_source = serializers.ChoiceField(choices=["LIVE", "CACHED", "DEMO"])
    is_stale = serializers.BooleanField()
    last_updated = serializers.DateTimeField()


class AdminAirLabsImportSerializer(serializers.Serializer):
    """Input validation for importing live schedules from AirLabs."""

    origin_iata = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    destination_iata = serializers.CharField(
        max_length=8, required=False, allow_blank=True, default=""
    )
    airline_iata = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    limit = serializers.IntegerField(required=False, min_value=1, max_value=30, default=15)
    default_price = serializers.DecimalField(
        required=False,
        allow_null=True,
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("1.00"),
        default=None,
    )
    default_seats = serializers.IntegerField(required=False, min_value=1, max_value=850, default=180)
    schedule_days_ahead = serializers.IntegerField(required=False, min_value=0, max_value=60, default=0)

    def validate(self, attrs: dict) -> dict:
        origin = attrs.get("origin_iata", "").strip().upper()
        dest = attrs.get("destination_iata", "").strip().upper()
        airline = attrs.get("airline_iata", "").strip().upper()

        for field_name, code in (
            ("origin_iata", origin),
            ("destination_iata", dest),
            ("airline_iata", airline),
        ):
            if code and not IATA_PATTERN.match(code):
                raise serializers.ValidationError({field_name: "Invalid IATA code format."})
            attrs[field_name] = code

        if not (origin or dest or airline):
            raise serializers.ValidationError(
                {"origin_iata": "Provide at least an origin IATA, destination IATA, or airline IATA."}
            )
        if origin and dest and origin == dest:
            raise serializers.ValidationError(
                {"destination_iata": "Destination IATA must differ from origin IATA."}
            )
        return attrs


class AdminAirLabsImportResponseSerializer(serializers.Serializer):
    """Summary returned after importing live AirLabs flight schedules."""

    detail = serializers.CharField()
    fetched = serializers.IntegerField()
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    skipped = serializers.IntegerField()


class FlightSuggestionQuerySerializer(serializers.Serializer):
    """Query parameters for airport or airline autocomplete suggestions."""

    type = serializers.ChoiceField(choices=["airport", "airline"], default="airport")
    q = serializers.CharField(required=False, allow_blank=True, max_length=100, default="")
    limit = serializers.IntegerField(required=False, min_value=1, max_value=20, default=8)


class FlightSuggestionItemSerializer(serializers.Serializer):
    """Normalized autocomplete suggestion item."""

    iata_code = serializers.CharField()
    name = serializers.CharField()
    city = serializers.CharField(required=False, default="")
    country_code = serializers.CharField(required=False, default="")


class FlightSuggestionResponseSerializer(serializers.Serializer):
    """Wrapper response for flight search suggestions."""

    results = FlightSuggestionItemSerializer(many=True)

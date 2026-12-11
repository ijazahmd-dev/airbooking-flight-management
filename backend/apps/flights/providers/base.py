"""Base abstractions and normalized DTO for flight status providers."""

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass
from datetime import datetime
from typing import Literal

from apps.flights.models import Flight

DataSourceType = Literal["LIVE", "CACHED", "DEMO"]


class ProviderError(Exception):
    """Base error raised by external flight status providers."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "PROVIDER_ERROR",
        retryable: bool = True,
    ) -> None:
        self.message = message
        self.code = code
        self.retryable = retryable
        super().__init__(message)


class ProviderConfigurationError(ProviderError):
    """Raised when provider integration is disabled or missing credentials."""

    def __init__(self, message: str = "Flight status provider is not configured.") -> None:
        super().__init__(message, code="PROVIDER_NOT_CONFIGURED", retryable=False)


class ProviderAuthError(ProviderError):
    """Raised when provider rejects authentication credentials."""

    def __init__(self, message: str = "Provider authentication failed.") -> None:
        super().__init__(message, code="PROVIDER_AUTH_FAILED", retryable=False)


class ProviderRateLimitError(ProviderError):
    """Raised when provider rate limits or monthly quota are exceeded."""

    def __init__(self, message: str = "Provider rate limit or quota exceeded.") -> None:
        super().__init__(message, code="PROVIDER_RATE_LIMITED", retryable=True)


class ProviderNetworkError(ProviderError):
    """Raised on network timeouts or connection failures."""

    def __init__(self, message: str = "Network error communicating with flight provider.") -> None:
        super().__init__(message, code="PROVIDER_NETWORK_ERROR", retryable=True)


class ProviderResponseError(ProviderError):
    """Raised when provider returns HTTP 5xx, invalid JSON, or malformed payload."""

    def __init__(self, message: str = "Invalid response received from flight provider.") -> None:
        super().__init__(message, code="PROVIDER_BAD_RESPONSE", retryable=True)


class ProviderNotFoundError(ProviderError):
    """Raised when the requested flight is not found in the provider response."""

    def __init__(self, message: str = "Flight not found in external provider.") -> None:
        super().__init__(message, code="PROVIDER_FLIGHT_NOT_FOUND", retryable=False)


@dataclass(slots=True)
class NormalizedFlightStatus:
    """Provider-agnostic normalized flight status payload."""

    flight_id: str
    flight_number: str
    flight_iata: str
    airline: str
    airline_iata: str
    origin: str
    origin_iata: str
    destination: str
    destination_iata: str
    scheduled_departure: str
    estimated_departure: str | None
    actual_departure: str | None
    scheduled_arrival: str
    estimated_arrival: str | None
    actual_arrival: str | None
    departure_delay_minutes: int | None
    arrival_delay_minutes: int | None
    departure_terminal: str | None
    departure_gate: str | None
    arrival_terminal: str | None
    arrival_gate: str | None
    aircraft_icao: str | None
    normalized_status: str
    status_mapped: bool
    provider_raw_status: str | None
    data_source: DataSourceType
    is_stale: bool
    last_updated: str

    def to_dict(self) -> dict:
        return asdict(self)


def iso_or_none(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


class BaseFlightStatusProvider(ABC):
    """Interface implemented by external and fallback flight status providers."""

    @abstractmethod
    def fetch_flight_status(self, flight: Flight) -> NormalizedFlightStatus:
        """Fetch and normalize status data for a given Flight instance."""


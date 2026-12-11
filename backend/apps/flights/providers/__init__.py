"""Flight status provider adapters package."""

from .airlabs import AirLabsFlightStatusProvider
from .base import (
    BaseFlightStatusProvider,
    NormalizedFlightStatus,
    ProviderAuthError,
    ProviderConfigurationError,
    ProviderError,
    ProviderNetworkError,
    ProviderNotFoundError,
    ProviderRateLimitError,
    ProviderResponseError,
)
from .local import LocalDemoFlightStatusProvider
from .mapping import map_airlabs_status

__all__ = [
    "AirLabsFlightStatusProvider",
    "BaseFlightStatusProvider",
    "LocalDemoFlightStatusProvider",
    "NormalizedFlightStatus",
    "ProviderAuthError",
    "ProviderConfigurationError",
    "ProviderError",
    "ProviderNetworkError",
    "ProviderNotFoundError",
    "ProviderRateLimitError",
    "ProviderResponseError",
    "map_airlabs_status",
]


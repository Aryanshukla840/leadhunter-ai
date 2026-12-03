from __future__ import annotations

from ..config import settings
from .base import Provider, ProviderError
from .google_places import GooglePlacesProvider
from .overpass import OverpassProvider

_PROVIDERS: dict[str, Provider] = {
    "overpass": OverpassProvider(),
    "google_places": GooglePlacesProvider(),
}


def get_provider(name: str) -> Provider:
    provider = _PROVIDERS.get(name)
    if not provider:
        raise ProviderError(f"Unknown provider: {name}")
    return provider


def provider_catalog() -> list[dict]:
    return [
        {
            "name": p.name,
            "display_name": p.display_name,
            "configured": p.name != "google_places" or settings.google_places_configured,
            "supports_ratings": p.supports_ratings,
            "attribution": p.attribution,
            "limitations": p.limitations,
            "free": p.name == "overpass",
        }
        for p in _PROVIDERS.values()
    ]

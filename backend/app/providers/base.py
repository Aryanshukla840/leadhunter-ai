from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


class ProviderError(RuntimeError):
    pass


@dataclass
class LocationQuery:
    name: str
    country_code: str | None = None
    state: str | None = None
    city: str | None = None
    lat: float | None = None
    lng: float | None = None
    radius_km: float = 10.0


@dataclass
class SearchParams:
    category: str | None = None
    keyword: str | None = None
    category_key: str | None = None
    min_rating: float | None = None
    max_rating: float | None = None
    min_reviews: int | None = None
    max_reviews: int | None = None
    website_filter: str = "any"
    phone_required: bool = False
    business_status: str = "any"
    max_results: int = 250
    country_name: str | None = None


@dataclass
class BusinessRecord:
    provider: str
    provider_place_id: str
    name: str
    category: str | None = None
    category_key: str | None = None
    country_code: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    address: str | None = None
    phone: str | None = None
    phone_e164: str | None = None
    website: str | None = None
    website_source: str | None = None
    google_maps_url: str | None = None
    rating: float | None = None
    review_count: int | None = None
    opening_hours: str | None = None
    lat: float | None = None
    lng: float | None = None
    business_status: str | None = None
    source_attribution: str | None = None
    raw_tags: dict[str, Any] = field(default_factory=dict)

    @property
    def website_status(self) -> str:
        from ..url_safety import is_social_or_directory

        if not self.website:
            return "NO_WEBSITE_LISTED"
        if is_social_or_directory(self.website):
            return "POSSIBLE_WEBSITE"
        return "WEBSITE_FOUND"


class Provider(ABC):
    name: str = "base"
    display_name: str = "Provider"
    attribution: str = ""
    supports_ratings: bool = False
    limitations: list[str] = []

    @abstractmethod
    async def search(self, location: LocationQuery, params: SearchParams) -> list[BusinessRecord]:
        raise NotImplementedError

    def is_configured(self) -> bool:
        return True

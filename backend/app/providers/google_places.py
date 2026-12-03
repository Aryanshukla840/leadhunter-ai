from __future__ import annotations

import asyncio
import logging

import httpx

from ..config import settings
from ..data.categories import resolve_category
from ..security import normalize_phone
from .base import BusinessRecord, LocationQuery, Provider, ProviderError, SearchParams
from .overpass import _passes_filters

log = logging.getLogger("leadhunter.google_places")

_ATTRIBUTION = "Google Places API — data subject to Google Maps Platform terms"
_FIELD_MASK = ",".join(
    [
        "places.id",
        "places.displayName",
        "places.formattedAddress",
        "places.addressComponents",
        "places.internationalPhoneNumber",
        "places.nationalPhoneNumber",
        "places.websiteUri",
        "places.googleMapsUri",
        "places.rating",
        "places.userRatingCount",
        "places.regularOpeningHours.weekdayDescriptions",
        "places.location",
        "places.primaryTypeDisplayName",
        "places.types",
        "places.businessStatus",
        "nextPageToken",
    ]
)


def _component(components: list[dict], *types: str) -> str | None:
    for wanted in types:
        for comp in components or []:
            if wanted in (comp.get("types") or []):
                return comp.get("longText") or comp.get("shortText")
    return None


class GooglePlacesProvider(Provider):
    name = "google_places"
    display_name = "Google Places API (New)"
    attribution = _ATTRIBUTION
    supports_ratings = True
    limitations = [
        "Requires your own Google Maps Platform API key and billing account.",
        "The Places API is billed by Google; check current pricing and quotas.",
        "Results are limited to 20 per page, up to the configured page cap.",
        "Google Maps content has caching/display restrictions; see Google's terms.",
    ]

    def is_configured(self) -> bool:
        return settings.google_places_configured

    async def search(self, location: LocationQuery, params: SearchParams) -> list[BusinessRecord]:
        if not self.is_configured():
            raise ProviderError(
                "Google Places is not configured. Add GOOGLE_PLACES_API_KEY on the server "
                "and enable it in Settings. Google bills your account for usage."
            )
        cat = resolve_category(params.category, params.keyword)
        term = (params.keyword or (cat or {}).get("google") or (cat or {}).get("label") or "").strip()
        if not term:
            raise ProviderError("Select a category or enter a keyword")
        place = ", ".join(p for p in [location.city or location.name, location.state, location.country_code] if p)
        text_query = f"{term} in {place}"

        body: dict = {
            "textQuery": text_query,
            "maxResultCount": 20,
            "languageCode": "en",
        }
        if location.lat is not None and location.lng is not None:
            body["locationBias"] = {
                "circle": {
                    "center": {"latitude": location.lat, "longitude": location.lng},
                    "radius": max(500.0, min(location.radius_km, 50.0) * 1000),
                }
            }

        headers = {
            "X-Goog-Api-Key": settings.google_places_api_key,
            "X-Goog-FieldMask": _FIELD_MASK,
            "Content-Type": "application/json",
        }

        records: list[BusinessRecord] = []
        page_token: str | None = None
        pages = max(1, min(settings.google_places_max_pages, 5))
        for page in range(pages):
            payload = dict(body)
            if page_token:
                payload["pageToken"] = page_token
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    "https://places.googleapis.com/v1/places:searchText",
                    headers=headers,
                    json=payload,
                )
            if response.status_code == 429:
                raise ProviderError("Google Places quota or rate limit reached (HTTP 429).")
            if response.status_code in {401, 403}:
                raise ProviderError(
                    "Google Places rejected the API key or the Places API is not enabled (HTTP "
                    f"{response.status_code})."
                )
            if response.status_code != 200:
                raise ProviderError(f"Google Places error HTTP {response.status_code}: {response.text[:200]}")
            data = response.json()
            for place_obj in data.get("places") or []:
                record = self._parse(place_obj, location, params, cat)
                if record and _passes_filters(record, params):
                    records.append(record)
            page_token = data.get("nextPageToken")
            if not page_token:
                break
            await asyncio.sleep(0.4)
        return records[: params.max_results or settings.max_results_per_location]

    def _parse(
        self,
        place: dict,
        location: LocationQuery,
        params: SearchParams,
        cat: dict | None,
    ) -> BusinessRecord | None:
        name = (place.get("displayName") or {}).get("text")
        if not name:
            return None
        components = place.get("addressComponents") or []
        country_code = _component(components, "country")
        state = _component(components, "administrative_area_level_1")
        city = _component(components, "locality", "postal_town", "administrative_area_level_2")
        loc = place.get("location") or {}
        phone = place.get("internationalPhoneNumber") or place.get("nationalPhoneNumber")
        phone_e164 = normalize_phone(phone, country_code or location.country_code)
        hours = place.get("regularOpeningHours") or {}
        hours_text = "; ".join(hours.get("weekdayDescriptions") or []) or None
        primary = (place.get("primaryTypeDisplayName") or {}).get("text")
        business_status = str(place.get("businessStatus") or "").lower()
        status = "closed" if business_status in {"closed_permanently", "closed_temporarily"} else "operational"

        return BusinessRecord(
            provider="google_places",
            provider_place_id=f"google:{place.get('id')}",
            name=name,
            category=primary or (cat or {}).get("label") or params.category,
            category_key=(cat or {}).get("key"),
            country_code=(country_code or location.country_code or "").upper() or None,
            country=params.country_name,
            state=state or location.state,
            city=city or location.city or location.name,
            address=place.get("formattedAddress"),
            phone=phone,
            phone_e164=phone_e164,
            website=place.get("websiteUri"),
            website_source="google" if place.get("websiteUri") else None,
            google_maps_url=place.get("googleMapsUri"),
            rating=place.get("rating"),
            review_count=place.get("userRatingCount"),
            opening_hours=hours_text,
            lat=loc.get("latitude"),
            lng=loc.get("longitude"),
            business_status=status,
            source_attribution=_ATTRIBUTION,
            raw_tags={"types": place.get("types") or [], "googleId": place.get("id")},
        )

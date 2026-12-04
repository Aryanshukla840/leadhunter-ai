from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from urllib.parse import quote

import httpx

from ..config import settings
from ..data.categories import resolve_category
from ..security import normalize_phone
from ..url_safety import is_social_or_directory
from .base import BusinessRecord, LocationQuery, Provider, ProviderError, SearchParams

log = logging.getLogger("leadhunter.overpass")

_ATTRIBUTION = "© OpenStreetMap contributors — data licensed under ODbL 1.0"
_REQUEST_LOCK = asyncio.Lock()
_LAST_REQUEST = 0.0
_MIN_INTERVAL = 1.0  # seconds between requests to shared Overpass instances


def _escape_regex(value: str) -> str:
    return re.sub(r'([\\^$.|?*+()\[\]{}])', r"\\\1", value)


def _build_query(location: LocationQuery, params: SearchParams, limit: int) -> str:
    if location.lat is None or location.lng is None:
        raise ProviderError("Overpass requires coordinates for the selected location")
    radius_m = int(max(1.0, min(location.radius_km, 50.0)) * 1000)
    around = f"around:{radius_m},{location.lat:.6f},{location.lng:.6f}"
    cat = resolve_category(params.category, params.keyword)
    tag_filters: list[tuple[str, str]] = []
    if cat and cat.get("osm"):
        tag_filters = [(k, v) for k, v in cat["osm"]]
    name_regex = None
    if not tag_filters:
        term = (params.keyword or params.category or "").strip()
        if not term:
            raise ProviderError("Select a category or enter a keyword")
        name_regex = term

    clauses: list[str] = []
    for key, value in tag_filters:
        clauses.append(f'  nwr({around})["{key}"="{value}"];')
    if name_regex:
        clauses.append(f'  nwr({around})["name"~"{_escape_regex(name_regex)}",i];')

    # Keep the query bounded so shared endpoints stay responsive.
    body = "\n".join(clauses)
    return (
        f"[out:json][timeout:{settings.overpass_timeout}][maxsize:67108864];\n"
        f"(\n{body}\n);\n"
        f"out center tags {limit};\n"
    )


def _first_tag(tags: dict, *names: str) -> str | None:
    for name in names:
        value = tags.get(name)
        if value and str(value).strip():
            return str(value).strip()
    return None


def _build_address(tags: dict, fallback_city: str | None) -> str | None:
    full = _first_tag(tags, "addr:full")
    if full:
        return full
    parts: list[str] = []
    line1 = " ".join(
        p for p in [_first_tag(tags, "addr:housenumber"), _first_tag(tags, "addr:street")] if p
    )
    if line1:
        parts.append(line1)
    for key in ("addr:place", "addr:suburb", "addr:city", "addr:state", "addr:postcode"):
        value = _first_tag(tags, key)
        if value and value not in parts:
            parts.append(value)
    if not parts and fallback_city:
        parts.append(fallback_city)
    return ", ".join(parts) if parts else None


def _is_closed(tags: dict) -> bool:
    if any(k.startswith(("disused:", "abandoned:", "was:")) for k in tags):
        return True
    if str(tags.get("opening_hours", "")).strip().lower() in {"closed", "off"}:
        return True
    return False


def _parse_element(element: dict, location: LocationQuery, params: SearchParams) -> BusinessRecord | None:
    tags = element.get("tags") or {}
    name = _first_tag(tags, "name", "brand", "operator")
    if not name:
        return None
    if element.get("type") == "node":
        lat, lng = element.get("lat"), element.get("lon")
    else:
        center = element.get("center") or {}
        lat, lng = center.get("lat"), center.get("lon")
    if lat is None or lng is None:
        return None

    country_code = (
        _first_tag(tags, "addr:country") or location.country_code or params.country_name
    )
    if country_code and len(str(country_code)) > 2:
        country_code = None
    country_code = (country_code or "").upper() or None

    city = _first_tag(tags, "addr:city") or location.city or location.name
    state = _first_tag(tags, "addr:state") or location.state
    phone_raw = _first_tag(tags, "phone", "contact:phone", "mobile", "contact:mobile")
    phone_e164 = normalize_phone(phone_raw, country_code)
    website = _first_tag(tags, "website", "contact:website", "url")
    website_source = "osm" if website else None
    cat = resolve_category(params.category, params.keyword)

    maps_url = f"https://www.google.com/maps/search/?api=1&query={lat:.6f},{lng:.6f}"

    return BusinessRecord(
        provider="overpass",
        provider_place_id=f"osm:{element.get('type')}/{element.get('id')}",
        name=name,
        category=(cat or {}).get("label") or _first_tag(tags, "amenity", "shop", "craft", "office", "tourism"),
        category_key=(cat or {}).get("key"),
        country_code=country_code,
        country=params.country_name,
        state=state,
        city=city,
        address=_build_address(tags, city),
        phone=phone_raw,
        phone_e164=phone_e164,
        website=website,
        website_source=website_source,
        google_maps_url=maps_url,
        rating=None,
        review_count=None,
        opening_hours=_first_tag(tags, "opening_hours"),
        lat=float(lat),
        lng=float(lng),
        business_status="closed" if _is_closed(tags) else "operational",
        source_attribution=_ATTRIBUTION,
        raw_tags={k: v for k, v in tags.items() if k in {
            "name", "amenity", "shop", "craft", "office", "tourism", "phone",
            "contact:phone", "website", "contact:website", "opening_hours",
            "addr:street", "addr:housenumber", "addr:city", "addr:state",
            "addr:postcode", "addr:country", "brand", "operator", "leisure",
        }},
    )


def _passes_filters(record: BusinessRecord, params: SearchParams) -> bool:
    if params.min_rating is not None and (record.rating is None or record.rating < params.min_rating):
        return False
    if params.max_rating is not None and (record.rating is None or record.rating > params.max_rating):
        return False
    if params.min_reviews is not None and (record.review_count is None or record.review_count < params.min_reviews):
        return False
    if params.max_reviews is not None and (record.review_count is None or record.review_count > params.max_reviews):
        return False
    if params.phone_required and not record.phone_e164:
        return False
    if params.business_status == "operational" and record.business_status == "closed":
        return False
    if params.business_status == "closed" and record.business_status != "closed":
        return False
    status = record.website_status
    if params.website_filter == "no_website" and status != "NO_WEBSITE_LISTED":
        return False
    if params.website_filter == "has_website" and status not in {"WEBSITE_FOUND", "WEBSITE_INACCESSIBLE"}:
        return False
    if params.website_filter == "possible" and status != "POSSIBLE_WEBSITE":
        return False
    if params.website_filter == "unknown" and status != "UNKNOWN":
        return False
    if params.keyword and params.category:
        # Known category + keyword narrows by name.
        if params.keyword.lower() not in record.name.lower():
            return False
    return True


class OverpassProvider(Provider):
    name = "overpass"
    display_name = "OpenStreetMap (Overpass)"
    attribution = _ATTRIBUTION
    supports_ratings = False
    limitations = [
        "Free and keyless, but shared community infrastructure with rate limits.",
        "No Google ratings or review counts are available.",
        "Coverage and business tags vary by country and city.",
        "Each location is capped by MAX_RESULTS_PER_LOCATION.",
    ]

    async def search(self, location: LocationQuery, params: SearchParams) -> list[BusinessRecord]:
        limit = max(10, min(params.max_results or settings.max_results_per_location, 500))
        query = _build_query(location, params, limit)

        data = None
        last_error: str | None = None
        endpoints = settings.overpass_endpoint_list
        attempts = max(1, settings.overpass_max_attempts)
        for attempt in range(attempts):
            endpoint = endpoints[attempt % len(endpoints)]
            try:
                data = await self._post(endpoint, query)
                break
            except ProviderError as exc:
                last_error = str(exc)
                log.warning("Overpass endpoint %s failed (attempt %s): %s", endpoint, attempt + 1, exc)
                # A capacity 502 usually clears after a short retry; a timeout means
                # the endpoint is unhealthy, so move to the next one promptly.
                # Public Overpass instances are shared infrastructure. Use a
                # short exponential backoff so capacity responses get another
                # chance without hammering the next endpoint.
                delay = min(8.0, 1.5 * (2**attempt)) if "HTTP 5" in str(exc) else 0.75
                await asyncio.sleep(delay)
        if data is None:
            raise ProviderError(
                "OpenStreetMap Overpass is temporarily unavailable or rate limited. "
                f"Please retry in a minute. ({last_error or 'no endpoint responded'})"
            )

        elements = data.get("elements") or []
        seen: set[str] = set()
        results: list[BusinessRecord] = []
        for element in elements:
            record = _parse_element(element, location, params)
            if not record or record.provider_place_id in seen:
                continue
            seen.add(record.provider_place_id)
            if not _passes_filters(record, params):
                continue
            results.append(record)
            if len(results) >= limit:
                break
        return results

    async def _post(self, endpoint: str, query: str) -> dict:
        global _LAST_REQUEST
        async with _REQUEST_LOCK:
            wait = _MIN_INTERVAL - (time.monotonic() - _LAST_REQUEST)
            if wait > 0:
                await asyncio.sleep(wait)
            try:
                async with httpx.AsyncClient(
                    timeout=httpx.Timeout(
                        connect=8.0,
                        read=settings.overpass_read_timeout,
                        write=15.0,
                        pool=8.0,
                    ),
                    headers={"User-Agent": settings.user_agent, "Accept": "application/json"},
                ) as client:
                    response = await client.post(endpoint, data={"data": query})
            except httpx.TimeoutException as exc:
                raise ProviderError(
                    f"Overpass request timed out after {settings.overpass_read_timeout:.0f}s"
                ) from exc
            except httpx.HTTPError as exc:
                raise ProviderError(f"Overpass connection failed: {exc}") from exc
            finally:
                _LAST_REQUEST = time.monotonic()

        if response.status_code in {429, 502, 503, 504}:
            raise ProviderError(f"HTTP {response.status_code} from Overpass")
        if response.status_code != 200:
            snippet = response.text[:200].replace("\n", " ")
            raise ProviderError(f"HTTP {response.status_code}: {snippet}")
        try:
            return response.json()
        except json.JSONDecodeError as exc:
            raise ProviderError("Overpass returned a non-JSON response") from exc

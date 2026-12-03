from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import SessionLocal
from ..models import Business, Lead, Search, SearchLocation, SearchResult, WebsiteVerification
from ..providers import BusinessRecord, LocationQuery, SearchParams, get_provider
from ..providers.base import ProviderError
from ..schemas import SearchCreate
from . import geo
from .dedupe import dedupe_key, find_existing_business, merge_missing
from .scoring import apply_score, heuristic_score
from .website_verifier import apply_verification, verify_business

log = logging.getLogger("leadhunter.discovery")

_tasks: dict[str, asyncio.Task] = {}


def start_search(search_id: str) -> None:
    existing = _tasks.get(search_id)
    if existing and not existing.done():
        return
    task = asyncio.create_task(run_search(search_id), name=f"search:{search_id}")
    _tasks[search_id] = task

    def _cleanup(_: asyncio.Task, sid: str = search_id) -> None:
        _tasks.pop(sid, None)

    task.add_done_callback(_cleanup)


def recover_interrupted_searches() -> None:
    """Called at startup: a restarted process cannot resume in-memory jobs."""
    with SessionLocal() as db:
        rows = db.scalars(select(Search).where(Search.status.in_(["queued", "running"]))).all()
        for row in rows:
            row.status = "failed"
            row.error = "Search was interrupted by a server restart. Run it again."
            row.completed_at = datetime.now(timezone.utc)
        db.commit()


def _parse_create(search: Search) -> SearchCreate:
    try:
        data = json.loads(search.filters_json or "{}")
    except json.JSONDecodeError:
        data = {}
    data.setdefault("mode", search.mode)
    data.setdefault("provider", search.provider)
    data.setdefault("country_code", search.country_code)
    data.setdefault("city", search.city)
    data.setdefault("state", search.state)
    data.setdefault("category", search.category)
    data.setdefault("keyword", search.keyword)
    return SearchCreate(**data)


def _resolve_city_rows(payload: SearchCreate) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    if payload.mode == "city":
        if not payload.city:
            raise ProviderError("Choose a city for a city search.")
        found = geo.find_city(payload.city, payload.country_code, payload.state)
        if found and found.get("lat") is not None:
            rows.append(found)
        else:
            raise ProviderError(
                f'Could not find city "{payload.city}" in the offline city dataset. '
                "Try a larger nearby city or the custom location input."
            )
    elif payload.mode == "multi_city":
        if not payload.cities:
            raise ProviderError("Add at least one city for a multi-city search.")
        for pick in payload.cities:
            if pick.lat is not None and pick.lng is not None:
                rows.append(
                    {
                        "name": pick.name,
                        "state": pick.state,
                        "country_code": pick.country_code or payload.country_code,
                        "lat": pick.lat,
                        "lng": pick.lng,
                    }
                )
            else:
                found = geo.find_city(pick.name, pick.country_code or payload.country_code, None)
                if not found:
                    raise ProviderError(f'Could not resolve city "{pick.name}" for the multi-city search.')
                rows.append(found)
    elif payload.mode == "country":
        if not payload.country_code:
            raise ProviderError("Choose a country for a country-wide search.")
        rows = geo.top_cities(payload.country_code, limit=payload.limit_cities)
        if not rows:
            raise ProviderError("No cities are available in the offline dataset for this country.")
    else:
        raise ProviderError("Unknown search mode.")

    # De-duplicate by rounded coordinates.
    unique: dict[tuple[float, float], dict[str, Any]] = {}
    for row in rows:
        if row.get("lat") is None or row.get("lng") is None:
            continue
        key = (round(float(row["lat"]), 3), round(float(row["lng"]), 3))
        unique.setdefault(key, row)
    return list(unique.values())


def _search_params(payload: SearchCreate, country_name: str | None, max_results: int) -> SearchParams:
    return SearchParams(
        category=payload.category,
        keyword=payload.keyword,
        min_rating=payload.min_rating,
        max_rating=payload.max_rating,
        min_reviews=payload.min_reviews,
        max_reviews=payload.max_reviews,
        website_filter=payload.website_filter,
        phone_required=payload.phone_required,
        business_status=payload.business_status,
        max_results=max_results,
        country_name=country_name,
    )


def _upsert_record(
    db: Session,
    user_id: str,
    record: BusinessRecord,
    search: Search,
    seen: set[str],
) -> tuple[Business, Lead, bool]:
    existing = find_existing_business(db, record)
    is_new = existing is None
    if existing is None:
        business = Business(
            provider=record.provider,
            provider_place_id=record.provider_place_id,
            dedupe_key=dedupe_key(record),
            name=record.name,
            category=record.category,
            category_key=record.category_key,
            country_code=record.country_code,
            country=record.country,
            state=record.state,
            city=record.city,
            address=record.address,
            phone=record.phone,
            phone_e164=record.phone_e164,
            website=record.website,
            website_source=record.website_source,
            google_maps_url=record.google_maps_url,
            rating=record.rating,
            review_count=record.review_count,
            opening_hours=record.opening_hours,
            business_status=record.business_status,
            lat=record.lat,
            lng=record.lng,
            source_attribution=record.source_attribution,
            raw_tags=json.dumps(record.raw_tags) if record.raw_tags else None,
        )
        db.add(business)
        db.flush()
    else:
        business = existing
        merge_missing(business, record)

    lead = db.scalar(select(Lead).where(Lead.user_id == user_id, Lead.business_id == business.id))
    if lead is None:
        status = record.website_status
        note = (
            "No website is listed by the provider. This does not prove the business has no "
            "website elsewhere."
            if status == "NO_WEBSITE_LISTED"
            else "Website listing has not been verified yet."
            if status == "WEBSITE_FOUND"
            else "The listed URL is a social/directory page or possible website, not a confirmed official site."
            if status == "POSSIBLE_WEBSITE"
            else "Website status is unknown."
        )
        lead = Lead(
            user_id=user_id,
            business_id=business.id,
            website_status=status,
            website_confidence="medium",
            website_note=note,
        )
        db.add(lead)
        db.flush()
    elif lead.website_status == "UNKNOWN":
        lead.website_status = record.website_status

    if business.id not in seen:
        seen.add(business.id)
        exists = db.scalar(
            select(SearchResult).where(
                SearchResult.search_id == search.id, SearchResult.business_id == business.id
            )
        )
        if not exists:
            db.add(SearchResult(search_id=search.id, business_id=business.id))
    return business, lead, is_new


async def _verify_new_leads(user_id: str, lead_ids: list[str], second_stage: bool) -> None:
    sem = asyncio.Semaphore(4)

    async def one(lead_id: str) -> None:
        async with sem:
            with SessionLocal() as db:
                lead = db.get(Lead, lead_id)
                if not lead:
                    return
                business = lead.business
                if not business:
                    return
                try:
                    result = await verify_business(db, business, user_id, second_stage=second_stage)
                    apply_verification(db, lead, business, result)
                except Exception as exc:  # verification must never kill discovery
                    log.warning("Verification failed for lead %s: %s", lead_id, exc)
                    db.rollback()
                await asyncio.sleep(0.15)

    await asyncio.gather(*(one(lid) for lid in lead_ids[:40]))


async def run_search(search_id: str) -> None:
    with SessionLocal() as db:
        search = db.get(Search, search_id)
        if not search:
            return
        search.status = "running"
        search.started_at = datetime.now(timezone.utc)
        db.commit()
        payload = _parse_create(search)
        user_id = search.user_id
        max_results = min(
            payload.max_results_per_location or settings.max_results_per_location,
            settings.max_results_per_location,
        )
        country_name = geo.country_name(payload.country_code)

        try:
            provider = get_provider(search.provider)
            locations = _resolve_city_rows(payload)
            if not locations:
                raise ProviderError("No searchable locations were resolved.")

            search.total_locations = len(locations)
            db.query(SearchLocation).filter(SearchLocation.search_id == search.id).delete()
            location_rows: list[SearchLocation] = []
            for row in locations:
                loc = SearchLocation(
                    search_id=search.id,
                    name=row.get("name") or "Unknown",
                    country_code=(row.get("country_code") or payload.country_code or "").upper() or None,
                    state=row.get("state") or payload.state,
                    lat=row.get("lat"),
                    lng=row.get("lng"),
                    radius_km=payload.radius_km or settings.default_radius_km,
                )
                db.add(loc)
                location_rows.append(loc)
            db.commit()

            params = _search_params(payload, country_name, max_results)
            seen: set[str] = set()
            new_lead_ids: list[str] = []
            errors: list[str] = []

            for index, loc in enumerate(location_rows):
                loc.status = "running"
                loc.started_at = datetime.now(timezone.utc)
                db.commit()
                query = LocationQuery(
                    name=loc.name,
                    country_code=loc.country_code,
                    state=loc.state,
                    city=loc.name,
                    lat=loc.lat,
                    lng=loc.lng,
                    radius_km=loc.radius_km or settings.default_radius_km,
                )
                try:
                    records = await provider.search(query, params)
                except ProviderError as exc:
                    loc.status = "failed"
                    loc.error = str(exc)[:900]
                    loc.completed_at = datetime.now(timezone.utc)
                    errors.append(f"{loc.name}: {exc}")
                    log.warning("Location %s failed: %s", loc.name, exc)
                    db.commit()
                    continue
                except Exception as exc:
                    loc.status = "failed"
                    loc.error = f"Unexpected provider error: {exc}"[:900]
                    loc.completed_at = datetime.now(timezone.utc)
                    errors.append(f"{loc.name}: unexpected error")
                    log.exception("Unexpected provider failure for %s", loc.name)
                    db.commit()
                    continue

                loc_found = 0
                loc_new = 0
                for record in records:
                    try:
                        business, lead, is_new = _upsert_record(db, user_id, record, search, seen)
                        loc_found += 1
                        search.total_found += 1
                        if is_new:
                            loc_new += 1
                            search.new_found += 1
                            new_lead_ids.append(lead.id)
                            score = heuristic_score(lead, business)
                            apply_score(lead, score)
                        else:
                            search.duplicate_found += 1
                        if lead.website_status == "NO_WEBSITE_LISTED":
                            search.no_website_found += 1
                    except Exception as exc:
                        log.warning("Could not store record %s: %s", record.provider_place_id, exc)
                        db.rollback()
                loc.found_count = loc_found
                loc.new_count = loc_new
                loc.status = "completed"
                loc.completed_at = datetime.now(timezone.utc)
                search.completed_locations += 1
                search.progress = int((search.completed_locations / max(1, search.total_locations)) * 100)
                db.commit()
                await asyncio.sleep(0.6)

            if payload.verify_websites and new_lead_ids:
                search.status = "verifying"
                search.progress = 95
                db.commit()
                await _verify_new_leads(user_id, new_lead_ids, second_stage=False)

            search.status = "completed"
            search.progress = 100
            search.completed_at = datetime.now(timezone.utc)
            if errors:
                search.error = ("Some locations failed: " + " | ".join(errors))[:1800]
            db.commit()
        except Exception as exc:
            log.exception("Search %s failed", search_id)
            db.rollback()
            search = db.get(Search, search_id)
            if search:
                search.status = "failed"
                search.error = str(exc)[:1800]
                search.completed_at = datetime.now(timezone.utc)
                db.commit()

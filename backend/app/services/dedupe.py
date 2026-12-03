from __future__ import annotations

import hashlib
import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Business
from ..providers.base import BusinessRecord


def normalize_text(value: str | None) -> str:
    if not value:
        return ""
    text = unicodedata.normalize("NFKD", value)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def dedupe_key(record: BusinessRecord) -> str | None:
    name = normalize_text(record.name)
    if not name:
        return None
    if record.phone_e164:
        basis = f"{name}|{record.phone_e164}"
    elif record.address:
        basis = f"{name}|{normalize_text(record.address)}"
    else:
        return None
    return hashlib.sha1(basis.encode("utf-8")).hexdigest()


def find_existing_business(db: Session, record: BusinessRecord) -> Business | None:
    existing = db.scalar(
        select(Business).where(
            Business.provider == record.provider,
            Business.provider_place_id == record.provider_place_id,
        )
    )
    if existing:
        return existing
    key = dedupe_key(record)
    if key:
        return db.scalar(select(Business).where(Business.dedupe_key == key))
    return None


def merge_missing(existing: Business, record: BusinessRecord) -> None:
    """Fill only missing fields; never overwrite verified data with blanks."""
    mapping = {
        "category": record.category,
        "category_key": record.category_key,
        "country_code": record.country_code,
        "country": record.country,
        "state": record.state,
        "city": record.city,
        "address": record.address,
        "phone": record.phone,
        "phone_e164": record.phone_e164,
        "website": record.website,
        "website_source": record.website_source,
        "google_maps_url": record.google_maps_url,
        "opening_hours": record.opening_hours,
        "business_status": record.business_status,
        "source_attribution": record.source_attribution,
    }
    for field, value in mapping.items():
        if value and not getattr(existing, field):
            setattr(existing, field, value)
    if record.rating is not None:
        existing.rating = record.rating
    if record.review_count is not None:
        existing.review_count = record.review_count
    if record.lat is not None and existing.lat is None:
        existing.lat = record.lat
    if record.lng is not None and existing.lng is None:
        existing.lng = record.lng

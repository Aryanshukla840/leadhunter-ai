"""Normalization and deduplication for Agent-Reach discovered leads."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...models import AgentReachLead
from ..scoring import HIGH_VALUE, MEDIUM_VALUE


def compute_agent_lead_score(
    *,
    website_status: str = "UNKNOWN",
    phone_e164: str | None = None,
    email: str | None = None,
    category: str | None = None,
    has_evidence: bool = False,
    has_address: bool = False,
) -> int:
    """Compute a 0-100 opportunity score for an Agent-Reach prospect."""
    score = 0
    if website_status == "NO_WEBSITE_LISTED":
        score += 35
    elif website_status == "POSSIBLE_WEBSITE":
        score += 22
    elif website_status == "WEBSITE_INACCESSIBLE":
        score += 18
    elif website_status == "WEBSITE_FOUND":
        score += 5

    if phone_e164:
        score += 20
    if email:
        score += 15

    cat_key = normalize_text(category).replace(" ", "_")
    if cat_key in HIGH_VALUE:
        score += 15
    elif cat_key in MEDIUM_VALUE:
        score += 10
    elif cat_key:
        score += 5

    if has_evidence:
        score += 10
    if has_address:
        score += 5
    return min(100, max(0, score))


def normalize_text(value: str | None) -> str:
    if not value:
        return ""
    text = unicodedata.normalize("NFKD", value)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def compute_business_key(name: str | None, phone_e164: str | None, address: str | None) -> str | None:
    """Stable in-engine dedupe key: normalized name + phone or address.

    Name-only similarity is never used as a merge key (same policy as the main
    CRM dedupe service).
    """
    normalized = normalize_text(name)
    if not normalized:
        return None
    if phone_e164:
        basis = f"{normalized}|{phone_e164}"
    elif address:
        basis = f"{normalized}|{normalize_text(address)}"
    else:
        return None
    return hashlib.sha1(basis.encode("utf-8")).hexdigest()


def find_existing_agent_lead(db: Session, lead: AgentReachLead) -> AgentReachLead | None:
    """Look for a duplicate within this user's Agent-Reach lead storage."""
    if lead.business_key:
        return db.scalar(
            select(AgentReachLead).where(
                AgentReachLead.user_id == lead.user_id,
                AgentReachLead.business_key == lead.business_key,
            )
        )
    return None


def normalize_lead_fields(
    *,
    user_id: str,
    job_id: str,
    name: str,
    category: str | None = None,
    category_key: str | None = None,
    country_code: str | None = None,
    country: str | None = None,
    state: str | None = None,
    city: str | None = None,
    address: str | None = None,
    phone: str | None = None,
    phone_e164: str | None = None,
    email: str | None = None,
    official_website: str | None = None,
    public_business_profile: str | None = None,
    website_status: str = "UNKNOWN",
    website_confidence: str | None = None,
    website_note: str | None = None,
    discovery_source: str | None = None,
    source_url: str | None = None,
    source_evidence: str | None = None,
    confidence_score: float | None = None,
    discovery_date: Any = None,
) -> tuple[str, AgentReachLead]:
    """Build a (business_key, lead) pair from researched evidence.

    Never invents fields: anything not supplied stays unset/unknown.
    """
    normalized_name = (name or "").strip() or "Unknown business"
    key = compute_business_key(normalized_name, phone_e164, address) or f"unkeyed:{normalized_name}"
    lead_score = compute_agent_lead_score(
        website_status=website_status,
        phone_e164=phone_e164,
        email=email,
        category=category,
        has_evidence=bool(source_evidence),
        has_address=bool(address),
    )
    lead = AgentReachLead(
        user_id=user_id,
        job_id=job_id,
        business_key=key,
        business_name=normalized_name,
        category=category,
        category_key=category_key,
        country_code=country_code,
        country=country,
        state=state,
        city=city,
        address=address,
        phone=phone,
        phone_e164=phone_e164,
        email=email,
        official_website=official_website,
        public_business_profile=public_business_profile,
        website_status=website_status,
        website_confidence=website_confidence,
        website_note=website_note,
        discovery_source=discovery_source,
        source_url=source_url,
        source_evidence=source_evidence,
        confidence_score=confidence_score,
        lead_score=lead_score,
        discovery_date=discovery_date or datetime.now(timezone.utc),
        crm_transfer_status="pending",
    )
    return key, lead

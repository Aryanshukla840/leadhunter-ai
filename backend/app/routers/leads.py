from __future__ import annotations

import hashlib
import io
import math
from datetime import datetime, timezone

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import check_rate_limit, get_current_user, lead_or_404
from ..models import (
    Business,
    Followup,
    Lead,
    LeadNote,
    OutreachHistory,
    User,
    WebsiteVerification,
)
from ..schemas import (
    BulkLeadUpdate,
    FollowupCreate,
    FollowupOut,
    ImportResult,
    LeadListOut,
    LeadOut,
    LeadUpdate,
    NoteCreate,
    NoteOut,
    OutreachCreate,
    OutreachOut,
    VerificationOut,
    WebsiteVerifyRequest,
)
from ..security import normalize_phone
from ..services.dedupe import find_existing_business, merge_missing
from ..services.scoring import apply_score, heuristic_score
from ..services.website_verifier import apply_verification, verify_business
from ..providers.base import BusinessRecord

router = APIRouter(prefix="/leads", tags=["leads"])


def _query_for_user(user_id: str):
    return select(Lead).where(Lead.user_id == user_id)


def _cell(value, default=None):
    """Return a clean string from a pandas/CSV cell, treating blanks and NaN as missing."""
    if value is None:
        return default
    try:
        if pd.isna(value):
            return default
    except (TypeError, ValueError):
        pass
    text = str(value).strip()
    if not text or text.lower() in {"nan", "none", "null"}:
        return default
    return text


@router.get("", response_model=LeadListOut)
def list_leads(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=200),
    q: str | None = None,
    status: str | None = None,
    website_status: str | None = None,
    saved: bool | None = None,
    country_code: str | None = None,
    city: str | None = None,
    category_key: str | None = None,
    min_score: int | None = Query(default=None, ge=0, le=100),
    max_score: int | None = Query(default=None, ge=0, le=100),
    has_phone: bool | None = None,
    has_coords: bool | None = None,
    sort: str = Query(default="score_desc"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    base = _query_for_user(user.id).join(Business, Business.id == Lead.business_id)
    if status:
        base = base.where(Lead.status == status)
    if website_status:
        base = base.where(Lead.website_status == website_status)
    if saved is not None:
        base = base.where(Lead.saved == saved)
    if country_code:
        base = base.where(Business.country_code == country_code.upper())
    if city:
        base = base.where(Business.city.ilike(f"%{city.strip()}%"))
    if category_key:
        base = base.where(Business.category_key == category_key)
    if min_score is not None:
        base = base.where(Lead.lead_score >= min_score)
    if max_score is not None:
        base = base.where(Lead.lead_score <= max_score)
    if has_phone is True:
        base = base.where(Business.phone_e164.is_not(None))
    if has_phone is False:
        base = base.where(Business.phone_e164.is_(None))
    if has_coords is True:
        base = base.where(Business.lat.is_not(None), Business.lng.is_not(None))
    if has_coords is False:
        base = base.where(or_(Business.lat.is_(None), Business.lng.is_(None)))
    if q:
        term = f"%{q.strip()}%"
        base = base.where(
            or_(
                Business.name.ilike(term),
                Business.city.ilike(term),
                Business.address.ilike(term),
                Business.phone.ilike(term),
                Business.category.ilike(term),
            )
        )

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    sort_map = {
        "score_desc": Lead.lead_score.desc().nullslast(),
        "score_asc": Lead.lead_score.asc().nullslast(),
        "created_desc": Lead.created_at.desc(),
        "created_asc": Lead.created_at.asc(),
        "name_asc": Business.name.asc(),
        "rating_desc": Business.rating.desc().nullslast(),
    }
    order = sort_map.get(sort, sort_map["score_desc"])
    rows = db.scalars(
        base.order_by(order).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return LeadListOut(
        items=rows,
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total else 0,
    )


@router.get("/{lead_id}")
def get_lead(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = lead_or_404(db, lead_id, user.id)
    notes = db.scalars(
        select(LeadNote).where(LeadNote.lead_id == lead.id, LeadNote.user_id == user.id)
        .order_by(LeadNote.created_at.desc()).limit(100)
    ).all()
    outreach = db.scalars(
        select(OutreachHistory)
        .where(OutreachHistory.lead_id == lead.id, OutreachHistory.user_id == user.id)
        .order_by(OutreachHistory.contacted_at.desc())
        .limit(100)
    ).all()
    followups = db.scalars(
        select(Followup).where(Followup.lead_id == lead.id, Followup.user_id == user.id)
        .order_by(Followup.due_at.asc()).limit(50)
    ).all()
    verifications = db.scalars(
        select(WebsiteVerification)
        .where(WebsiteVerification.business_id == lead.business_id, WebsiteVerification.user_id == user.id)
        .order_by(WebsiteVerification.checked_at.desc())
        .limit(30)
    ).all()
    return {
        "lead": LeadOut.model_validate(lead),
        "notes": [NoteOut.model_validate(n) for n in notes],
        "outreach": [OutreachOut.model_validate(o) for o in outreach],
        "followups": [FollowupOut.model_validate(f) for f in followups],
        "verifications": [VerificationOut.model_validate(v) for v in verifications],
    }


@router.patch("/{lead_id}", response_model=LeadOut)
def update_lead(
    lead_id: str,
    payload: LeadUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = lead_or_404(db, lead_id, user.id)
    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"] is not None:
        lead.status = data["status"]
        if data["status"] == "converted":
            lead.converted_at = datetime.now(timezone.utc)
        if data["status"] == "contacted" and not lead.last_contacted_at:
            lead.last_contacted_at = datetime.now(timezone.utc)
    if "saved" in data and data["saved"] is not None:
        lead.saved = data["saved"]
    if "website_status" in data and data["website_status"] is not None:
        lead.website_status = data["website_status"]
        lead.website_confidence = "manual"
    if "website_note" in data:
        lead.website_note = data["website_note"]
    if any(key in data for key in ("status", "website_status", "website_note")) and data.get("saved") is None:
        lead.saved = True
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return lead


@router.delete("/{lead_id}")
def delete_lead(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = lead_or_404(db, lead_id, user.id)
    db.delete(lead)
    db.commit()
    return {"ok": True}


@router.post("/bulk", response_model=dict)
def bulk_update(
    payload: BulkLeadUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Lead).where(Lead.user_id == user.id, Lead.id.in_(payload.lead_ids))
    ).all()
    for lead in rows:
        if payload.status is not None:
            lead.status = payload.status
            if payload.status == "converted":
                lead.converted_at = datetime.now(timezone.utc)
            if payload.status == "contacted" and not lead.last_contacted_at:
                lead.last_contacted_at = datetime.now(timezone.utc)
            if payload.saved is None:
                lead.saved = True
        if payload.saved is not None:
            lead.saved = payload.saved
    db.commit()
    return {"updated": len(rows)}


# ── Notes ───────────────────────────────────────────────────────────────────
@router.get("/{lead_id}/notes", response_model=list[NoteOut])
def list_notes(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead_or_404(db, lead_id, user.id)
    return db.scalars(
        select(LeadNote).where(LeadNote.lead_id == lead_id, LeadNote.user_id == user.id)
        .order_by(LeadNote.created_at.desc())
    ).all()


@router.post("/{lead_id}/notes", response_model=NoteOut, status_code=201)
def add_note(
    lead_id: str,
    payload: NoteCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = lead_or_404(db, lead_id, user.id)
    note = LeadNote(user_id=user.id, lead_id=lead_id, body=payload.body.strip())
    db.add(note)
    lead.saved = True
    db.add(lead)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{lead_id}/notes/{note_id}")
def delete_note(
    lead_id: str, note_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    note = db.scalar(
        select(LeadNote).where(
            LeadNote.id == note_id, LeadNote.lead_id == lead_id, LeadNote.user_id == user.id
        )
    )
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    db.delete(note)
    db.commit()
    return {"ok": True}


# ── Outreach ────────────────────────────────────────────────────────────────
@router.get("/{lead_id}/outreach", response_model=list[OutreachOut])
def list_outreach(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead_or_404(db, lead_id, user.id)
    return db.scalars(
        select(OutreachHistory)
        .where(OutreachHistory.lead_id == lead_id, OutreachHistory.user_id == user.id)
        .order_by(OutreachHistory.contacted_at.desc())
    ).all()


@router.post("/{lead_id}/outreach", response_model=OutreachOut, status_code=201)
def record_outreach(
    lead_id: str,
    payload: OutreachCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = lead_or_404(db, lead_id, user.id)
    row = OutreachHistory(
        user_id=user.id,
        lead_id=lead.id,
        channel=payload.channel,
        template=payload.template,
        message=payload.message,
        status=payload.status,
        notes=payload.notes,
        contacted_at=payload.contacted_at or datetime.now(timezone.utc),
    )
    db.add(row)
    lead.last_contacted_at = row.contacted_at
    lead.saved = True
    if lead.status == "new":
        lead.status = "contacted"
    db.add(lead)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/{lead_id}/outreach/{outreach_id}")
def delete_outreach(
    lead_id: str, outreach_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    row = db.scalar(
        select(OutreachHistory).where(
            OutreachHistory.id == outreach_id,
            OutreachHistory.lead_id == lead_id,
            OutreachHistory.user_id == user.id,
        )
    )
    if not row:
        raise HTTPException(status_code=404, detail="Outreach record not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


# ── Follow-ups ──────────────────────────────────────────────────────────────
@router.get("/{lead_id}/followups", response_model=list[FollowupOut])
def list_lead_followups(
    lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    lead_or_404(db, lead_id, user.id)
    return db.scalars(
        select(Followup).where(Followup.lead_id == lead_id, Followup.user_id == user.id)
        .order_by(Followup.due_at.asc())
    ).all()


@router.post("/{lead_id}/followups", response_model=FollowupOut, status_code=201)
def create_followup(
    lead_id: str,
    payload: FollowupCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = lead_or_404(db, lead_id, user.id)
    row = Followup(user_id=user.id, lead_id=lead.id, due_at=payload.due_at, note=payload.note)
    db.add(row)
    lead.saved = True
    if lead.status in {"new", "contacted"}:
        lead.status = "follow_up"
    db.add(lead)
    db.commit()
    db.refresh(row)
    return row


# ── Website verification ────────────────────────────────────────────────────
@router.post("/{lead_id}/verify")
async def verify_lead(
    lead_id: str,
    second_stage: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = lead_or_404(db, lead_id, user.id)
    result = await verify_business(db, lead.business, user.id, second_stage=second_stage)
    apply_verification(db, lead, lead.business, result)
    return {
        "lead": LeadOut.model_validate(lead),
        "verification": {
            "result": result.result,
            "status_code": result.status_code,
            "notes": result.notes,
            "confidence": result.confidence,
            "url": result.url,
        },
    }


@router.post("/verify-batch")
async def verify_batch(
    payload: WebsiteVerifyRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "verify", 10, 60)
    if not payload.lead_ids:
        raise HTTPException(status_code=400, detail="Provide at least one lead id.")
    results: list[dict] = []
    for lead_id in payload.lead_ids[:100]:
        lead = lead_or_404(db, lead_id, user.id)
        result = await verify_business(db, lead.business, user.id, second_stage=payload.second_stage)
        apply_verification(db, lead, lead.business, result)
        results.append(
            {
                "lead_id": lead.id,
                "result": result.result,
                "confidence": result.confidence,
                "notes": result.notes,
            }
        )
    return {"results": results}


@router.get("/{lead_id}/verifications", response_model=list[VerificationOut])
def list_verifications(
    lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    lead = lead_or_404(db, lead_id, user.id)
    return db.scalars(
        select(WebsiteVerification)
        .where(WebsiteVerification.business_id == lead.business_id, WebsiteVerification.user_id == user.id)
        .order_by(WebsiteVerification.checked_at.desc())
    ).all()


# ── CSV import ──────────────────────────────────────────────────────────────
@router.post("/import", response_model=ImportResult)
async def import_csv(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith((".csv", ".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Upload a CSV or Excel file.")
    raw = await file.read()
    if len(raw) > 8_000_000:
        raise HTTPException(status_code=400, detail="File is too large (max 8 MB).")
    try:
        if file.filename.lower().endswith(".csv"):
            df = pd.read_csv(io.BytesIO(raw), dtype=str)
        else:
            df = pd.read_excel(io.BytesIO(raw), dtype=str)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read the file: {exc}") from exc
    if df.empty:
        raise HTTPException(status_code=400, detail="The file contains no rows.")
    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]
    if "name" not in df.columns and "business" not in df.columns:
        raise HTTPException(status_code=400, detail="A 'name' or 'business' column is required.")

    imported = 0
    skipped = 0
    errors: list[str] = []
    for index, row in df.iterrows():
        try:
            name = _cell(row.get("name")) or _cell(row.get("business")) or ""
            if not name:
                skipped += 1
                continue
            city = _cell(row.get("city"))
            country_code = (_cell(row.get("country_code")) or "").upper()[:2] or None
            phone_raw = _cell(row.get("phone"))
            if phone_raw and len(phone_raw) > 1 and phone_raw[0] == "'" and phone_raw[1] in "+-=@":
                phone_raw = phone_raw[1:]  # undo spreadsheet-protection escaping on round-trip
            website = _cell(row.get("website"))
            rating_text = _cell(row.get("rating"))
            reviews_text = _cell(row.get("reviews"))
            lat_text = _cell(row.get("lat"))
            lng_text = _cell(row.get("lng"))
            record = BusinessRecord(
                provider="import",
                provider_place_id="import:" + hashlib.sha1(
                    f"{name}|{city or ''}|{phone_raw or ''}".encode()
                ).hexdigest(),
                name=name[:300],
                category=(_cell(row.get("category")) or "Imported")[:120],
                category_key=(_cell(row.get("category_key")) or "imported")[:80],
                country_code=country_code,
                country=_cell(row.get("country")),
                state=_cell(row.get("state")),
                city=city,
                address=_cell(row.get("address")),
                phone=phone_raw,
                phone_e164=normalize_phone(phone_raw, country_code),
                website=website,
                website_source="import" if website else None,
                google_maps_url=_cell(row.get("google_maps_url")),
                rating=float(rating_text) if rating_text and rating_text.replace(".", "", 1).replace("-", "", 1).isdigit() else None,
                review_count=int(reviews_text) if reviews_text and reviews_text.isdigit() else None,
                lat=float(lat_text) if lat_text and lat_text.replace(".", "", 1).replace("-", "", 1).isdigit() else None,
                lng=float(lng_text) if lng_text and lng_text.replace(".", "", 1).replace("-", "", 1).isdigit() else None,
                source_attribution="User-imported record",
            )
            existing = find_existing_business(db, record)
            if existing:
                merge_missing(existing, record)
                business = existing
            else:
                business = Business(
                    provider=record.provider,
                    provider_place_id=record.provider_place_id,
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
                    business_status=record.business_status,
                    rating=record.rating,
                    review_count=record.review_count,
                    lat=record.lat,
                    lng=record.lng,
                    source_attribution=record.source_attribution,
                )
                db.add(business)
                db.flush()
            lead = db.scalar(
                select(Lead).where(Lead.user_id == user.id, Lead.business_id == business.id)
            )
            if lead:
                skipped += 1
                continue
            lead = Lead(
                user_id=user.id,
                business_id=business.id,
                saved=True,
                website_status=record.website_status,
                website_note="Imported record; website listing has not been verified.",
            )
            db.add(lead)
            db.flush()
            apply_score(lead, heuristic_score(lead, business))
            imported += 1
        except Exception as exc:
            db.rollback()
            errors.append(f"Row {index + 2}: {exc}")
    db.commit()
    return ImportResult(imported=imported, skipped=skipped, errors=errors[:30])

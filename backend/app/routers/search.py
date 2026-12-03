from __future__ import annotations

import json
import math
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import check_rate_limit, get_current_user
from ..models import Lead, SavedSearch, Search, SearchResult, User
from ..schemas import (
    LeadListOut,
    SavedSearchCreate,
    SavedSearchOut,
    SearchCreate,
    SearchOut,
)
from ..services.discovery import start_search

router = APIRouter(tags=["search"])


@router.post("/searches", response_model=SearchOut, status_code=201)
async def create_search(
    payload: SearchCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "search-create", 20, 3600)
    if payload.mode == "country" and not payload.country_code:
        raise HTTPException(status_code=400, detail="Choose a country for a country-wide search.")
    if payload.mode == "city" and not payload.city:
        raise HTTPException(status_code=400, detail="Choose a city.")
    if payload.mode == "multi_city" and not payload.cities:
        raise HTTPException(status_code=400, detail="Add at least one city.")
    if not payload.category and not payload.keyword:
        raise HTTPException(status_code=400, detail="Choose a category or enter a keyword.")

    if payload.provider == "google_places":
        if not settings.google_places_configured:
            raise HTTPException(
                status_code=400,
                detail="Google Places is not configured on the server. Add GOOGLE_PLACES_API_KEY.",
            )
        if not payload.google_places_acknowledged:
            raise HTTPException(
                status_code=400,
                detail="You must acknowledge that Google Places usage may incur charges on your Google account.",
            )
    if payload.min_rating is not None and payload.provider == "overpass":
        raise HTTPException(
            status_code=400,
            detail="OpenStreetMap does not provide ratings. Use Google Places for rating filters.",
        )
    if payload.min_reviews is not None and payload.provider == "overpass":
        raise HTTPException(
            status_code=400,
            detail="OpenStreetMap does not provide review counts. Use Google Places for review filters.",
        )

    from ..services.geo import country_name

    search = Search(
        user_id=user.id,
        mode=payload.mode,
        provider=payload.provider,
        country_code=payload.country_code,
        country=country_name(payload.country_code) or payload.country,
        state=payload.state,
        city=payload.city,
        cities_json=json.dumps([c.model_dump() for c in payload.cities]) if payload.cities else None,
        category=payload.category,
        keyword=payload.keyword,
        filters_json=payload.model_dump_json(),
        verify_websites=payload.verify_websites,
        status="queued",
    )
    db.add(search)
    db.commit()
    db.refresh(search)
    start_search(search.id)
    return search


@router.get("/searches", response_model=list[SearchOut])
def list_searches(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Search)
        .where(Search.user_id == user.id)
        .order_by(Search.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return rows


@router.get("/searches/{search_id}", response_model=SearchOut)
def get_search(search_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    search = db.scalar(select(Search).where(Search.id == search_id, Search.user_id == user.id))
    if not search:
        raise HTTPException(status_code=404, detail="Search not found")
    return search


@router.delete("/searches/{search_id}")
def delete_search(search_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    search = db.scalar(select(Search).where(Search.id == search_id, Search.user_id == user.id))
    if not search:
        raise HTTPException(status_code=404, detail="Search not found")
    db.delete(search)
    db.commit()
    return {"ok": True}


@router.get("/searches/{search_id}/results", response_model=LeadListOut)
def search_results(
    search_id: str,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=100),
    website_status: str | None = None,
    saved: bool | None = None,
    min_score: int | None = Query(default=None, ge=0, le=100),
    q: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    search = db.scalar(select(Search).where(Search.id == search_id, Search.user_id == user.id))
    if not search:
        raise HTTPException(status_code=404, detail="Search not found")
    base = (
        select(Lead)
        .join(SearchResult, SearchResult.business_id == Lead.business_id)
        .where(SearchResult.search_id == search_id, Lead.user_id == user.id)
    )
    if website_status:
        base = base.where(Lead.website_status == website_status)
    if saved is not None:
        base = base.where(Lead.saved == saved)
    if min_score is not None:
        base = base.where(Lead.lead_score >= min_score)
    if q:
        from ..models import Business

        term = f"%{q.strip()}%"
        base = base.join(Business, Business.id == Lead.business_id).where(
            or_(Business.name.ilike(term), Business.city.ilike(term), Business.address.ilike(term))
        )
    count_query = select(func.count()).select_from(base.subquery())
    total = db.scalar(count_query) or 0
    rows = db.scalars(
        base.order_by(Lead.lead_score.desc().nullslast(), Lead.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return LeadListOut(
        items=rows,
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total else 0,
    )


@router.get("/saved-searches", response_model=list[SavedSearchOut])
def list_saved_searches(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(SavedSearch).where(SavedSearch.user_id == user.id).order_by(SavedSearch.created_at.desc())
    ).all()


@router.post("/saved-searches", response_model=SavedSearchOut, status_code=201)
def create_saved_search(
    payload: SavedSearchCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SavedSearch(user_id=user.id, name=payload.name.strip(), params_json=json.dumps(payload.params))
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/saved-searches/{saved_id}")
def delete_saved_search(saved_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(SavedSearch).where(SavedSearch.id == saved_id, SavedSearch.user_id == user.id))
    if not row:
        raise HTTPException(status_code=404, detail="Saved search not found")
    db.delete(row)
    db.commit()
    return {"ok": True}

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Business, Lead, User
from ..services.export import to_csv, to_excel

router = APIRouter(prefix="/export", tags=["export"])


def _filtered_query(
    user_id: str,
    ids: list[str] | None,
    status: str | None,
    website_status: str | None,
    saved: bool | None,
    country_code: str | None,
    city: str | None,
    min_score: int | None,
):
    query = select(Lead).where(Lead.user_id == user_id)
    if ids:
        query = query.where(Lead.id.in_(ids))
    if status:
        query = query.where(Lead.status == status)
    if website_status:
        query = query.where(Lead.website_status == website_status)
    if saved is not None:
        query = query.where(Lead.saved == saved)
    if country_code or city or min_score is not None:
        query = query.join(Business, Business.id == Lead.business_id)
    if country_code:
        query = query.where(Business.country_code == country_code.upper())
    if city:
        query = query.where(Business.city.ilike(f"%{city.strip()}%"))
    if min_score is not None:
        query = query.where(Lead.lead_score >= min_score)
    return query.order_by(Lead.lead_score.desc().nullslast()).limit(10000)


@router.get("/leads")
def export_leads(
    format: str = Query(default="csv", pattern="^(csv|xlsx)$"),
    ids: str | None = None,
    status: str | None = None,
    website_status: str | None = None,
    saved: bool | None = None,
    country_code: str | None = None,
    city: str | None = None,
    min_score: int | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    id_list = [x for x in (ids or "").split(",") if x.strip()] or None
    rows = db.scalars(
        _filtered_query(user.id, id_list, status, website_status, saved, country_code, city, min_score)
    ).all()
    if not rows:
        raise HTTPException(status_code=404, detail="No leads match this export.")
    filename = f"leadhunter-leads-{user.id[:6]}"
    if format == "xlsx":
        return Response(
            content=to_excel(list(rows)),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename}.xlsx"'},
        )
    return Response(
        content=to_csv(list(rows)),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}.csv"'},
    )

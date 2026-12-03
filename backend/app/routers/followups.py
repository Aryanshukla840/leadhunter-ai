from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Followup, Lead, OutreachHistory, User
from ..schemas import FollowupOut, FollowupUpdate, LeadOut, OutreachOut

router = APIRouter(tags=["outreach"])


@router.get("/followups", response_model=list[FollowupOut])
def list_followups(
    status: str = Query(default="pending"),
    scope: str = Query(default="all"),  # all | overdue | today | week
    limit: int = Query(default=100, ge=1, le=300),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    query = select(Followup).where(Followup.user_id == user.id)
    if status != "all":
        query = query.where(Followup.status == status)
    if scope == "overdue":
        query = query.where(Followup.due_at < now)
    elif scope == "today":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        query = query.where(Followup.due_at >= start, Followup.due_at < start.replace(hour=23, minute=59, second=59))
    elif scope == "week":
        end_of_today = now.replace(hour=23, minute=59, second=59, microsecond=0)
        query = query.where(Followup.due_at <= end_of_today + timedelta(days=7))
    rows = db.scalars(query.order_by(Followup.due_at.asc()).limit(limit)).all()
    # Attach lead without leaking another user's row.
    lead_ids = {r.lead_id for r in rows}
    leads = {
        l.id: l
        for l in db.scalars(select(Lead).where(Lead.user_id == user.id, Lead.id.in_(lead_ids))).all()
    }
    out: list[FollowupOut] = []
    for row in rows:
        item = FollowupOut.model_validate(row)
        if row.lead_id in leads:
            item.lead = LeadOut.model_validate(leads[row.lead_id])
        out.append(item)
    return out


@router.patch("/followups/{followup_id}", response_model=FollowupOut)
def update_followup(
    followup_id: str,
    payload: FollowupUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(
        select(Followup).where(Followup.id == followup_id, Followup.user_id == user.id)
    )
    if not row:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    if payload.due_at is not None:
        row.due_at = payload.due_at
    if payload.status is not None:
        row.status = payload.status
        row.completed_at = datetime.now(timezone.utc) if payload.status == "done" else None
    if payload.note is not None:
        row.note = payload.note
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/followups/{followup_id}")
def delete_followup(followup_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(Followup).where(Followup.id == followup_id, Followup.user_id == user.id))
    if not row:
        raise HTTPException(status_code=404, detail="Follow-up not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


class OutreachUpdate(BaseModel):
    status: str | None = None
    notes: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=8000)


@router.get("/outreach", response_model=list[OutreachOut])
def recent_outreach(
    limit: int = Query(default=50, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(OutreachHistory)
        .where(OutreachHistory.user_id == user.id)
        .order_by(OutreachHistory.contacted_at.desc())
        .limit(limit)
    ).all()


@router.patch("/outreach/{outreach_id}", response_model=OutreachOut)
def update_outreach(
    outreach_id: str,
    payload: OutreachUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(
        select(OutreachHistory).where(
            OutreachHistory.id == outreach_id, OutreachHistory.user_id == user.id
        )
    )
    if not row:
        raise HTTPException(status_code=404, detail="Outreach record not found")
    if payload.status is not None:
        row.status = payload.status
    if payload.notes is not None:
        row.notes = payload.notes
    if payload.message is not None:
        row.message = payload.message
    db.add(row)
    db.commit()
    db.refresh(row)
    return row

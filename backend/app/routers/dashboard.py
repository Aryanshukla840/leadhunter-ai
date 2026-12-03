from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Business, Followup, Lead, OutreachHistory, User
from ..schemas import LeadOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _summary(db: Session, user_id: str) -> dict:
    now = datetime.now(timezone.utc)

    def count(*conditions) -> int:
        return db.scalar(select(func.count(Lead.id)).where(Lead.user_id == user_id, *conditions)) or 0

    total = count()
    by_status = {
        status: db.scalar(
            select(func.count(Lead.id)).where(Lead.user_id == user_id, Lead.status == status)
        ) or 0
        for status in ["new", "contacted", "interested", "not_interested", "converted", "follow_up"]
    }
    followups_due = db.scalar(
        select(func.count(Followup.id)).where(
            Followup.user_id == user_id, Followup.status == "pending", Followup.due_at <= now
        )
    ) or 0
    outreach_total = db.scalar(
        select(func.count(OutreachHistory.id)).where(OutreachHistory.user_id == user_id)
    ) or 0
    return {
        "total_businesses": total,
        "no_website": count(Lead.website_status == "NO_WEBSITE_LISTED"),
        "website_found": count(Lead.website_status == "WEBSITE_FOUND"),
        "possible_website": count(Lead.website_status == "POSSIBLE_WEBSITE"),
        "website_inaccessible": count(Lead.website_status == "WEBSITE_INACCESSIBLE"),
        "unknown": count(Lead.website_status == "UNKNOWN"),
        "hot_leads": count(Lead.lead_category == "HOT LEAD"),
        "high_potential": count(Lead.lead_category == "HIGH POTENTIAL"),
        "medium_potential": count(Lead.lead_category == "MEDIUM POTENTIAL"),
        "low_potential": count(Lead.lead_category == "LOW POTENTIAL"),
        "saved": count(Lead.saved.is_(True)),
        "contacted": by_status["contacted"],
        "interested": by_status["interested"],
        "not_interested": by_status["not_interested"],
        "converted": by_status["converted"],
        "follow_up": by_status["follow_up"],
        "new": by_status["new"],
        "followups_due": followups_due,
        "outreach_total": outreach_total,
        "conversion_rate": round((by_status["converted"] / total) * 100, 1) if total else 0.0,
    }


@router.get("/summary")
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _summary(db, user.id)


def _group(db: Session, user_id: str, column, limit: int = 12) -> list[dict]:
    rows = db.execute(
        select(column, func.count(Lead.id))
        .join(Business, Business.id == Lead.business_id)
        .where(Lead.user_id == user_id, column.is_not(None), column != "")
        .group_by(column)
        .order_by(func.count(Lead.id).desc())
        .limit(limit)
    ).all()
    return [{"label": label, "value": value} for label, value in rows]


@router.get("/charts")
def charts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)

    website_rows = db.execute(
        select(Lead.website_status, func.count(Lead.id))
        .where(Lead.user_id == user.id)
        .group_by(Lead.website_status)
    ).all()
    score_rows = db.scalars(select(Lead.lead_score).where(Lead.user_id == user.id)).all()
    score_buckets = Counter()
    for score in score_rows:
        if score is None:
            score_buckets["Unscored"] += 1
        elif score >= 80:
            score_buckets["80-100"] += 1
        elif score >= 60:
            score_buckets["60-79"] += 1
        elif score >= 40:
            score_buckets["40-59"] += 1
        elif score >= 20:
            score_buckets["20-39"] += 1
        else:
            score_buckets["0-19"] += 1

    status_rows = db.execute(
        select(Lead.status, func.count(Lead.id)).where(Lead.user_id == user.id).group_by(Lead.status)
    ).all()

    # Daily discovery, last 14 days, filled in Python.
    since = (now - timedelta(days=13)).replace(hour=0, minute=0, second=0, microsecond=0)
    daily_rows = db.execute(
        select(func.date(Lead.created_at), func.count(Lead.id))
        .where(Lead.user_id == user.id, Lead.created_at >= since)
        .group_by(func.date(Lead.created_at))
    ).all()
    daily_map = {str(day): int(count) for day, count in daily_rows}
    daily = []
    for i in range(14):
        day = (since + timedelta(days=i)).date().isoformat()
        daily.append({"label": day, "value": daily_map.get(day, 0)})

    # Weekly outreach, last 8 weeks.
    week_since = now - timedelta(weeks=8)
    outreach_rows = db.scalars(
        select(OutreachHistory.contacted_at).where(
            OutreachHistory.user_id == user.id, OutreachHistory.contacted_at >= week_since
        )
    ).all()
    weeks = Counter()
    for contacted in outreach_rows:
        if contacted:
            iso = contacted.isocalendar()
            weeks[f"{iso.year}-W{iso.week:02d}"] += 1
    weekly = [{"label": k, "value": v} for k, v in sorted(weeks.items())]

    return {
        "by_country": _group(db, user.id, Business.country, 12),
        "by_city": _group(db, user.id, Business.city, 12),
        "by_category": _group(db, user.id, Business.category, 12),
        "website_status": [{"label": label, "value": value} for label, value in website_rows],
        "score_distribution": [{"label": k, "value": v} for k, v in score_buckets.items()],
        "lead_status": [{"label": label, "value": value} for label, value in status_rows],
        "daily_discovery": daily,
        "weekly_outreach": weekly,
    }


@router.get("/recent")
def recent(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Lead)
        .where(Lead.user_id == user.id)
        .order_by(Lead.created_at.desc())
        .limit(8)
    ).all()
    return [LeadOut.model_validate(r) for r in rows]

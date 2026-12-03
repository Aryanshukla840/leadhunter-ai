from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import check_rate_limit, get_current_user, lead_or_404
from ..models import AiGeneration, AiUsageLog, Lead, User
from ..schemas import (
    AIResultOut,
    AssistantRequest,
    AssistantResponse,
    LeadOut,
    OutreachAIRequest,
)
from ..services import ai_service
from ..services.ai_service import AIQuotaError
from ..services.scoring import apply_score

router = APIRouter(prefix="/ai", tags=["ai"])


def _wrap(module: str, result: dict, lead: Lead | None = None) -> dict:
    payload = {
        "module": module,
        "cached": result.get("cached", False),
        "model": result.get("model"),
        "data": result.get("data"),
        "fallback": result.get("fallback", False),
        "warning": result.get("warning"),
    }
    if lead is not None:
        payload["lead"] = LeadOut.model_validate(lead)
    return payload


@router.post("/score/{lead_id}")
async def score(
    lead_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "ai", 20, 60)
    lead = lead_or_404(db, lead_id, user.id)
    try:
        result = await ai_service.score_lead(db, user, lead)
    except AIQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    apply_score(lead, result["data"])
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return _wrap("score", result, lead)


@router.post("/outreach/{lead_id}")
async def outreach(
    lead_id: str,
    payload: OutreachAIRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "ai", 20, 60)
    lead = lead_or_404(db, lead_id, user.id)
    try:
        result = await ai_service.generate_outreach(
            db, user, lead, payload.channel, payload.tone, payload.language, payload.kind
        )
    except AIQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    return _wrap("outreach", result)


@router.post("/opportunity/{lead_id}")
async def opportunity(
    lead_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "ai", 20, 60)
    lead = lead_or_404(db, lead_id, user.id)
    try:
        result = await ai_service.analyze_opportunity(db, user, lead)
    except AIQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    return _wrap("opportunity", result)


@router.post("/demo/{lead_id}")
async def demo(
    lead_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "ai", 20, 60)
    lead = lead_or_404(db, lead_id, user.id)
    try:
        result = await ai_service.generate_demo(db, user, lead)
    except AIQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    return _wrap("demo", result)


@router.post("/assistant", response_model=AssistantResponse)
async def assistant(
    payload: AssistantRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "ai", 20, 60)
    try:
        result = await ai_service.assistant(
            db, user, [m.model_dump() for m in payload.messages], payload.language
        )
    except AIQuotaError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    return AssistantResponse(
        answer=result["answer"],
        data=result.get("data"),
        used_ai=result.get("used_ai", False),
        warning=result.get("warning"),
    )


@router.get("/usage")
def usage(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    totals = db.execute(
        select(
            func.count(AiUsageLog.id),
            func.coalesce(func.sum(AiUsageLog.prompt_tokens), 0),
            func.coalesce(func.sum(AiUsageLog.completion_tokens), 0),
            func.coalesce(func.sum(AiUsageLog.total_tokens), 0),
        ).where(AiUsageLog.user_id == user.id, AiUsageLog.created_at >= since)
    ).one()
    by_module = db.execute(
        select(AiUsageLog.module, func.count(AiUsageLog.id), func.coalesce(func.sum(AiUsageLog.total_tokens), 0))
        .where(AiUsageLog.user_id == user.id, AiUsageLog.created_at >= since)
        .group_by(AiUsageLog.module)
    ).all()
    last_hour = db.scalar(
        select(func.count(AiUsageLog.id)).where(
            AiUsageLog.user_id == user.id,
            AiUsageLog.created_at >= datetime.now(timezone.utc) - timedelta(hours=1),
        )
    ) or 0
    return {
        "requests_30d": totals[0],
        "prompt_tokens_30d": int(totals[1] or 0),
        "completion_tokens_30d": int(totals[2] or 0),
        "total_tokens_30d": int(totals[3] or 0),
        "requests_last_hour": last_hour,
        "by_module": [
            {"module": module, "requests": count, "tokens": int(tokens or 0)}
            for module, count, tokens in by_module
        ],
    }


@router.get("/generations")
def generations(
    lead_id: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(AiGeneration).where(AiGeneration.user_id == user.id)
    if lead_id:
        query = query.where(AiGeneration.lead_id == lead_id)
    rows = db.scalars(query.order_by(AiGeneration.created_at.desc()).limit(limit)).all()
    import json

    return [
        {
            "id": row.id,
            "module": row.module,
            "model": row.model,
            "cached": False,
            "data": json.loads(row.output_json),
            "fallback": False,
            "warning": None,
            "created_at": row.created_at,
        }
        for row in rows
    ]

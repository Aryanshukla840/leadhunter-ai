"""Agent-Reach workspace API.

A separate, fully independent research workspace powered by Agent-Reach. Its
jobs, leads, sources, and research history are stored in dedicated tables and
never auto-mixed with the main Overture/Foursquare discovery/CRM records.
"""

from __future__ import annotations

import io
import json
from datetime import datetime, timezone
from typing import Any

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import check_rate_limit, get_current_user
from ..models import AgentReachJob, AgentReachJobLog, AgentReachLead, AgentReachResearchHistory, AgentReachSource, Business, Lead, User
from ..security import csv_safe, normalize_phone, whatsapp_url
from ..services import ai_service
from ..services.agent_reach.discovery import cancel_job, start_job, verify_agent_lead_website
from ..services.agent_reach.schemas import (
    AgentReachAssistantResponse,
    AgentReachBulkTransferRequest,
    AgentReachBulkTransferResponse,
    AgentReachDashboardSummary,
    AgentReachJobDetailOut,
    AgentReachJobLogOut,
    AgentReachLeadOut,
    AgentReachResearchHistoryOut,
    AgentReachSearchCreate,
    AgentReachSearchOut,
    AgentReachSourceOut,
    AgentReachTransferResponse,
    AgentReachVerifyResponse,
)
from ..services.agent_reach.storage import job_counts, log_job, utcnow

router = APIRouter(prefix="/agent-reach", tags=["agent-reach"])


def _job_or_404(db: Session, job_id: str, user_id: str) -> AgentReachJob:
    job = db.scalar(select(AgentReachJob).where(AgentReachJob.id == job_id, AgentReachJob.user_id == user_id))
    if not job:
        raise HTTPException(status_code=404, detail="Agent-Reach job not found")
    return job


def _lead_or_404(db: Session, lead_id: str, user_id: str) -> AgentReachLead:
    lead = db.scalar(select(AgentReachLead).where(AgentReachLead.id == lead_id, AgentReachLead.user_id == user_id))
    if not lead:
        raise HTTPException(status_code=404, detail="Agent-Reach lead not found")
    return lead


@router.get("/dashboard", response_model=AgentReachDashboardSummary)
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return AgentReachDashboardSummary(**job_counts(db, user.id))


@router.post("/jobs", response_model=AgentReachSearchOut, status_code=201)
async def create_job(
    payload: AgentReachSearchCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "agent-reach-create", 15, 3600)
    if not payload.category and not payload.keyword and not payload.business_name:
        raise HTTPException(status_code=400, detail="Provide a category, keyword, or business name.")
    job = AgentReachJob(
        user_id=user.id,
        engine="agent_reach",
        status="queued",
        country_code=payload.country_code,
        country=payload.country,
        state=payload.state,
        city=payload.city,
        category=payload.category or payload.business_name,
        keyword=payload.keyword,
        scope=payload.scope,
        num_queries=payload.num_queries,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    start_job(job.id)
    return _job_out(job)


@router.get("/jobs", response_model=list[AgentReachSearchOut])
def list_jobs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(AgentReachJob)
        .where(AgentReachJob.user_id == user.id)
        .order_by(AgentReachJob.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return [_job_out(r) for r in rows]


@router.get("/jobs/{job_id}", response_model=AgentReachJobDetailOut)
def get_job(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id, user.id)
    leads = db.scalars(select(AgentReachLead).where(AgentReachLead.job_id == job.id).order_by(AgentReachLead.created_at.desc()).limit(200)).all()
    sources = db.scalars(select(AgentReachSource).where(AgentReachSource.job_id == job.id).order_by(AgentReachSource.fetched_at.desc()).limit(200)).all()
    history = db.scalars(select(AgentReachResearchHistory).where(AgentReachResearchHistory.job_id == job.id).order_by(AgentReachResearchHistory.created_at.desc()).limit(200)).all()
    logs = db.scalars(select(AgentReachJobLog).where(AgentReachJobLog.job_id == job.id).order_by(AgentReachJobLog.created_at.desc()).limit(200)).all()
    out = _job_out(job).model_dump()
    out["leads"] = [AgentReachLeadOut.model_validate(l).model_dump() for l in leads]
    out["sources"] = [AgentReachSourceOut.model_validate(s).model_dump() for s in sources]
    out["research_history"] = [AgentReachResearchHistoryOut.model_validate(h).model_dump() for h in history]
    out["job_logs"] = [
        AgentReachJobLogOut(
            id=l.id, job_id=l.job_id, level=l.level, message=l.message,
            metadata=json.loads(l.metadata_json) if l.metadata_json else None, created_at=l.created_at
        ).model_dump()
        for l in logs
    ]
    return out


@router.post("/jobs/{job_id}/cancel", response_model=AgentReachSearchOut)
def cancel_agent_job(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id, user.id)
    if job.status in {"completed", "failed", "cancelled"}:
        return _job_out(job)
    cancel_job(job.id)
    job.status = "cancelled"
    job.completed_at = utcnow()
    log_job(db, job.id, "Agent-Reach job cancelled by user", level="warning")
    db.add(job)
    db.commit()
    db.refresh(job)
    return _job_out(job)


@router.post("/jobs/{job_id}/retry", response_model=AgentReachSearchOut)
async def retry_agent_job(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, job_id, user.id)
    if job.status in {"queued", "running"}:
        return _job_out(job)
    job.status = "queued"
    job.progress = 0
    job.error = None
    job.completed_at = None
    log_job(db, job.id, "Agent-Reach job restarted by user")
    db.add(job)
    db.commit()
    db.refresh(job)
    start_job(job.id)
    return _job_out(job)


def _leads_query(
    *,
    user_id: str,
    q: str | None = None,
    status: str | None = None,
    transfer_status: str | None = None,
    job_id: str | None = None,
    sort: str = "newest",
):
    stmt = select(AgentReachLead).where(AgentReachLead.user_id == user_id)
    if status:
        stmt = stmt.where(AgentReachLead.website_status == status)
    if transfer_status:
        stmt = stmt.where(AgentReachLead.crm_transfer_status == transfer_status)
    if job_id:
        stmt = stmt.where(AgentReachLead.job_id == job_id)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                AgentReachLead.business_name.ilike(like),
                AgentReachLead.city.ilike(like),
                AgentReachLead.category.ilike(like),
                AgentReachLead.official_website.ilike(like),
            )
        )
    if sort == "score_desc":
        stmt = stmt.order_by(AgentReachLead.lead_score.desc().nullslast(), AgentReachLead.created_at.desc())
    elif sort == "confidence_desc":
        stmt = stmt.order_by(AgentReachLead.confidence_score.desc().nullslast(), AgentReachLead.created_at.desc())
    elif sort == "name_asc":
        stmt = stmt.order_by(AgentReachLead.business_name.asc())
    else:
        stmt = stmt.order_by(AgentReachLead.created_at.desc())
    return stmt


@router.get("/leads", response_model=list[AgentReachLeadOut])
def list_leads(
    response: Response,
    q: str | None = None,
    status: str | None = None,
    transfer_status: str | None = None,
    job_id: str | None = None,
    sort: str = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    base = _leads_query(user_id=user.id, q=q, status=status, transfer_status=transfer_status, job_id=job_id, sort=sort)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    response.headers["X-Total-Count"] = str(total)
    rows = db.scalars(base.offset((page - 1) * page_size).limit(page_size)).all()
    return [AgentReachLeadOut.model_validate(r) for r in rows]


@router.get("/leads/export")
def export_agent_leads(
    q: str | None = None,
    status: str | None = None,
    transfer_status: str | None = None,
    job_id: str | None = None,
    sort: str = Query(default="newest"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = _leads_query(user_id=user.id, q=q, status=status, transfer_status=transfer_status, job_id=job_id, sort=sort).limit(5000)
    rows = db.scalars(stmt).all()
    records = [
        {
            "Business": csv_safe(r.business_name),
            "Category": csv_safe(r.category),
            "Country": csv_safe(r.country),
            "State": csv_safe(r.state),
            "City": csv_safe(r.city),
            "Phone": csv_safe(r.phone),
            "Phone (E.164)": csv_safe(r.phone_e164),
            "WhatsApp link": csv_safe(whatsapp_url(r.phone_e164) or ""),
            "Email": csv_safe(r.email),
            "Official website": csv_safe(r.official_website),
            "Website status": csv_safe(r.website_status),
            "Website confidence": csv_safe(r.website_confidence),
            "Lead score": r.lead_score,
            "Confidence": r.confidence_score,
            "CRM status": csv_safe(r.crm_transfer_status),
            "Source URL": csv_safe(r.source_url),
            "Source evidence": csv_safe((r.source_evidence or "")[:500]),
            "Discovered at": r.discovery_date.isoformat() if r.discovery_date else "",
        }
        for r in rows
    ]
    df = pd.DataFrame(records)
    csv_bytes = df.to_csv(index=False).encode("utf-8-sig")
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="agent-reach-leads.csv"'},
    )


def _transfer_one_lead(db: Session, user: User, lead: AgentReachLead) -> AgentReachTransferResponse:
    if lead.crm_transfer_status == "transferred" and lead.crm_lead_id:
        return AgentReachTransferResponse(
            ok=True,
            transferred=True,
            lead_id=lead.id,
            crm_lead_id=lead.crm_lead_id,
            crm_business_id=lead.crm_business_id,
            duplicate=True,
            warning="Lead already transferred.",
        )

    dup = None
    if lead.phone_e164:
        dup = db.scalar(select(Lead).join(Business, Business.id == Lead.business_id).where(Lead.user_id == user.id, Business.phone_e164 == lead.phone_e164))
    if not dup and lead.official_website:
        dup = db.scalar(select(Lead).join(Business, Business.id == Lead.business_id).where(Lead.user_id == user.id, Business.website == lead.official_website))
    if dup:
        lead.crm_transfer_status = "duplicate"
        lead.transfer_error = "Duplicate detected in main CRM; not transferred."
        lead.transfer_recorded_at = datetime.now(timezone.utc)
        db.commit()
        return AgentReachTransferResponse(
            ok=True,
            transferred=False,
            lead_id=lead.id,
            duplicate=True,
            warning=lead.transfer_error,
            crm_lead_id=dup.id,
            crm_business_id=dup.business_id,
        )

    biz = Business(
        provider="agent_reach",
        provider_place_id=f"agent_reach:{lead.id}",
        dedupe_key=lead.business_key,
        name=lead.business_name,
        category=lead.category,
        category_key=lead.category_key,
        country_code=lead.country_code,
        country=lead.country,
        state=lead.state,
        city=lead.city,
        address=lead.address,
        phone=lead.phone,
        phone_e164=lead.phone_e164,
        website=lead.official_website,
        website_source="agent_reach",
        source_attribution="Agent-Reach research",
        raw_tags=json.dumps({"agent_reach_lead_id": lead.id, "source_url": lead.source_url}),
    )
    db.add(biz)
    db.flush()
    crm_lead = Lead(
        user_id=user.id,
        business_id=biz.id,
        status="new",
        saved=True,
        website_status=lead.website_status or "UNKNOWN",
        website_confidence=lead.website_confidence,
        website_note=lead.website_note,
        lead_score=lead.lead_score,
    )
    db.add(crm_lead)
    db.flush()
    lead.crm_transfer_status = "transferred"
    lead.crm_lead_id = crm_lead.id
    lead.crm_business_id = biz.id
    lead.transfer_recorded_at = datetime.now(timezone.utc)
    lead.transfer_error = None
    db.commit()
    return AgentReachTransferResponse(
        ok=True,
        transferred=True,
        lead_id=lead.id,
        crm_lead_id=crm_lead.id,
        crm_business_id=biz.id,
    )


@router.post("/leads/bulk-transfer", response_model=AgentReachBulkTransferResponse)
def bulk_transfer_leads(
    payload: AgentReachBulkTransferRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results: list[AgentReachTransferResponse] = []
    transferred_count = 0
    duplicate_count = 0
    skipped_count = 0
    for lead_id in payload.lead_ids:
        lead = db.scalar(select(AgentReachLead).where(AgentReachLead.id == lead_id, AgentReachLead.user_id == user.id))
        if not lead:
            skipped_count += 1
            results.append(AgentReachTransferResponse(ok=False, transferred=False, lead_id=lead_id, error="Lead not found"))
            continue
        res = _transfer_one_lead(db, user, lead)
        results.append(res)
        if res.duplicate and not res.transferred:
            duplicate_count += 1
        elif res.transferred and not res.duplicate:
            transferred_count += 1
        elif res.duplicate and res.transferred:
            duplicate_count += 1
        else:
            skipped_count += 1
    return AgentReachBulkTransferResponse(
        ok=True,
        transferred_count=transferred_count,
        duplicate_count=duplicate_count,
        skipped_count=skipped_count,
        results=results,
    )


@router.post("/leads/{lead_id}/verify", response_model=AgentReachVerifyResponse)
async def verify_lead(
    lead_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "agent-reach-verify", 30, 60)
    lead = _lead_or_404(db, lead_id, user.id)
    updated = await verify_agent_lead_website(db, lead)
    return AgentReachVerifyResponse(ok=True, lead=AgentReachLeadOut.model_validate(updated))


@router.post("/leads/{lead_id}/transfer", response_model=AgentReachTransferResponse)
def transfer_lead(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = _lead_or_404(db, lead_id, user.id)
    return _transfer_one_lead(db, user, lead)


@router.post("/assistant", response_model=AgentReachAssistantResponse)
async def assistant(
    payload: dict[str, Any],
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, user, "agent-reach-ai", 20, 60)
    raw_messages = payload.get("messages") or []
    messages = [
        {"role": str(m.get("role")), "content": str(m.get("content") or "")}
        for m in raw_messages
        if isinstance(m, dict) and m.get("role") in {"user", "assistant"} and str(m.get("content") or "").strip()
    ]
    question = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    q = question.lower()
    summary = job_counts(db, user.id)
    tools_executed: list[str] = ["workspace_summary"]
    data: dict[str, Any] = {"summary": summary}

    if "no website" in q or "without website" in q or "no-website" in q:
        tools_executed.append("list_no_website_leads")
        rows = db.scalars(
            select(AgentReachLead)
            .where(AgentReachLead.user_id == user.id, AgentReachLead.website_status == "NO_WEBSITE_LISTED")
            .order_by(AgentReachLead.lead_score.desc().nullslast(), AgentReachLead.created_at.desc())
            .limit(15)
        ).all()
        data["leads"] = [AgentReachLeadOut.model_validate(r).model_dump() for r in rows]
        fallback_answer = f"Found {len(rows)} Agent-Reach leads with no website listed."
    elif "job" in q or "active" in q or "status" in q:
        tools_executed.append("list_recent_jobs")
        jobs = db.scalars(
            select(AgentReachJob).where(AgentReachJob.user_id == user.id).order_by(AgentReachJob.created_at.desc()).limit(10)
        ).all()
        rows = db.scalars(
            select(AgentReachLead).where(AgentReachLead.user_id == user.id).order_by(AgentReachLead.created_at.desc()).limit(10)
        ).all()
        data["jobs"] = [_job_out(j).model_dump() for j in jobs]
        data["leads"] = [AgentReachLeadOut.model_validate(r).model_dump() for r in rows]
        fallback_answer = (
            f"You have {summary['active_jobs']} active job(s), {summary['research_completed']} completed, "
            f"and {summary['failed_jobs']} failed across {len(jobs)} recent Agent-Reach jobs."
        )
    elif "best" in q or "top" in q or "score" in q or "prospect" in q:
        tools_executed.append("list_top_prospects")
        rows = db.scalars(
            select(AgentReachLead)
            .where(AgentReachLead.user_id == user.id)
            .order_by(AgentReachLead.lead_score.desc().nullslast(), AgentReachLead.confidence_score.desc().nullslast())
            .limit(20)
        ).all()
        data["leads"] = [AgentReachLeadOut.model_validate(r).model_dump() for r in rows]
        fallback_answer = f"Top {len(rows)} Agent-Reach prospects ranked by lead score and confidence."
    else:
        tools_executed.append("list_recent_leads")
        rows = db.scalars(
            select(AgentReachLead).where(AgentReachLead.user_id == user.id).order_by(AgentReachLead.created_at.desc()).limit(10)
        ).all()
        data["leads"] = [AgentReachLeadOut.model_validate(r).model_dump() for r in rows]
        fallback_answer = (
            f"Agent-Reach workspace has {summary['total_discovered']} discovered leads "
            f"({summary['no_website_listed']} with no website listed), {summary['active_jobs']} active jobs, "
            f"and {summary['transfers_to_crm']} transferred to CRM."
        )

    compact_context = {
        "summary": summary,
        "tools_executed": tools_executed,
        "jobs": data.get("jobs", []),
        "leads": [
            {
                "id": l["id"],
                "business_name": l["business_name"],
                "category": l["category"],
                "city": l["city"],
                "country": l["country"],
                "website_status": l["website_status"],
                "lead_score": l["lead_score"],
                "confidence_score": l["confidence_score"],
                "phone": l["phone"],
                "email": l["email"],
                "official_website": l["official_website"],
                "crm_transfer_status": l["crm_transfer_status"],
            }
            for l in (data.get("leads") or [])[:12]
        ],
    }
    ai_res = await ai_service.agent_reach_assistant(db, user, messages or [{"role": "user", "content": question}], compact_context, fallback_answer)
    return AgentReachAssistantResponse(
        answer=ai_res["answer"],
        used_ai=bool(ai_res.get("used_ai")),
        warning=ai_res.get("warning"),
        tool_calls_executed=tools_executed,
        data=data,
    )


def _job_out(job: AgentReachJob) -> AgentReachSearchOut:
    return AgentReachSearchOut(
        id=job.id,
        status=job.status,
        country_code=job.country_code,
        country=job.country,
        state=job.state,
        city=job.city,
        category=job.category,
        keyword=job.keyword,
        num_queries=job.num_queries,
        scope=job.scope,
        progress=job.progress,
        queries_executed=job.queries_executed,
        queries_failed=job.queries_failed,
        leads_found=job.leads_found,
        leads_new=job.leads_new,
        error=job.error,
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
    )
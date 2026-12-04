"""Persistence helpers for Agent-Reach jobs, leads, sources, and logs."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...database import SessionLocal
from ...models import AgentReachJob, AgentReachJobLog, AgentReachLead, AgentReachResearchHistory, AgentReachSource


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def log_job(db: Session, job_id: str, message: str, level: str = "info", metadata: dict[str, Any] | None = None) -> None:
    db.add(
        AgentReachJobLog(
            job_id=job_id,
            level=level,
            message=message[:4000],
            metadata_json=json.dumps(metadata, ensure_ascii=False) if metadata else None,
        )
    )


def record_research(
    db: Session,
    *,
    user_id: str,
    job_id: str | None,
    lead_id: str | None,
    action: str,
    query: str | None,
    channel: str | None,
    backend: str | None,
    status: str,
    result_summary: str | None = None,
    error: str | None = None,
) -> AgentReachResearchHistory:
    row = AgentReachResearchHistory(
        user_id=user_id,
        job_id=job_id,
        lead_id=lead_id,
        action=action,
        query=(query or "")[:600] or None,
        channel=channel,
        backend=backend,
        status=status,
        result_summary=(result_summary or "")[:4000] or None,
        error=(error or "")[:4000] or None,
    )
    db.add(row)
    return row


def add_source(
    db: Session,
    *,
    user_id: str,
    job_id: str | None,
    lead_id: str | None,
    source_url: str,
    source_type: str,
    title: str | None = None,
    snippet: str | None = None,
    evidence: dict[str, Any] | None = None,
) -> AgentReachSource:
    row = AgentReachSource(
        user_id=user_id,
        job_id=job_id,
        lead_id=lead_id,
        source_url=source_url[:800],
        source_type=source_type[:64],
        title=(title or "")[:300] or None,
        snippet=(snippet or "")[:4000] or None,
        evidence_json=json.dumps(evidence, ensure_ascii=False) if evidence else None,
        fetched_at=utcnow(),
    )
    db.add(row)
    return row


def job_counts(db: Session, user_id: str) -> dict[str, int]:
    total = db.scalar(select(func.count(AgentReachLead.id)).where(AgentReachLead.user_id == user_id)) or 0
    new = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.crm_transfer_status == "pending"
        )
    ) or 0
    completed = db.scalar(
        select(func.count(AgentReachJob.id)).where(AgentReachJob.user_id == user_id, AgentReachJob.status == "completed")
    ) or 0
    active = db.scalar(
        select(func.count(AgentReachJob.id)).where(
            AgentReachJob.user_id == user_id, AgentReachJob.status.in_(["queued", "running"])
        )
    ) or 0
    failed = db.scalar(
        select(func.count(AgentReachJob.id)).where(AgentReachJob.user_id == user_id, AgentReachJob.status == "failed")
    ) or 0
    websites = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.website_status == "WEBSITE_FOUND"
        )
    ) or 0
    no_website = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.website_status == "NO_WEBSITE_LISTED"
        )
    ) or 0
    phones = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.phone_e164.is_not(None)
        )
    ) or 0
    emails = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.email.is_not(None)
        )
    ) or 0
    transfers = db.scalar(
        select(func.count(AgentReachLead.id)).where(
            AgentReachLead.user_id == user_id, AgentReachLead.crm_transfer_status == "transferred"
        )
    ) or 0
    return {
        "total_discovered": total,
        "new_leads": new,
        "research_completed": completed,
        "websites_found": websites,
        "no_website_listed": no_website,
        "public_phones_found": phones,
        "public_emails_found": emails,
        "active_jobs": active,
        "failed_jobs": failed,
        "transfers_to_crm": transfers,
    }
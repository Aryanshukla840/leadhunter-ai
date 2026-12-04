"""Agent-Reach powered discovery jobs.

Runs web research through Agent-Reach's supported runtime, extracts evidence-backed
business candidates, stores them in separate Agent-Reach tables, and optionally
verifies websites. Jobs run as background asyncio tasks (same model as existing
LeadHunter discovery), with real progress persisted to the database.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...config import settings
from ...database import SessionLocal
from ...models import AgentReachJob, AgentReachLead, User
from ...security import normalize_phone
from ...url_safety import is_social_or_directory, validate_url
from ...services.website_verifier import check_url
from .client import AgentReachClient
from .exceptions import AgentReachError, agent_reach_error_from_code
from .normalizer import compute_agent_lead_score, compute_business_key, find_existing_agent_lead, normalize_lead_fields
from .parser import candidates_from_envelope
from .storage import add_source, log_job, record_research, utcnow

log = logging.getLogger("leadhunter.agent_reach.discovery")

_tasks: dict[str, asyncio.Task] = {}
_cancelled: set[str] = set()
_EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s().-]{7,}\d)")


def start_job(job_id: str) -> None:
    _cancelled.discard(job_id)
    existing = _tasks.get(job_id)
    if existing and not existing.done():
        return
    task = asyncio.create_task(run_job(job_id), name=f"agent-reach:{job_id}")
    _tasks[job_id] = task
    task.add_done_callback(lambda _: _tasks.pop(job_id, None))


def cancel_job(job_id: str) -> bool:
    """Signal a queued/running Agent-Reach job to cancel."""
    _cancelled.add(job_id)
    task = _tasks.get(job_id)
    if task and not task.done():
        task.cancel()
        return True
    return False


def recover_interrupted_jobs() -> None:
    with SessionLocal() as db:
        rows = db.scalars(select(AgentReachJob).where(AgentReachJob.status.in_(["queued", "running"]))).all()
        for row in rows:
            row.status = "failed"
            row.error = "Agent-Reach job was interrupted by a server restart. Run it again."
            row.completed_at = utcnow()
        db.commit()


def _build_queries(job: AgentReachJob) -> list[str]:
    parts = []
    if job.category:
        parts.append(job.category)
    if job.keyword:
        parts.append(job.keyword)
    location = ", ".join(p for p in [job.city, job.state, job.country] if p)
    base = " ".join(parts).strip() or "businesses"
    if location:
        base = f"{base} in {location}"
    queries = [base]
    if job.keyword and job.category:
        queries.append(f"{job.keyword} {job.category} {location}".strip())
    if location and job.category:
        queries.append(f"independent {job.category} {location} official website".strip())
    # de-dupe while preserving order
    seen = set()
    out = []
    for q in queries:
        qn = " ".join(q.split())
        if qn and qn.lower() not in seen:
            seen.add(qn.lower())
            out.append(qn)
    return out[: max(1, job.num_queries)]


async def _run_action(client: AgentReachClient, channel: str, action: str, params: dict[str, Any]) -> dict[str, Any]:
    return await asyncio.to_thread(client.run, channel, action, params, client.timeout_seconds)


def _extract_contact_hints(text: str) -> dict[str, str | None]:
    email = None
    m = _EMAIL_RE.search(text or "")
    if m:
        email = m.group(0)
    phone = None
    for m in _PHONE_RE.finditer(text or ""):
        candidate = m.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 8 <= len(digits) <= 15:
            phone = candidate
            break
    return {"email": email, "phone": phone}


def _guess_website(item: dict[str, Any], page_url: str | None) -> str | None:
    url = str(item.get("url") or "") or page_url
    if not url:
        return None
    if is_social_or_directory(url):
        return None
    try:
        validate_url(url)
    except Exception:
        return None
    return url


async def _extract_with_ai(db: Session, user: User, context: dict[str, Any], page_text: str) -> dict[str, Any]:
    try:
        from .. import ai_service

        result = await ai_service.extract_facts(db, user, context, page_text[:12000])
        data = result.get("data") if isinstance(result, dict) else {}
        if isinstance(data, dict):
            return {
                "phone": (data.get("phone") or None) or None,
                "email": (data.get("email") or None) or None,
                "website": (data.get("website") or None) or None,
                "notes": (data.get("notes") or None) or None,
            }
    except Exception as exc:  # noqa: BLE001
        log.warning("AI extraction failed: %s", exc)
    hints = _extract_contact_hints(page_text)
    return {"phone": hints.get("phone"), "email": hints.get("email"), "website": None, "notes": "Regex fallback extraction."}


async def _verify_website(url: str | None) -> tuple[str, str | None, str | None]:
    if not url:
        return "NO_WEBSITE_LISTED", None, "No official website found in the researched public sources."
    if is_social_or_directory(url):
        return "POSSIBLE_WEBSITE", "medium", "The discovered URL is a social or directory page, not a confirmed official website."
    try:
        result = await check_url(url)
        status = result.result
        return status, result.confidence, result.notes
    except Exception as exc:  # noqa: BLE001
        return "WEBSITE_INACCESSIBLE", "low", f"Website verification failed: {exc}"[:590]


async def verify_agent_lead_website(db: Session, lead: AgentReachLead) -> AgentReachLead:
    """Re-run SSRF-safe website verification for an Agent-Reach lead and update score."""
    target = lead.official_website or lead.public_business_profile or lead.source_url
    website_status, website_confidence, website_note = await _verify_website(target)
    lead.website_status = website_status
    lead.website_confidence = website_confidence
    lead.website_note = website_note
    lead.verification_date = utcnow()
    lead.lead_score = compute_agent_lead_score(
        website_status=lead.website_status,
        phone_e164=lead.phone_e164,
        email=lead.email,
        category=lead.category,
        has_evidence=bool(lead.source_evidence),
        has_address=bool(lead.address),
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return lead


async def run_job(job_id: str) -> None:
    client = AgentReachClient(
        timeout_seconds=settings.agent_reach_timeout_seconds,
        max_results_per_query=settings.agent_reach_max_results_per_query,
    )
    with SessionLocal() as db:
        job = db.get(AgentReachJob, job_id)
        if not job or job.status == "cancelled" or job_id in _cancelled:
            return
        user = db.get(User, job.user_id)
        if not user:
            job.status = "failed"
            job.error = "Owner user not found."
            job.completed_at = utcnow()
            db.commit()
            return
        job.status = "running"
        job.started_at = utcnow()
        job.error = None
        log_job(db, job.id, "Agent-Reach job started", metadata={"job_id": job.id})
        db.commit()

    try:
        with SessionLocal() as db:
            job = db.get(AgentReachJob, job_id)
            user = db.get(User, job.user_id)
            queries = _build_queries(job)
            job.num_queries = len(queries)
            db.commit()

        total_steps = max(1, len(queries))
        for qi, query in enumerate(queries, start=1):
            if job_id in _cancelled:
                break
            with SessionLocal() as db:
                job = db.get(AgentReachJob, job_id)
                if not job or job.status == "cancelled" or job_id in _cancelled:
                    break
                user = db.get(User, job.user_id)
                log_job(db, job.id, f"Running search query: {query}")
                try:
                    envelope = await _run_action(client, "web", "search", {"query": query, "limit": settings.agent_reach_max_results_per_query})
                except AgentReachError as exc:
                    job.queries_failed += 1
                    record_research(db, user_id=user.id, job_id=job.id, lead_id=None, action="search", query=query, channel="web", backend=None, status="failed", error=f"{exc.code}: {exc.message}")
                    log_job(db, job.id, f"Query failed: {exc.code}: {exc.message}", level="warning")
                    db.commit()
                    continue
                except Exception as exc:  # noqa: BLE001
                    job.queries_failed += 1
                    record_research(db, user_id=user.id, job_id=job.id, lead_id=None, action="search", query=query, channel="web", backend=None, status="failed", error=str(exc))
                    log_job(db, job.id, f"Query failed: {exc}", level="warning")
                    db.commit()
                    continue

                job.queries_executed += 1
                candidates = candidates_from_envelope(envelope, query=query)
                record_research(
                    db,
                    user_id=user.id,
                    job_id=job.id,
                    lead_id=None,
                    action="search",
                    query=query,
                    channel=str(envelope.get("channel") or "web"),
                    backend=str(envelope.get("backend") or "") or None,
                    status="ok" if envelope.get("ok") else "failed",
                    result_summary=f"{len(candidates)} candidates",
                    error=(envelope.get("error") or {}).get("message") if isinstance(envelope.get("error"), dict) else None,
                )

                for idx, cand in enumerate(candidates[: settings.agent_reach_max_results_per_query]):
                    if job_id in _cancelled:
                        break
                    source_url = cand.source_url or cand.url
                    if not source_url:
                        continue
                    add_source(db, user_id=user.id, job_id=job.id, lead_id=None, source_url=source_url, source_type="web_search", title=cand.name, snippet=(cand.source_evidence or "")[:500], evidence={"query": query, "raw": cand.raw})

                    page_text = cand.source_evidence or ""
                    read_backend = None
                    if idx < settings.agent_reach_max_research_reads:
                        try:
                            read_env = await _run_action(client, "web", "read", {"target": source_url})
                            if read_env.get("ok"):
                                items = read_env.get("items") or []
                                if items:
                                    page_text = str(items[0].get("text") or page_text)
                                    read_backend = str(read_env.get("backend") or "")
                                    record_research(db, user_id=user.id, job_id=job.id, lead_id=None, action="read", query=source_url, channel="web", backend=read_backend, status="ok", result_summary=f"Read {len(page_text)} chars")
                            else:
                                err = read_env.get("error") or {}
                                record_research(db, user_id=user.id, job_id=job.id, lead_id=None, action="read", query=source_url, channel="web", backend=str(read_env.get("backend") or "") or None, status="failed", error=str(err.get("message") or err))
                        except Exception as exc:  # noqa: BLE001
                            record_research(db, user_id=user.id, job_id=job.id, lead_id=None, action="read", query=source_url, channel="web", backend=None, status="failed", error=str(exc))

                    context = {
                        "name_hint": cand.name,
                        "source_url": source_url,
                        "query": query,
                        "category": job.category,
                        "city": job.city,
                        "state": job.state,
                        "country": job.country,
                    }
                    extracted = await _extract_with_ai(db, user, context, page_text)
                    phone_raw = extracted.get("phone")
                    phone_e164 = normalize_phone(phone_raw, job.country_code)
                    email = extracted.get("email")
                    website = extracted.get("website") or _guess_website({"url": source_url}, source_url)
                    website_status, website_confidence, website_note = await _verify_website(website)

                    key, lead = normalize_lead_fields(
                        user_id=user.id,
                        job_id=job.id,
                        name=cand.name,
                        category=job.category,
                        category_key=None,
                        country_code=job.country_code,
                        country=job.country,
                        state=job.state,
                        city=job.city,
                        address=None,
                        phone=phone_raw,
                        phone_e164=phone_e164,
                        email=email,
                        official_website=website if website_status in {"WEBSITE_FOUND", "POSSIBLE_WEBSITE", "WEBSITE_INACCESSIBLE"} else None,
                        public_business_profile=source_url if is_social_or_directory(source_url) else None,
                        website_status=website_status,
                        website_confidence=website_confidence,
                        website_note=website_note,
                        discovery_source="agent_reach_web",
                        source_url=source_url,
                        source_evidence=(page_text or "")[:2000] or extracted.get("notes"),
                        confidence_score=0.7 if phone_e164 or email or website else 0.45,
                    )
                    lead.verification_date = utcnow()
                    lead.provider_metadata = json.dumps({"query": query, "backend": read_backend, "extraction": extracted}, ensure_ascii=False)

                    existing = find_existing_agent_lead(db, lead)
                    if existing:
                        # Update missing fields only; never overwrite evidence with blanks.
                        for attr in ["address", "phone", "phone_e164", "email", "official_website", "public_business_profile", "source_evidence", "website_note"]:
                            val = getattr(lead, attr)
                            if val and not getattr(existing, attr):
                                setattr(existing, attr, val)
                        if lead.website_status != "UNKNOWN" and existing.website_status == "UNKNOWN":
                            existing.website_status = lead.website_status
                            existing.website_confidence = lead.website_confidence
                            existing.website_note = lead.website_note
                            existing.verification_date = lead.verification_date
                        existing.lead_score = compute_agent_lead_score(
                            website_status=existing.website_status,
                            phone_e164=existing.phone_e164,
                            email=existing.email,
                            category=existing.category,
                            has_evidence=bool(existing.source_evidence),
                            has_address=bool(existing.address),
                        )
                        db.add(existing)
                    else:
                        db.add(lead)
                        job.leads_found += 1
                        job.leads_new += 1
                    db.commit()

                job.progress = int((qi / total_steps) * 100)
                db.commit()

        with SessionLocal() as db:
            job = db.get(AgentReachJob, job_id)
            if job and job.status != "cancelled" and job_id not in _cancelled:
                job.status = "completed"
                job.progress = 100
                job.completed_at = utcnow()
                log_job(db, job.id, "Agent-Reach job completed", metadata={"leads_found": job.leads_found})
                db.commit()
    except asyncio.CancelledError:
        with SessionLocal() as db:
            job = db.get(AgentReachJob, job_id)
            if job:
                job.status = "cancelled"
                job.completed_at = utcnow()
                log_job(db, job.id, "Agent-Reach job cancelled by user", level="warning")
                db.commit()
    except Exception as exc:  # noqa: BLE001
        log.exception("Agent-Reach job %s failed", job_id)
        with SessionLocal() as db:
            job = db.get(AgentReachJob, job_id)
            if job and job.status != "cancelled":
                job.status = "failed"
                job.error = str(exc)[:1800]
                job.completed_at = utcnow()
                log_job(db, job.id, f"Job failed: {exc}", level="error")
                db.commit()
    finally:
        _cancelled.discard(job_id)
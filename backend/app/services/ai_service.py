from __future__ import annotations

import hashlib
import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from openai import AsyncOpenAI, OpenAIError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import AiGeneration, AiUsageLog, Followup, Lead, User
from ..providers.base import ProviderError
from . import geo
from .scoring import heuristic_score

log = logging.getLogger("leadhunter.ai")


class AIQuotaError(RuntimeError):
    pass


class AIUnavailableError(RuntimeError):
    pass


def _client(model: str) -> AsyncOpenAI:
    if not settings.openai_configured:
        raise AIUnavailableError("OPENAI_API_KEY is not configured on the server.")
    return AsyncOpenAI(api_key=settings.openai_api_key, timeout=settings.ai_timeout_seconds, max_retries=1)


def _model(user: User) -> str:
    configured = (user.settings.openai_model if user.settings else None) or ""
    return configured.strip() or settings.openai_model


def _check_quota(db: Session, user_id: str) -> None:
    since = datetime.now(timezone.utc) - timedelta(hours=1)
    used = db.scalar(
        select(func.count(AiUsageLog.id)).where(
            AiUsageLog.user_id == user_id, AiUsageLog.created_at >= since
        )
    ) or 0
    if used >= settings.ai_rate_limit_per_hour:
        raise AIQuotaError(
            f"AI rate limit reached ({settings.ai_rate_limit_per_hour} requests/hour). "
            "Try again later; all non-AI features still work."
        )


def _hash(payload: Any) -> str:
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    ).hexdigest()


def _business_facts(lead: Lead) -> dict[str, Any]:
    b = lead.business
    return {
        "name": b.name,
        "category": b.category,
        "city": b.city,
        "state": b.state,
        "country": b.country,
        "address": b.address,
        "has_public_phone": bool(b.phone_e164),
        "website": b.website,
        "website_status": lead.website_status,
        "website_note": lead.website_note,
        "rating": b.rating,
        "review_count": b.review_count,
        "opening_hours": b.opening_hours,
        "google_maps_url": b.google_maps_url,
        "provider": b.provider,
        "source_attribution": b.source_attribution,
    }


def _facts_text(facts: dict[str, Any]) -> str:
    return json.dumps(facts, ensure_ascii=False, indent=2, default=str)


def _log_usage(
    db: Session,
    user_id: str,
    module: str,
    model: str,
    usage: Any = None,
    success: bool = True,
    error: str | None = None,
) -> None:
    db.add(
        AiUsageLog(
            user_id=user_id,
            module=module,
            model=model,
            prompt_tokens=int(getattr(usage, "prompt_tokens", 0) or 0),
            completion_tokens=int(getattr(usage, "completion_tokens", 0) or 0),
            total_tokens=int(getattr(usage, "total_tokens", 0) or 0),
            success=success,
            error=error[:900] if error else None,
        )
    )
    db.commit()


async def _structured(
    db: Session,
    user: User,
    module: str,
    system: str,
    prompt: str,
    schema: dict[str, Any],
    cache_payload: dict[str, Any],
    fallback: dict[str, Any],
    temperature: float = 0.4,
) -> dict[str, Any]:
    model = _model(user)
    prompt_hash = _hash({"module": module, "model": model, "payload": cache_payload})
    cached = db.scalar(
        select(AiGeneration)
        .where(AiGeneration.user_id == user.id, AiGeneration.prompt_hash == prompt_hash)
        .order_by(AiGeneration.created_at.desc())
    )
    if cached:
        return {
            "data": json.loads(cached.output_json),
            "cached": True,
            "model": cached.model,
            "fallback": False,
            "warning": None,
        }

    _check_quota(db, user.id)
    if not settings.openai_configured:
        return {
            "data": fallback,
            "cached": False,
            "model": None,
            "fallback": True,
            "warning": "OpenAI is not configured. Showing a deterministic template instead.",
        }

    try:
        client = _client(model)
        response = await client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            temperature=temperature,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": module.replace("-", "_"), "strict": True, "schema": schema},
            },
        )
        content = response.choices[0].message.content or "{}"
        data = json.loads(content)
        usage = response.usage
        db.add(
            AiGeneration(
                user_id=user.id,
                lead_id=cache_payload.get("lead_id"),
                module=module,
                model=model,
                prompt_hash=prompt_hash,
                input_summary=_facts_text(cache_payload)[:4000],
                output_json=json.dumps(data, ensure_ascii=False),
            )
        )
        db.commit()
        _log_usage(db, user.id, module, model, usage)
        return {"data": data, "cached": False, "model": model, "fallback": False, "warning": None}
    except (OpenAIError, json.JSONDecodeError, KeyError, TypeError, ValueError) as exc:
        log.warning("AI %s failed: %s", module, exc)
        _log_usage(db, user.id, module, model, success=False, error=str(exc))
        return {
            "data": fallback,
            "cached": False,
            "model": model,
            "fallback": True,
            "warning": f"OpenAI request failed ({type(exc).__name__}). Showing a deterministic template. You can retry.",
        }


# ── Module A: lead scoring ──────────────────────────────────────────────────
SCORE_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "score": {"type": "integer"},
        "category": {
            "type": "string",
            "enum": ["HOT LEAD", "HIGH POTENTIAL", "MEDIUM POTENTIAL", "LOW POTENTIAL"],
        },
        "reasons": {"type": "array", "items": {"type": "string"}},
        "missing_information": {"type": "array", "items": {"type": "string"}},
        "recommended_next_action": {"type": "string"},
    },
    "required": ["score", "category", "reasons", "missing_information", "recommended_next_action"],
}


async def score_lead(db: Session, user: User, lead: Lead) -> dict[str, Any]:
    facts = _business_facts(lead)
    heuristic = heuristic_score(lead, lead.business)
    system = (
        "You are a B2B lead qualification analyst for a web-development agency. "
        "Score the business 0-100 on how likely it is to be a good prospect for a professional "
        "website. Use ONLY the supplied facts. Never assume the business wants a website, never "
        "invent ratings, reviews, problems, or previous interactions. Explain the score with "
        "specific evidence. If data is missing, say so."
    )
    prompt = (
        "Business facts (JSON):\n" + _facts_text(facts) + "\n\n"
        "Return a score, a category, concrete reasons, missing information, and one next action."
    )
    result = await _structured(
        db, user, "score", system, prompt, SCORE_SCHEMA, {"lead_id": lead.id, "facts": facts}, heuristic
    )
    data = result["data"]
    try:
        data["score"] = max(0, min(100, int(data.get("score", heuristic["score"]))))
    except (TypeError, ValueError):
        data["score"] = heuristic["score"]
    if data.get("category") not in {"HOT LEAD", "HIGH POTENTIAL", "MEDIUM POTENTIAL", "LOW POTENTIAL"}:
        data["category"] = heuristic["category"]
    if result["fallback"]:
        data.setdefault("engine", "heuristic")
    return result


# ── Module B: outreach ──────────────────────────────────────────────────────
OUTREACH_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "messages": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "whatsapp": {"type": "string"},
                "email": {"type": "string"},
                "sms": {"type": "string"},
            },
            "required": ["whatsapp", "email", "sms"],
        },
        "notes": {"type": "string"},
    },
    "required": ["messages", "notes"],
}


def outreach_fallback(business, tone: str, language: str, kind: str) -> dict[str, Any]:
    name = business.name
    city = business.city or business.country or "your area"
    category = (business.category or "business").lower()
    if kind == "followup":
        opening = f"Hi {name}, I wanted to follow up on my earlier note."
    elif kind == "redesign":
        opening = f"Hi {name}, I had a look at your online presence and had an idea for a redesign."
    else:
        opening = f"Hi {name}, I came across your {category} in {city}."
    body = (
        f"{opening} I help local businesses build clean, mobile-friendly websites that make it "
        "easier for customers to find them and get in touch. If you are open to it, I can share a "
        "short, no-obligation idea for your business."
    )
    return {
        "messages": {
            "whatsapp": body,
            "email": f"Subject: A website idea for {name}\n\n{body}\n\nBest regards,",
            "sms": body[:300],
        },
        "notes": (
            "Template generated without AI. Personalize it with verified facts only; do not claim "
            "prior conversations. Language requested: " + language
        ),
    }


async def generate_outreach(
    db: Session,
    user: User,
    lead: Lead,
    channel: str,
    tone: str,
    language: str,
    kind: str,
) -> dict[str, Any]:
    facts = _business_facts(lead)
    system = (
        "You write respectful, concise B2B outreach for a web-development agency. Personalize "
        "using ONLY verified facts. Never invent previous interactions, problems, mutual "
        "connections, or claimed observations about their website beyond the supplied facts. "
        "Never pressure or spam. The human will review and send manually. Return WhatsApp, "
        "email, and SMS variants. Write in the requested language."
    )
    prompt = (
        f"Channel focus: {channel}. Tone: {tone}. Kind: {kind}. Language: {language}.\n"
        "Business facts (JSON):\n" + _facts_text(facts) + "\n\n"
        "Keep WhatsApp under 700 characters, SMS under 300, and email under 1600. Include a "
        "clear but low-pressure call to action. Do not claim the business lacks a website if "
        "the status is only 'no website listed'."
    )
    fallback = outreach_fallback(lead.business, tone, language, kind)
    return await _structured(
        db,
        user,
        "outreach",
        system,
        prompt,
        OUTREACH_SCHEMA,
        {"lead_id": lead.id, "channel": channel, "tone": tone, "language": language, "kind": kind, "facts": facts},
        fallback,
    )


# ── Module C: website opportunity ───────────────────────────────────────────
OPPORTUNITY_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "why_website": {"type": "string"},
        "website_type": {"type": "string"},
        "features": {"type": "array", "items": {"type": "string"}},
        "homepage_sections": {"type": "array", "items": {"type": "string"}},
        "design_style": {"type": "string"},
        "ctas": {"type": "array", "items": {"type": "string"}},
        "conversion_improvements": {"type": "array", "items": {"type": "string"}},
        "domain_ideas": {"type": "array", "items": {"type": "string"}},
        "package_recommendation": {"type": "string"},
        "sales_pitch": {"type": "string"},
    },
    "required": [
        "why_website",
        "website_type",
        "features",
        "homepage_sections",
        "design_style",
        "ctas",
        "conversion_improvements",
        "domain_ideas",
        "package_recommendation",
        "sales_pitch",
    ],
}


def opportunity_fallback(business) -> dict[str, Any]:
    category = (business.category or "local business").lower()
    city = business.city or "your city"
    slug = "".join(ch for ch in business.name.lower() if ch.isalnum())[:24] or "business"
    return {
        "why_website": (
            f"A clear, mobile-first website gives this {category} a credible online home, helps "
            f"customers in {city} find services, hours, and contact details, and reduces reliance "
            "on social pages or directory listings."
        ),
        "website_type": "Lead-generation brochure website with local SEO",
        "features": [
            "Mobile-first service pages",
            "Click-to-call and WhatsApp buttons",
            "Contact form with spam protection",
            "Google Maps and local business schema",
            "Reviews/testimonials section",
            "Fast image-optimized gallery",
        ],
        "homepage_sections": [
            "Hero with clear value proposition",
            "Services overview",
            "Why choose us",
            "Gallery / before-after",
            "Testimonials",
            "Location and opening hours",
            "Contact call to action",
        ],
        "design_style": "Clean, trustworthy, high-contrast, with one accent color and generous whitespace.",
        "ctas": ["Call now", "Message on WhatsApp", "Book an appointment", "Get a quote"],
        "conversion_improvements": [
            "Put the primary contact action above the fold",
            "Show opening hours and location without scrolling",
            "Use real photos and specific service descriptions",
            "Keep forms to the minimum required fields",
        ],
        "domain_ideas": [f"{slug}.com", f"{slug}.{business.country_code.lower() if business.country_code else 'com'}"],
        "package_recommendation": "Essential 5-page local business website with hosting, SSL, and basic SEO setup.",
        "sales_pitch": (
            f"I can build a focused website for {business.name} that makes it easy for customers "
            f"in {city} to understand your services and contact you directly. It would be fast, "
            "mobile-friendly, and structured for local search."
        ),
    }


async def analyze_opportunity(db: Session, user: User, lead: Lead) -> dict[str, Any]:
    facts = _business_facts(lead)
    system = (
        "You are a senior web strategist. Produce a practical website opportunity analysis for "
        "one real business using only the supplied facts. Be specific and honest. Do not claim "
        "the business has no website if the status is only 'no website listed'. Do not invent "
        "awards, reviews, or customer problems."
    )
    prompt = "Business facts (JSON):\n" + _facts_text(facts) + "\n\nReturn the structured analysis."
    fallback = opportunity_fallback(lead.business)
    return await _structured(
        db, user, "opportunity", system, prompt, OPPORTUNITY_SCHEMA,
        {"lead_id": lead.id, "facts": facts}, fallback,
    )


# ── Module D: website concept ───────────────────────────────────────────────
DEMO_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "concept_name": {"type": "string"},
        "tagline": {"type": "string"},
        "hero_headline": {"type": "string"},
        "hero_subheadline": {"type": "string"},
        "about": {"type": "string"},
        "services": {"type": "array", "items": {"type": "string"}},
        "colors": {"type": "array", "items": {"type": "string"}},
        "design_style": {"type": "string"},
        "homepage_sections": {"type": "array", "items": {"type": "string"}},
        "ctas": {"type": "array", "items": {"type": "string"}},
        "location_line": {"type": "string"},
        "contact_line": {"type": "string"},
        "disclaimer": {"type": "string"},
    },
    "required": [
        "concept_name",
        "tagline",
        "hero_headline",
        "hero_subheadline",
        "about",
        "services",
        "colors",
        "design_style",
        "homepage_sections",
        "ctas",
        "location_line",
        "contact_line",
        "disclaimer",
    ],
}


def demo_fallback(business) -> dict[str, Any]:
    category = (business.category or "Business").title()
    city = business.city or business.country or "your city"
    return {
        "concept_name": f"{business.name} — Website Concept",
        "tagline": f"{category} in {city}",
        "hero_headline": business.name,
        "hero_subheadline": f"Trusted {category.lower()} services in {city}. Clear information, easy contact.",
        "about": (
            f"{business.name} is a {category.lower()} serving {city}. This independent concept shows "
            "how a clear, mobile-first website could present services and make contact easy."
        ),
        "services": ["Consultation", "Core service", "Follow-up support", "Appointments / quotes"],
        "colors": ["#0B0F19", "#3B82F6", "#8B5CF6", "#F8FAFC"],
        "design_style": "Modern, trustworthy, spacious, mobile-first with strong contact actions.",
        "homepage_sections": [
            "Hero", "Introduction", "Services", "Why choose us", "Gallery", "Testimonials",
            "Location", "Contact",
        ],
        "ctas": ["Call now", "Message on WhatsApp", "Get a quote"],
        "location_line": " ".join(p for p in [business.address, business.city, business.country] if p) or city,
        "contact_line": "Use the business's published phone number to get in touch.",
        "disclaimer": (
            "Independent design concept generated for outreach. It is not an official website and "
            "is not affiliated with the business."
        ),
    }


async def generate_demo(db: Session, user: User, lead: Lead) -> dict[str, Any]:
    facts = _business_facts(lead)
    system = (
        "You create an independent website concept for a real business. Use only the supplied "
        "facts. It must clearly be a non-official concept. Do not invent certifications, awards, "
        "or reviews. Keep placeholders obvious where real content is unknown."
    )
    prompt = "Business facts (JSON):\n" + _facts_text(facts) + "\n\nReturn the concept structure."
    fallback = demo_fallback(lead.business)
    result = await _structured(
        db, user, "demo", system, prompt, DEMO_SCHEMA, {"lead_id": lead.id, "facts": facts}, fallback
    )
    data = result["data"]
    data.setdefault(
        "disclaimer",
        "Independent design concept for outreach. Not an official website and not affiliated with the business.",
    )
    return result


# ── Module E: Agent-Reach evidence extraction ───────────────────────────────
EXTRACT_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "phone": {"type": "string"},
        "email": {"type": "string"},
        "website": {"type": "string"},
        "notes": {"type": "string"},
    },
    "required": ["phone", "email", "website", "notes"],
}


async def extract_facts(
    db: Session,
    user: User,
    context: dict[str, Any],
    page_text: str,
) -> dict[str, Any]:
    """Extract public contact/website evidence from actual Agent-Reach page text.

    The model may only use what is present in ``page_text``; it must not invent
    phone numbers, emails, or websites. Falls back deterministically when OpenAI
    is unconfigured or fails.
    """
    context_text = json.dumps(context, ensure_ascii=False, default=str)
    system = (
        "You extract verifiable public business contact details from page text. "
        "Only report values that clearly appear in the page text. Never invent or guess "
        "phone numbers, emails, or websites. If something is not found, return null strings. "
        "Return the phone, email, website, and a short note about what was found."
    )
    prompt = (
        "Research context (JSON):\n" + context_text + "\n\n"
        "Page text to analyze:\n" + (page_text or "") + "\n\n"
        "Return phone / email / website / notes using only the page text above."
    )
    fallback = {
        "phone": None,
        "email": None,
        "website": None,
        "notes": "Page text could not be parsed without AI. Evidence stays unverified.",
    }
    return await _structured(
        db,
        user,
        "agent_reach_extract",
        system,
        prompt,
        EXTRACT_SCHEMA,
        {"context": context, "page_text": page_text},
        fallback,
        temperature=0.2,
    )


# ── Module E: sales assistant ───────────────────────────────────────────────
def _lead_brief(lead: Lead) -> dict[str, Any]:
    b = lead.business
    return {
        "id": lead.id,
        "name": b.name,
        "category": b.category,
        "city": b.city,
        "country": b.country,
        "score": lead.lead_score,
        "score_category": lead.lead_category,
        "status": lead.status,
        "website_status": lead.website_status,
        "has_phone": bool(b.phone_e164),
        "saved": lead.saved,
    }


def _assistant_context(db: Session, user: User) -> dict[str, Any]:
    base = select(Lead).where(Lead.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    top = db.scalars(
        base.order_by(Lead.lead_score.desc().nullslast(), Lead.created_at.desc()).limit(25)
    ).all()
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_count = db.scalar(
        select(func.count(Lead.id)).where(Lead.user_id == user.id, Lead.created_at >= today)
    ) or 0
    due = db.scalars(
        select(Followup).where(
            Followup.user_id == user.id,
            Followup.status == "pending",
            Followup.due_at <= datetime.now(timezone.utc) + timedelta(days=1),
        ).limit(20)
    ).all()
    city_rows = db.execute(
        select(Lead.business_id, func.count(Lead.id))
        .where(Lead.user_id == user.id)
        .group_by(Lead.business_id)
        .limit(1)
    ).all()
    # City aggregation is done with a join for clarity.
    from ..models import Business

    cities = db.execute(
        select(Business.city, func.count(Lead.id))
        .join(Business, Business.id == Lead.business_id)
        .where(Lead.user_id == user.id, Business.city.is_not(None))
        .group_by(Business.city)
        .order_by(func.count(Lead.id).desc())
        .limit(10)
    ).all()
    status_counts = db.execute(
        select(Lead.status, func.count(Lead.id)).where(Lead.user_id == user.id).group_by(Lead.status)
    ).all()
    return {
        "total_leads": total,
        "discovered_today": today_count,
        "top_leads": [_lead_brief(x) for x in top],
        "followups_due_soon": [
            {"lead_id": f.lead_id, "due_at": f.due_at.isoformat(), "note": f.note, "status": f.status}
            for f in due
        ],
        "top_cities": [{"city": c, "count": n} for c, n in cities],
        "status_counts": {s: n for s, n in status_counts},
        "note": "This context contains only the signed-in user's leads.",
    }


def _fallback_assistant(db: Session, user: User, question: str, context: dict[str, Any]) -> str:
    q = question.lower()
    leads = context["top_leads"]
    if "follow" in q:
        due = context["followups_due_soon"]
        if not due:
            return "You have no follow-ups due in the next 24 hours."
        return "You have {} follow-up(s) due soon. Open Follow-ups to review them.".format(len(due))
    if "cit" in q:
        cities = context["top_cities"]
        if not cities:
            return "You have no city data yet. Run a discovery search first."
        top = ", ".join(f"{c['city']} ({c['count']})" for c in cities[:5])
        return f"Your cities with the most discovered leads: {top}."
    if "today" in q or "summar" in q:
        return (
            f"You discovered {context['discovered_today']} lead(s) today and have "
            f"{context['total_leads']} lead(s) in total. "
            f"Status breakdown: {context['status_counts']}."
        )
    if "dental" in q or "dentist" in q:
        matches = [l for l in leads if "dent" in (l.get("category") or "").lower()]
        if not matches:
            return "No dental-clinic leads are in your saved top results yet."
        top = matches[:5]
        return "Your highest-scoring dental leads: " + ", ".join(
            f"{l['name']} ({l['score']})" for l in top
        )
    if not leads:
        return "You have no leads yet. Open Discover Leads and run a search to get started."
    top = leads[:5]
    return "Your highest-scoring leads right now: " + "; ".join(
        f"{l['name']} — {l['score']} ({l['score_category']})" for l in top
    ) + ". Start with the HOT LEADs, then work down the list."


async def assistant(db: Session, user: User, messages: list[dict[str, str]], language: str = "en") -> dict[str, Any]:
    context = _assistant_context(db, user)
    question = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    fallback_answer = _fallback_assistant(db, user, question, context)
    if not settings.openai_configured:
        return {
            "answer": fallback_answer,
            "data": context,
            "used_ai": False,
            "warning": "OpenAI is not configured; this answer comes from deterministic CRM queries.",
        }
    _check_quota(db, user.id)
    model = _model(user)
    system = (
        "You are LeadHunter AI's sales assistant. Answer only from the provided CRM context, "
        "which belongs to the signed-in user. Never invent leads, metrics, or interactions. "
        "If the answer is not in the context, say what is missing. Be concise and actionable. "
        f"Answer in language: {language}. Use lead names and scores when relevant."
    )
    prompt = (
        "CRM context (JSON):\n" + json.dumps(context, ensure_ascii=False, default=str)
        + "\n\nConversation:\n"
        + "\n".join(f"{m['role']}: {m['content']}" for m in messages[-12:])
    )
    try:
        client = _client(model)
        response = await client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            temperature=0.3,
        )
        answer = (response.choices[0].message.content or "").strip() or fallback_answer
        _log_usage(db, user.id, "assistant", model, response.usage)
        return {"answer": answer, "data": context, "used_ai": True, "warning": None}
    except (OpenAIError, ValueError) as exc:
        log.warning("Assistant failed: %s", exc)
        _log_usage(db, user.id, "assistant", model, success=False, error=str(exc))
        return {
            "answer": fallback_answer,
            "data": context,
            "used_ai": False,
            "warning": "OpenAI request failed; this answer comes from deterministic CRM queries.",
        }


async def agent_reach_assistant(
    db: Session,
    user: User,
    messages: list[dict[str, str]],
    workspace_context: dict[str, Any],
    fallback_answer: str,
    language: str = "en",
) -> dict[str, Any]:
    """Synthesize a response grounded strictly in the user's Agent-Reach workspace data."""
    if not settings.openai_configured:
        return {
            "answer": fallback_answer,
            "used_ai": False,
            "warning": "OpenAI is not configured; returning deterministic Agent-Reach workspace answer.",
        }
    _check_quota(db, user.id)
    model = _model(user)
    system = (
        "You are LeadHunter AI's Agent-Reach research assistant. Answer ONLY from the provided "
        "Agent-Reach workspace context, which belongs to the signed-in user. Never invent businesses, "
        "URLs, contacts, or metrics. Be concise, cite business names/scores/website statuses from the "
        f"context when present, and answer in language: {language}."
    )
    prompt = (
        "Agent-Reach workspace context (JSON):\n"
        + json.dumps(workspace_context, ensure_ascii=False, default=str)
        + "\n\nConversation:\n"
        + "\n".join(f"{m['role']}: {m['content']}" for m in messages[-12:])
    )
    try:
        client = _client(model)
        response = await client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            temperature=0.3,
        )
        answer = (response.choices[0].message.content or "").strip() or fallback_answer
        _log_usage(db, user.id, "agent_reach_assistant", model, response.usage)
        return {"answer": answer, "used_ai": True, "warning": None}
    except (OpenAIError, ValueError) as exc:
        log.warning("Agent-Reach assistant failed: %s", exc)
        _log_usage(db, user.id, "agent_reach_assistant", model, success=False, error=str(exc))
        return {
            "answer": fallback_answer,
            "used_ai": False,
            "warning": "OpenAI request failed; returning deterministic Agent-Reach workspace answer.",
        }

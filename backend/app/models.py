from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


# Keep UUID values as strings in the application while binding them as native
# PostgreSQL UUIDs (the Supabase schema uses uuid for every entity ID).
UUIDString = Uuid(as_uuid=False)


def new_id() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    full_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    auth_provider: Mapped[str] = mapped_column(String(24), default="local", nullable=False)

    settings: Mapped["UserSettings | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class Business(Base, TimestampMixin):
    __tablename__ = "businesses"
    __table_args__ = (
        UniqueConstraint("provider", "provider_place_id", name="uq_business_provider_place"),
        Index("ix_businesses_country_city", "country_code", "city"),
        Index("ix_businesses_dedupe", "dedupe_key"),
    )

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    provider: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    provider_place_id: Mapped[str] = mapped_column(String(160), nullable=False)
    dedupe_key: Mapped[str | None] = mapped_column(String(320), nullable=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False, index=True)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category_key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(160), nullable=True)
    city: Mapped[str | None] = mapped_column(String(160), nullable=True)
    address: Mapped[str | None] = mapped_column(String(600), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(80), nullable=True)
    phone_e164: Mapped[str | None] = mapped_column(String(32), nullable=True)
    website: Mapped[str | None] = mapped_column(String(800), nullable=True)
    website_source: Mapped[str | None] = mapped_column(String(48), nullable=True)
    google_maps_url: Mapped[str | None] = mapped_column(String(900), nullable=True)
    rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    review_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    opening_hours: Mapped[str | None] = mapped_column(String(600), nullable=True)
    business_status: Mapped[str | None] = mapped_column(String(24), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    source_attribution: Mapped[str | None] = mapped_column(String(400), nullable=True)
    raw_tags: Mapped[str | None] = mapped_column(Text, nullable=True)


class Search(Base, TimestampMixin):
    __tablename__ = "searches"
    __table_args__ = (Index("ix_searches_user_created", "user_id", "created_at"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    mode: Mapped[str] = mapped_column(String(24), nullable=False)  # country | city | multi_city
    provider: Mapped[str] = mapped_column(String(32), default="overpass", nullable=False)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(160), nullable=True)
    city: Mapped[str | None] = mapped_column(String(160), nullable=True)
    cities_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str | None] = mapped_column(String(160), nullable=True)
    keyword: Mapped[str | None] = mapped_column(String(160), nullable=True)
    filters_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    verify_websites: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="queued", nullable=False)
    progress: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_locations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completed_locations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    new_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    duplicate_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    no_website_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    locations: Mapped[list["SearchLocation"]] = relationship(
        back_populates="search", cascade="all, delete-orphan"
    )


class SearchLocation(Base):
    __tablename__ = "search_locations"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    search_id: Mapped[str] = mapped_column(
        ForeignKey("searches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    state: Mapped[str | None] = mapped_column(String(160), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    radius_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    found_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    new_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    search: Mapped["Search"] = relationship(back_populates="locations")


class SearchResult(Base):
    __tablename__ = "search_results"
    __table_args__ = (UniqueConstraint("search_id", "business_id", name="uq_search_result"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    search_id: Mapped[str] = mapped_column(
        ForeignKey("searches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    business_id: Mapped[str] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Lead(Base, TimestampMixin):
    __tablename__ = "leads"
    __table_args__ = (
        UniqueConstraint("user_id", "business_id", name="uq_lead_user_business"),
        Index("ix_leads_user_status", "user_id", "status"),
        Index("ix_leads_user_website", "user_id", "website_status"),
        Index("ix_leads_user_score", "user_id", "lead_score"),
    )

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    business_id: Mapped[str] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), default="new", nullable=False)
    saved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    website_status: Mapped[str] = mapped_column(String(32), default="UNKNOWN", nullable=False)
    website_confidence: Mapped[str | None] = mapped_column(String(16), nullable=True)
    website_note: Mapped[str | None] = mapped_column(String(600), nullable=True)
    lead_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    lead_category: Mapped[str | None] = mapped_column(String(32), nullable=True)
    score_reasons: Mapped[str | None] = mapped_column(Text, nullable=True)
    score_breakdown: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_contacted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    converted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    business: Mapped["Business"] = relationship(lazy="joined")


class SavedSearch(Base):
    __tablename__ = "saved_searches"
    __table_args__ = (Index("ix_saved_searches_user", "user_id"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    params_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OutreachHistory(Base):
    __tablename__ = "outreach_history"
    __table_args__ = (Index("ix_outreach_user_lead", "user_id", "lead_id"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[str] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    channel: Mapped[str] = mapped_column(String(24), nullable=False)  # whatsapp | call | email | sms
    template: Mapped[str | None] = mapped_column(String(80), nullable=True)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="sent_manual", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    contacted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Followup(Base):
    __tablename__ = "followups"
    __table_args__ = (Index("ix_followups_user_due", "user_id", "due_at"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[str] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class LeadNote(Base):
    __tablename__ = "lead_notes"
    __table_args__ = (Index("ix_notes_user_lead", "user_id", "lead_id"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[str] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class WebsiteVerification(Base):
    __tablename__ = "website_verifications"
    __table_args__ = (Index("ix_verifications_business", "business_id", "checked_at"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    business_id: Mapped[str] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    url: Mapped[str | None] = mapped_column(String(800), nullable=True)
    source: Mapped[str] = mapped_column(String(48), nullable=False)
    status_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    result: Mapped[str] = mapped_column(String(32), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence: Mapped[str] = mapped_column(String(16), nullable=False)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AiGeneration(Base):
    __tablename__ = "ai_generations"
    __table_args__ = (Index("ix_ai_gen_user_lead", "user_id", "lead_id"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    lead_id: Mapped[str | None] = mapped_column(
        ForeignKey("leads.id", ondelete="SET NULL"), nullable=True
    )
    module: Mapped[str] = mapped_column(String(40), nullable=False)
    model: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    input_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    output_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AiUsageLog(Base):
    __tablename__ = "ai_usage_logs"
    __table_args__ = (Index("ix_ai_usage_user_created", "user_id", "created_at"),)

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    module: Mapped[str] = mapped_column(String(40), nullable=False)
    model: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    success: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class UserSettings(Base, TimestampMixin):
    __tablename__ = "user_settings"

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    openai_model: Mapped[str | None] = mapped_column(String(80), nullable=True)
    default_country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    default_language: Mapped[str] = mapped_column(String(12), default="en", nullable=False)
    outreach_tone: Mapped[str] = mapped_column(String(24), default="professional", nullable=False)
    results_per_page: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    google_places_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    google_places_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verify_by_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    user: Mapped["User"] = relationship(back_populates="settings")


# ── Agent Reach research workspace (separate from the main CRM tables) ──────
class AgentReachJob(Base, TimestampMixin):
    """One Agent-Reach powered discovery job owned by a user."""

    __tablename__ = "agent_reach_jobs"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    engine: Mapped[str] = mapped_column(String(32), default="agent_reach", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="queued", nullable=False)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(160), nullable=True)
    city: Mapped[str | None] = mapped_column(String(160), nullable=True)
    category: Mapped[str | None] = mapped_column(String(160), nullable=True)
    keyword: Mapped[str | None] = mapped_column(String(160), nullable=True)
    scope: Mapped[str] = mapped_column(String(40), default="local", nullable=False)
    num_queries: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    queries_executed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    queries_failed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    leads_found: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    leads_new: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    progress: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AgentReachLead(Base, TimestampMixin):
    """An evidence-backed business lead produced by the Agent-Reach engine.

    Kept in its own table on purpose: Agent-Reach records never auto-merge with
    main CRM (Overture/Foursquare) discovery results.
    """

    __tablename__ = "agent_reach_leads"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("agent_reach_jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    business_key: Mapped[str | None] = mapped_column(String(320), nullable=True, index=True)
    business_name: Mapped[str] = mapped_column(String(300), nullable=False)
    category: Mapped[str | None] = mapped_column(String(160), nullable=True)
    category_key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(160), nullable=True)
    city: Mapped[str | None] = mapped_column(String(160), nullable=True)
    address: Mapped[str | None] = mapped_column(String(600), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(80), nullable=True)
    phone_e164: Mapped[str | None] = mapped_column(String(32), nullable=True)
    email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    official_website: Mapped[str | None] = mapped_column(String(800), nullable=True)
    public_business_profile: Mapped[str | None] = mapped_column(String(800), nullable=True)
    website_status: Mapped[str] = mapped_column(String(32), default="UNKNOWN", nullable=False)
    website_confidence: Mapped[str | None] = mapped_column(String(16), nullable=True)
    website_note: Mapped[str | None] = mapped_column(String(600), nullable=True)
    discovery_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_url: Mapped[str | None] = mapped_column(String(800), nullable=True)
    source_evidence: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    lead_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    discovery_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verification_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    crm_transfer_status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)
    transfer_recorded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    transfer_error: Mapped[str | None] = mapped_column(String(600), nullable=True)
    crm_lead_id: Mapped[str | None] = mapped_column(UUIDString, nullable=True)
    crm_business_id: Mapped[str | None] = mapped_column(UUIDString, nullable=True)
    provider_metadata: Mapped[str | None] = mapped_column(Text, nullable=True)

    @property
    def dedupe_key(self) -> str | None:
        return self.business_key


class AgentReachSource(Base):
    """A research source/evidence record attached to an Agent-Reach lead or job."""

    __tablename__ = "agent_reach_sources"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    lead_id: Mapped[str | None] = mapped_column(
        ForeignKey("agent_reach_leads.id", ondelete="CASCADE"), nullable=True, index=True
    )
    job_id: Mapped[str | None] = mapped_column(
        ForeignKey("agent_reach_jobs.id", ondelete="CASCADE"), nullable=True, index=True
    )
    source_url: Mapped[str] = mapped_column(String(800), nullable=False)
    source_type: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str | None] = mapped_column(String(300), nullable=True)
    snippet: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    fetched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AgentReachResearchHistory(Base):
    """An auditable record of an Agent-Reach research action for a lead/job."""

    __tablename__ = "agent_reach_research_history"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    lead_id: Mapped[str | None] = mapped_column(
        ForeignKey("agent_reach_leads.id", ondelete="CASCADE"), nullable=True, index=True
    )
    job_id: Mapped[str | None] = mapped_column(
        ForeignKey("agent_reach_jobs.id", ondelete="CASCADE"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    query: Mapped[str | None] = mapped_column(String(600), nullable=True)
    channel: Mapped[str | None] = mapped_column(String(64), nullable=True)
    backend: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    result_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AgentReachJobLog(Base):
    """Structured logs for an Agent-Reach discovery job."""

    __tablename__ = "agent_reach_job_logs"

    id: Mapped[str] = mapped_column(UUIDString, primary_key=True, default=new_id)
    job_id: Mapped[str] = mapped_column(ForeignKey("agent_reach_jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    level: Mapped[str] = mapped_column(String(16), default="info", nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[str | None] = mapped_column("metadata", Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


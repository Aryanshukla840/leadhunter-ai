"""Pydantic contracts for the Agent-Reach integration layer."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator


class AgentReachSearchCreate(BaseModel):
    """Discovery criteria for one Agent-Reach research job."""

    country_code: str | None = Field(default=None, max_length=2)
    country: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=160)
    city: str | None = Field(default=None, max_length=160)
    category: str | None = Field(default=None, max_length=160)
    keyword: str | None = Field(default=None, max_length=160)
    business_name: str | None = Field(default=None, max_length=300)
    scope: str = Field(default="local", max_length=40)  # local | regional | country
    num_queries: int = Field(default=3, ge=1, le=10)

    @field_validator("country_code")
    @classmethod
    def upper_country(cls, v: str | None) -> str | None:
        return v.upper() if v else v

    @field_validator("country", "state", "city", "category", "keyword", "business_name")
    @classmethod
    def strip_text(cls, v: str | None) -> str | None:
        return v.strip() if isinstance(v, str) else v


class AgentReachSearchOut(BaseModel):
    id: str
    status: str
    country_code: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    category: str | None = None
    keyword: str | None = None
    num_queries: int = 3
    scope: str = "local"
    progress: int = 0
    queries_executed: int = 0
    queries_failed: int = 0
    leads_found: int = 0
    leads_new: int = 0
    error: str | None = None
    created_at: datetime | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None


class AgentReachLeadOut(BaseModel):
    model_config = {"from_attributes": True}

    id: str
    user_id: str
    job_id: str
    business_key: str | None = None
    business_name: str
    category: str | None = None
    category_key: str | None = None
    country_code: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    address: str | None = None
    phone: str | None = None
    phone_e164: str | None = None
    email: str | None = None
    official_website: str | None = None
    public_business_profile: str | None = None
    website_status: str = "UNKNOWN"
    website_confidence: str | None = None
    website_note: str | None = None
    discovery_source: str | None = None
    source_url: str | None = None
    source_evidence: str | None = None
    confidence_score: float | None = None
    lead_score: int | None = None
    discovery_date: datetime | None = None
    verification_date: datetime | None = None
    crm_transfer_status: str = "pending"
    transfer_recorded_at: datetime | None = None
    transfer_error: str | None = None
    provider_metadata: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class AgentReachSourceOut(BaseModel):
    model_config = {"from_attributes": True}

    id: str
    user_id: str
    lead_id: str | None = None
    job_id: str | None = None
    source_url: str
    source_type: str
    title: str | None = None
    snippet: str | None = None
    evidence_json: str | None = None
    fetched_at: datetime | None = None


class AgentReachResearchHistoryOut(BaseModel):
    model_config = {"from_attributes": True}

    id: str
    user_id: str
    lead_id: str | None = None
    job_id: str | None = None
    action: str
    query: str | None = None
    channel: str | None = None
    backend: str | None = None
    status: str
    result_summary: str | None = None
    error: str | None = None
    created_at: datetime | None = None


class AgentReachJobLogOut(BaseModel):
    model_config = {"from_attributes": True}

    id: str
    job_id: str
    level: str = "info"
    message: str
    metadata: dict[str, Any] | None = None
    created_at: datetime | None = None


class AgentReachJobDetailOut(AgentReachSearchOut):
    leads: list[AgentReachLeadOut] = Field(default_factory=list)
    sources: list[AgentReachSourceOut] = Field(default_factory=list)
    research_history: list[AgentReachResearchHistoryOut] = Field(default_factory=list)
    job_logs: list[AgentReachJobLogOut] = Field(default_factory=list)


class AgentReachDashboardSummary(BaseModel):
    total_discovered: int = 0
    new_leads: int = 0
    research_completed: int = 0
    websites_found: int = 0
    no_website_listed: int = 0
    public_phones_found: int = 0
    public_emails_found: int = 0
    active_jobs: int = 0
    failed_jobs: int = 0
    transfers_to_crm: int = 0


class AgentReachAssistantToolCall(BaseModel):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


class AgentReachAssistantResponse(BaseModel):
    answer: str
    used_ai: bool = False
    warning: str | None = None
    tool_calls_executed: list[str] = Field(default_factory=list)
    data: dict[str, Any] | None = None


class AgentReachTransferResponse(BaseModel):
    ok: bool
    transferred: bool = False
    lead_id: str | None = None
    crm_business_id: str | None = None
    crm_lead_id: str | None = None
    duplicate: bool = False
    warning: str | None = None
    error: str | None = None


class AgentReachBulkTransferRequest(BaseModel):
    lead_ids: list[str] = Field(min_length=1, max_length=100)


class AgentReachBulkTransferResponse(BaseModel):
    ok: bool = True
    transferred_count: int = 0
    duplicate_count: int = 0
    skipped_count: int = 0
    results: list[AgentReachTransferResponse] = Field(default_factory=list)


class AgentReachVerifyResponse(BaseModel):
    ok: bool = True
    lead: AgentReachLeadOut

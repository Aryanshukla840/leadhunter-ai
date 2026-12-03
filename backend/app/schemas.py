from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


# ── Auth ────────────────────────────────────────────────────────────────────
class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=160)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    full_name: str | None = None
    auth_provider: str = "local"
    created_at: datetime


class AuthOut(BaseModel):
    user: UserOut
    token: str | None = None


# ── Settings ────────────────────────────────────────────────────────────────
class SettingsOut(BaseModel):
    openai_model: str | None = None
    default_country_code: str | None = None
    default_language: str = "en"
    outreach_tone: str = "professional"
    results_per_page: int = 25
    google_places_enabled: bool = False
    google_places_acknowledged: bool = False
    verify_by_default: bool = False
    openai_configured: bool = False
    google_places_configured: bool = False
    brave_configured: bool = False
    provider_limits: dict[str, Any] = {}


class SettingsUpdate(BaseModel):
    openai_model: str | None = Field(default=None, max_length=80)
    default_country_code: str | None = Field(default=None, max_length=2)
    default_language: str | None = Field(default=None, max_length=12)
    outreach_tone: str | None = None
    results_per_page: int | None = Field(default=None, ge=5, le=100)
    google_places_enabled: bool | None = None
    google_places_acknowledged: bool | None = None
    verify_by_default: bool | None = None


# ── Geography ───────────────────────────────────────────────────────────────
class CountryOut(BaseModel):
    code: str
    name: str
    calling_code: str | None = None
    continent: str | None = None
    capital: str | None = None
    currency: str | None = None


class StateOut(BaseModel):
    code: str
    name: str
    country_code: str


class CityOut(BaseModel):
    name: str
    country_code: str
    state: str | None = None
    lat: float | None = None
    lng: float | None = None
    population: int | None = None


class ResolvedPlace(BaseModel):
    name: str
    display_name: str | None = None
    country_code: str | None = None
    state: str | None = None
    city: str | None = None
    lat: float
    lng: float
    bbox: list[float] | None = None


# ── Search ──────────────────────────────────────────────────────────────────
SearchMode = Literal["country", "city", "multi_city"]
ProviderName = Literal["overpass", "google_places"]


class CityPick(BaseModel):
    name: str
    state: str | None = None
    country_code: str | None = None
    lat: float | None = None
    lng: float | None = None


class SearchCreate(BaseModel):
    mode: SearchMode = "city"
    provider: ProviderName = "overpass"
    country_code: str | None = Field(default=None, max_length=2)
    country: str | None = None
    state: str | None = None
    city: str | None = None
    cities: list[CityPick] = Field(default_factory=list)
    category: str | None = None
    keyword: str | None = Field(default=None, max_length=120)
    radius_km: float | None = Field(default=None, ge=1, le=50)
    min_rating: float | None = Field(default=None, ge=0, le=5)
    max_rating: float | None = Field(default=None, ge=0, le=5)
    min_reviews: int | None = Field(default=None, ge=0)
    max_reviews: int | None = Field(default=None, ge=0)
    website_filter: Literal["any", "no_website", "has_website", "possible", "unknown"] = "any"
    phone_required: bool = False
    business_status: Literal["any", "operational", "closed"] = "any"
    results_per_page: int = Field(default=25, ge=5, le=100)
    verify_websites: bool = False
    limit_cities: int = Field(default=8, ge=1, le=20)
    max_results_per_location: int | None = Field(default=None, ge=10, le=500)
    google_places_acknowledged: bool = False

    @field_validator("country_code")
    @classmethod
    def upper_country(cls, v: str | None) -> str | None:
        return v.upper() if v else v

    @field_validator("category", "keyword", "city", "state", "country")
    @classmethod
    def strip_text(cls, v: str | None) -> str | None:
        return v.strip() if isinstance(v, str) else v


class SearchLocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    country_code: str | None = None
    state: str | None = None
    lat: float | None = None
    lng: float | None = None
    radius_km: float | None = None
    status: str
    found_count: int
    new_count: int
    error: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None


class SearchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    mode: str
    provider: str
    country_code: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    category: str | None = None
    keyword: str | None = None
    verify_websites: bool
    status: str
    progress: int
    total_locations: int
    completed_locations: int
    total_found: int
    new_found: int
    duplicate_found: int
    no_website_found: int
    error: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    locations: list[SearchLocationOut] = []


# ── Business / Lead ─────────────────────────────────────────────────────────
class BusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    provider: str
    provider_place_id: str
    name: str
    category: str | None = None
    category_key: str | None = None
    country_code: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    address: str | None = None
    phone: str | None = None
    phone_e164: str | None = None
    website: str | None = None
    website_source: str | None = None
    google_maps_url: str | None = None
    rating: float | None = None
    review_count: int | None = None
    opening_hours: str | None = None
    business_status: str | None = None
    lat: float | None = None
    lng: float | None = None
    source_attribution: str | None = None
    created_at: datetime


class LeadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    user_id: str
    business_id: str
    status: str
    saved: bool
    website_status: str
    website_confidence: str | None = None
    website_note: str | None = None
    lead_score: int | None = None
    lead_category: str | None = None
    score_reasons: list[str] | None = None
    last_contacted_at: datetime | None = None
    converted_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    business: BusinessOut

    @field_validator("score_reasons", mode="before")
    @classmethod
    def parse_reasons(cls, v: Any) -> Any:
        if isinstance(v, str):
            import json

            try:
                return json.loads(v)
            except Exception:
                return [v]
        return v


class LeadListOut(BaseModel):
    items: list[LeadOut]
    total: int
    page: int
    page_size: int
    pages: int


class LeadUpdate(BaseModel):
    status: Literal["new", "contacted", "interested", "not_interested", "converted", "follow_up"] | None = None
    saved: bool | None = None
    website_status: Literal[
        "NO_WEBSITE_LISTED", "WEBSITE_FOUND", "POSSIBLE_WEBSITE", "WEBSITE_INACCESSIBLE", "UNKNOWN"
    ] | None = None
    website_note: str | None = Field(default=None, max_length=600)


class BulkLeadUpdate(BaseModel):
    lead_ids: list[str] = Field(min_length=1, max_length=500)
    status: Literal["new", "contacted", "interested", "not_interested", "converted", "follow_up"] | None = None
    saved: bool | None = None


class NoteCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    lead_id: str
    body: str
    created_at: datetime


class OutreachCreate(BaseModel):
    channel: Literal["whatsapp", "call", "email", "sms"]
    template: str | None = Field(default=None, max_length=80)
    message: str | None = Field(default=None, max_length=8000)
    status: Literal["sent_manual", "no_answer", "replied", "bounced", "scheduled"] = "sent_manual"
    notes: str | None = Field(default=None, max_length=4000)
    contacted_at: datetime | None = None


class OutreachOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    lead_id: str
    channel: str
    template: str | None = None
    message: str | None = None
    status: str
    notes: str | None = None
    contacted_at: datetime
    created_at: datetime


class FollowupCreate(BaseModel):
    due_at: datetime
    note: str | None = Field(default=None, max_length=2000)


class FollowupUpdate(BaseModel):
    due_at: datetime | None = None
    status: Literal["pending", "done", "cancelled"] | None = None
    note: str | None = Field(default=None, max_length=2000)


class FollowupOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    lead_id: str
    due_at: datetime
    status: str
    note: str | None = None
    created_at: datetime
    completed_at: datetime | None = None
    lead: LeadOut | None = None


class VerificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    business_id: str
    url: str | None = None
    source: str
    status_code: int | None = None
    result: str
    notes: str | None = None
    confidence: str
    checked_at: datetime


class WebsiteVerifyRequest(BaseModel):
    lead_ids: list[str] = Field(default_factory=list, max_length=100)
    second_stage: bool = False


# ── AI ──────────────────────────────────────────────────────────────────────
class OutreachAIRequest(BaseModel):
    channel: Literal["whatsapp", "email", "sms", "intro", "followup", "redesign"] = "whatsapp"
    tone: Literal["professional", "friendly", "conversational", "direct", "persuasive"] = "professional"
    language: str = Field(default="en", max_length=40)
    kind: Literal["initial", "followup", "redesign"] = "initial"


class AIResultOut(BaseModel):
    module: str
    cached: bool = False
    model: str | None = None
    data: Any
    fallback: bool = False
    warning: str | None = None


class AssistantMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)


class AssistantRequest(BaseModel):
    messages: list[AssistantMessage] = Field(min_length=1, max_length=30)
    language: str = "en"


class AssistantResponse(BaseModel):
    answer: str
    data: Any | None = None
    used_ai: bool = False
    warning: str | None = None


# ── Saved searches / import ─────────────────────────────────────────────────
class SavedSearchCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    params: dict[str, Any]


class SavedSearchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    params: dict[str, Any]
    created_at: datetime

    @model_validator(mode="before")
    @classmethod
    def map_orm_params(cls, data: Any) -> Any:
        if hasattr(data, "params_json"):
            import json

            return {
                "id": data.id,
                "name": data.name,
                "params": json.loads(data.params_json or "{}"),
                "created_at": data.created_at,
            }
        return data


class ImportResult(BaseModel):
    imported: int
    skipped: int
    errors: list[str] = []

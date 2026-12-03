from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..config import settings as app_settings
from ..database import get_db
from ..deps import ensure_user_settings, get_current_user
from ..models import User
from ..providers.registry import provider_catalog
from ..schemas import SettingsOut, SettingsUpdate

router = APIRouter(prefix="/settings", tags=["settings"])


def _serialize(row) -> SettingsOut:
    return SettingsOut(
        openai_model=row.openai_model,
        default_country_code=row.default_country_code,
        default_language=row.default_language,
        outreach_tone=row.outreach_tone,
        results_per_page=row.results_per_page,
        google_places_enabled=row.google_places_enabled,
        google_places_acknowledged=row.google_places_acknowledged,
        verify_by_default=row.verify_by_default,
        openai_configured=app_settings.openai_configured,
        google_places_configured=app_settings.google_places_configured,
        brave_configured=app_settings.brave_configured,
        provider_limits={
            "max_results_per_location": app_settings.max_results_per_location,
            "country_city_limit": app_settings.country_city_limit,
            "default_radius_km": app_settings.default_radius_km,
            "ai_rate_limit_per_hour": app_settings.ai_rate_limit_per_hour,
            "google_places_max_pages": app_settings.google_places_max_pages,
        },
    )


@router.get("", response_model=SettingsOut)
def get_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = ensure_user_settings(db, user)
    return _serialize(row)


@router.patch("", response_model=SettingsOut)
def update_settings(
    payload: SettingsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = ensure_user_settings(db, user)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(row, key, value)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.get("/providers")
def providers(user: User = Depends(get_current_user)):
    return {
        "providers": provider_catalog(),
        "notes": [
            "OpenStreetMap Overpass is free and keyless but shared and rate-limited.",
            "Google Places requires your own API key and may incur Google charges.",
            "OpenAI is optional; ChatGPT subscriptions do not include API credits.",
            "Supabase free-tier projects can pause when inactive.",
        ],
    }

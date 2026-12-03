from __future__ import annotations

from fastapi import APIRouter, Depends

from ..config import settings
from ..data.categories import CATEGORIES
from ..deps import get_current_user
from ..models import User
from ..providers.registry import provider_catalog

router = APIRouter(prefix="/meta", tags=["meta"])


@router.get("/categories")
def categories(user: User = Depends(get_current_user)):
    return CATEGORIES


@router.get("/providers")
def providers(user: User = Depends(get_current_user)):
    return provider_catalog()


@router.get("/statuses")
def statuses(user: User = Depends(get_current_user)):
    return {
        "website": [
            "NO_WEBSITE_LISTED",
            "WEBSITE_FOUND",
            "POSSIBLE_WEBSITE",
            "WEBSITE_INACCESSIBLE",
            "UNKNOWN",
        ],
        "lead": ["new", "contacted", "interested", "not_interested", "converted", "follow_up"],
        "score": ["HOT LEAD", "HIGH POTENTIAL", "MEDIUM POTENTIAL", "LOW POTENTIAL"],
    }


@router.get("/config")
def config(user: User = Depends(get_current_user)):
    return {
        "openai_configured": settings.openai_configured,
        "openai_model": settings.openai_model,
        "google_places_configured": settings.google_places_configured,
        "brave_configured": settings.brave_configured,
        "provider_limits": {
            "max_results_per_location": settings.max_results_per_location,
            "country_city_limit": settings.country_city_limit,
            "default_radius_km": settings.default_radius_km,
            "ai_rate_limit_per_hour": settings.ai_rate_limit_per_hour,
        },
        "providers": provider_catalog(),
    }


@router.get("/health")
def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "database": "sqlite" if settings.is_sqlite else "postgres",
        "openai_configured": settings.openai_configured,
        "google_places_configured": settings.google_places_configured,
        "brave_configured": settings.brave_configured,
    }

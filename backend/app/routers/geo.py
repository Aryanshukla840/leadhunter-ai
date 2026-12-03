from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Query

from ..deps import check_rate_limit, get_current_user
from ..models import User
from ..schemas import CityOut, CountryOut, ResolvedPlace, StateOut
from ..services import geo

router = APIRouter(prefix="/geo", tags=["geo"])


@router.get("/countries", response_model=list[CountryOut])
def list_countries(request: Request, user: User = Depends(get_current_user)):
    check_rate_limit(request, user, "geo", 120, 60)
    return geo.countries()


@router.get("/states", response_model=list[StateOut])
def list_states(
    request: Request,
    country_code: str = Query(min_length=2, max_length=2),
    user: User = Depends(get_current_user),
):
    check_rate_limit(request, user, "geo", 120, 60)
    return geo.states(country_code)


@router.get("/cities", response_model=list[CityOut])
def list_cities(
    request: Request,
    country_code: str | None = Query(default=None, min_length=2, max_length=2),
    state_code: str | None = None,
    q: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    user: User = Depends(get_current_user),
):
    check_rate_limit(request, user, "geo", 120, 60)
    return geo.cities(country_code=country_code, state_code=state_code, query=q, limit=limit)


@router.get("/resolve", response_model=ResolvedPlace)
async def resolve(
    request: Request,
    q: str = Query(min_length=2, max_length=200),
    country_code: str | None = None,
    user: User = Depends(get_current_user),
):
    check_rate_limit(request, user, "geo-resolve", 30, 60)
    place = await geo.resolve_place(q, country_code)
    if not place:
        raise HTTPException(status_code=404, detail="Location could not be resolved. Try a nearby city name.")
    return place

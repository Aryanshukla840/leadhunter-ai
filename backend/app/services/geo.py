from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Any

import geonamescache
import httpx

from ..config import settings

_DATA_DIR = Path(__file__).resolve().parent.parent / "data"

_gc = geonamescache.GeonamesCache()


@lru_cache
def _cities_raw() -> list[dict]:
    return list(_gc.get_cities().values())


@lru_cache
def _admin1() -> dict[tuple[str, str], str]:
    path = _DATA_DIR / "admin1.json"
    if not path.exists():
        return {}
    rows = json.loads(path.read_text(encoding="utf-8"))
    return {(r["country"], r["code"]): r["name"] for r in rows if r.get("country") and r.get("code")}


@lru_cache
def countries() -> list[dict[str, Any]]:
    raw = _gc.get_countries()
    out: list[dict[str, Any]] = []
    for code, data in raw.items():
        iso = (data.get("iso") or code or "").upper()
        if len(iso) != 2:
            continue
        out.append(
            {
                "code": iso,
                "name": data.get("name") or iso,
                "calling_code": data.get("phone"),
                "continent": data.get("continentcode"),
                "capital": data.get("capital"),
                "currency": data.get("currencycode") or data.get("currencyname"),
            }
        )
    if not any(c["code"] == "XK" for c in out):
        out.append(
            {
                "code": "XK",
                "name": "Kosovo",
                "calling_code": "383",
                "continent": "EU",
                "capital": "Pristina",
                "currency": "EUR",
            }
        )
    out.sort(key=lambda c: c["name"])
    return out


@lru_cache
def country_map() -> dict[str, dict[str, Any]]:
    return {c["code"]: c for c in countries()}


def country_name(code: str | None) -> str | None:
    if not code:
        return None
    return country_map().get(code.upper(), {}).get("name")


@lru_cache
def states(country_code: str) -> list[dict[str, str]]:
    code = (country_code or "").upper()
    names = _admin1()
    rows = [
        {"code": admin1, "name": name, "country_code": country}
        for (country, admin1), name in names.items()
        if country == code
    ]
    rows.sort(key=lambda r: r["name"])
    return rows


def city_state_name(country_code: str | None, admin1code: str | None) -> str | None:
    if not country_code or not admin1code:
        return None
    return _admin1().get((country_code.upper(), admin1code))


def cities(
    country_code: str | None = None,
    state_code: str | None = None,
    query: str | None = None,
    limit: int = 50,
) -> list[dict[str, Any]]:
    cc = (country_code or "").upper() or None
    q = (query or "").strip().lower()
    st = (state_code or "").strip()
    rows: list[dict[str, Any]] = []
    for city in _cities_raw():
        if cc and city.get("countrycode") != cc:
            continue
        if st and city.get("admin1code") != st:
            continue
        name = city.get("name") or ""
        if q and q not in name.lower():
            continue
        rows.append(
            {
                "name": name,
                "country_code": city.get("countrycode"),
                "state": city_state_name(city.get("countrycode"), city.get("admin1code")),
                "state_code": city.get("admin1code"),
                "lat": city.get("latitude"),
                "lng": city.get("longitude"),
                "population": city.get("population") or 0,
            }
        )
    rows.sort(key=lambda r: (r.get("population") or 0), reverse=True)
    return rows[: max(1, min(limit, 200))]


def top_cities(country_code: str, limit: int = 8) -> list[dict[str, Any]]:
    return cities(country_code=country_code, limit=limit)


def find_city(name: str, country_code: str | None = None, state_code: str | None = None) -> dict[str, Any] | None:
    target = (name or "").strip().lower()
    if not target:
        return None
    cc = (country_code or "").upper() or None
    exact: list[dict[str, Any]] = []
    starts: list[dict[str, Any]] = []
    for city in _cities_raw():
        if cc and city.get("countrycode") != cc:
            continue
        if state_code and city.get("admin1code") != state_code:
            continue
        cname = (city.get("name") or "").strip().lower()
        row = {
            "name": city.get("name"),
            "country_code": city.get("countrycode"),
            "state": city_state_name(city.get("countrycode"), city.get("admin1code")),
            "state_code": city.get("admin1code"),
            "lat": city.get("latitude"),
            "lng": city.get("longitude"),
            "population": city.get("population") or 0,
        }
        if cname == target:
            exact.append(row)
        elif cname.startswith(target):
            starts.append(row)
    pool = exact or starts
    if not pool:
        return None
    pool.sort(key=lambda r: (r.get("population") or 0), reverse=True)
    return pool[0]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


async def resolve_place(query: str, country_code: str | None = None) -> dict[str, Any] | None:
    """Resolve a free-text place using Photon (OSM), with an offline fallback."""
    text = (query or "").strip()
    if not text:
        return None
    try:
        async with httpx.AsyncClient(
            timeout=12.0, headers={"User-Agent": settings.user_agent}
        ) as client:
            response = await client.get(
                "https://photon.komoot.io/api/",
                params={"q": text, "limit": 5, "lang": "en"},
            )
        if response.status_code == 200:
            features = response.json().get("features") or []
            for feature in features:
                props = feature.get("properties") or {}
                coords = (feature.get("geometry") or {}).get("coordinates") or []
                cc = (props.get("countrycode") or "").upper()
                if country_code and cc and cc != country_code.upper():
                    continue
                if len(coords) < 2:
                    continue
                return {
                    "name": props.get("name") or text,
                    "display_name": ", ".join(
                        p for p in [props.get("name"), props.get("city"), props.get("state"), props.get("country")] if p
                    ),
                    "country_code": cc or country_code,
                    "state": props.get("state"),
                    "city": props.get("city") or props.get("locality"),
                    "lat": coords[1],
                    "lng": coords[0],
                    "bbox": props.get("extent"),
                }
    except (httpx.HTTPError, ValueError):
        pass

    fallback = find_city(text, country_code)
    if fallback:
        return {
            "name": fallback["name"],
            "display_name": ", ".join(
                p for p in [fallback["name"], fallback.get("state"), country_name(fallback.get("country_code"))] if p
            ),
            "country_code": fallback.get("country_code"),
            "state": fallback.get("state"),
            "city": fallback["name"],
            "lat": fallback.get("lat"),
            "lng": fallback.get("lng"),
            "bbox": None,
        }
    return None

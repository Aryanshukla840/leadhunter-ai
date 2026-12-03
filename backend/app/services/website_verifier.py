from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.parse import quote

import httpx
from bs4 import BeautifulSoup
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Business, Lead, WebsiteVerification
from ..url_safety import (
    UnsafeURLError,
    is_social_or_directory,
    safe_redirect_target,
    validate_url,
)

log = logging.getLogger("leadhunter.website")

_PARKED_MARKERS = (
    "domain is for sale",
    "buy this domain",
    "this domain is parked",
    "domain parking",
    "website coming soon",
    "under construction",
)


@dataclass
class VerificationResult:
    result: str
    url: str | None
    status_code: int | None
    notes: str
    confidence: str
    title: str | None = None


async def check_url(url: str) -> VerificationResult:
    if is_social_or_directory(url):
        return VerificationResult(
            result="POSSIBLE_WEBSITE",
            url=url,
            status_code=None,
            notes="Listed URL is a social media, directory, or website-builder page, not a verified official website.",
            confidence="medium",
        )
    try:
        validated = validate_url(url)
    except UnsafeURLError as exc:
        return VerificationResult(
            result="WEBSITE_INACCESSIBLE",
            url=url,
            status_code=None,
            notes=f"URL could not be safely verified: {exc}",
            confidence="low",
        )

    current = validated.url
    chain: list[str] = []
    headers = {
        "User-Agent": settings.user_agent,
        "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en;q=0.8",
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.website_verify_timeout,
            follow_redirects=False,
            headers=headers,
        ) as client:
            for _ in range(6):
                # Re-validate every hop to prevent redirect-based SSRF.
                validate_url(current)
                chain.append(current)
                async with client.stream("GET", current) as response:
                    status = response.status_code
                    if status in {301, 302, 303, 307, 308}:
                        location = response.headers.get("location")
                        if not location:
                            return VerificationResult(
                                "WEBSITE_INACCESSIBLE", current, status, "Redirect without a Location header.", "low"
                            )
                        current = safe_redirect_target(current, location)
                        continue

                    body = b""
                    async for chunk in response.aiter_bytes():
                        body += chunk
                        if len(body) >= settings.website_verify_max_bytes:
                            break
                    title = None
                    text = ""
                    if body:
                        try:
                            soup = BeautifulSoup(body, "html.parser")
                            title = (soup.title.string or "").strip()[:200] if soup.title else None
                            text = soup.get_text(" ", strip=True).lower()[:4000]
                        except Exception:
                            pass

                    final_note = f"HTTP {status} after {len(chain)} hop(s)."
                    if title:
                        final_note += f" Page title: {title!r}."
                    if status >= 400:
                        return VerificationResult(
                            "WEBSITE_INACCESSIBLE",
                            current,
                            status,
                            final_note + " The listed website did not respond successfully.",
                            "high",
                            title,
                        )
                    if any(marker in text for marker in _PARKED_MARKERS):
                        return VerificationResult(
                            "POSSIBLE_WEBSITE",
                            current,
                            status,
                            final_note + " Page appears to be parked or under construction.",
                            "medium",
                            title,
                        )
                    return VerificationResult(
                        "WEBSITE_FOUND",
                        current,
                        status,
                        final_note + " Website responded successfully.",
                        "high",
                        title,
                    )
            return VerificationResult(
                "WEBSITE_INACCESSIBLE",
                current,
                None,
                "Too many redirects (more than 6).",
                "low",
            )
    except httpx.TimeoutException:
        return VerificationResult(
            "WEBSITE_INACCESSIBLE", current, None, "Website request timed out.", "medium"
        )
    except (httpx.HTTPError, UnsafeURLError, ValueError) as exc:
        return VerificationResult(
            "WEBSITE_INACCESSIBLE", current, None, f"Website request failed: {exc}", "medium"
        )


async def search_possible_website(business: Business) -> tuple[str | None, str]:
    """Optional second-stage search. Only runs when BRAVE_SEARCH_API_KEY is set."""
    if not settings.brave_search_api_key:
        return None, "Second-stage website search is not configured (BRAVE_SEARCH_API_KEY missing)."
    location = ", ".join(p for p in [business.city, business.state, business.country] if p)
    query = f'"{business.name}" {location} official website'
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                "https://api.search.brave.com/res/v1/web/search",
                params={"q": query, "count": 8},
                headers={
                    "Accept": "application/json",
                    "X-Subscription-Token": settings.brave_search_api_key,
                },
            )
        if response.status_code != 200:
            return None, f"Search provider returned HTTP {response.status_code}."
        results = ((response.json().get("web") or {}).get("results")) or []
        for item in results:
            url = item.get("url")
            if not url or is_social_or_directory(url):
                continue
            return url, "A possible official website was found by search. It is not confirmed as official."
        return None, "No plausible official website was found by search."
    except (httpx.HTTPError, ValueError) as exc:
        return None, f"Second-stage search failed: {exc}"


async def verify_business(
    db: Session,
    business: Business,
    user_id: str,
    second_stage: bool = False,
) -> VerificationResult:
    if business.website:
        result = await check_url(business.website)
    else:
        result = VerificationResult(
            result="NO_WEBSITE_LISTED",
            url=None,
            status_code=None,
            notes=(
                f"No website is listed by {business.provider}. This does not prove the business "
                "has no website anywhere else."
            ),
            confidence="medium",
        )
        if second_stage:
            candidate, note = await search_possible_website(business)
            if candidate:
                result = VerificationResult(
                    result="POSSIBLE_WEBSITE",
                    url=candidate,
                    status_code=None,
                    notes=note,
                    confidence="low",
                )
            else:
                result.notes += " " + note

    verification = WebsiteVerification(
        business_id=business.id,
        user_id=user_id,
        url=result.url,
        source=business.provider,
        status_code=result.status_code,
        result=result.result,
        notes=result.notes,
        confidence=result.confidence,
        checked_at=datetime.now(timezone.utc),
    )
    db.add(verification)
    return result


def apply_verification(db: Session, lead: Lead, business: Business, result: VerificationResult) -> None:
    lead.website_status = result.result
    lead.website_confidence = result.confidence
    lead.website_note = result.notes[:590]
    if result.result in {"WEBSITE_FOUND", "POSSIBLE_WEBSITE"} and result.url and not business.website:
        business.website = result.url
        business.website_source = "second_stage_search" if result.result == "POSSIBLE_WEBSITE" else "verified"
    db.add(lead)
    db.add(business)
    db.commit()


def brave_configured() -> bool:
    return bool(settings.brave_search_api_key)

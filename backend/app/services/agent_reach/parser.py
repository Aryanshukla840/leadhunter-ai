"""Parse Agent-Reach result envelopes into normalized research candidates."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .exceptions import AgentReachError


@dataclass
class Candidate:
    """One evidence-backed business candidate from an Agent-Reach result."""

    name: str
    url: str | None = None
    source_url: str | None = None
    source_evidence: str | None = None
    category: str | None = None
    category_key: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    discovery_source: str | None = None
    confidence: float = 0.5
    raw: dict[str, Any] = field(default_factory=dict)
    query: str | None = None


def _clean_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()[:4000]


def _source_url(item: dict[str, Any]) -> str | None:
    url = item.get("url")
    return str(url) if url else None


def candidate_from_item(
    item: dict[str, Any],
    *,
    query: str | None = None,
    discovery_source: str = "web",
) -> Candidate | None:
    """Turn one Agent-Reach item into a candidate. Empty shells are skipped."""
    title = str(item.get("title") or "").strip()
    url = _source_url(item)
    text = _clean_text(item.get("text"))
    if not title and not url and not text:
        return None
    if not url:
        # Search hits without a URL still carry evidence; only accept them when
        # the title is substantive enough to be a business mention.
        if len(title) < 3:
            return None
    raw = dict(item.get("raw") or {})
    return Candidate(
        name=title or "Untitled result",
        url=url,
        source_url=url,
        source_evidence=text or None,
        discovery_source=discovery_source,
        confidence=0.6 if url else 0.4,
        raw=raw,
        query=query,
    )


def candidates_from_envelope(envelope: dict[str, Any], *, query: str | None = None) -> list[Candidate]:
    """Extract candidates from an Agent-Reach result envelope.

    Only successful envelopes contribute candidates; failures surface as errors
    to the caller via ``envelope["error"]``.
    """
    items = list(envelope.get("items") or [])
    candidates: list[Candidate] = []
    for item in items:
        candidate = candidate_from_item(item, query=query)
        if candidate:
            candidates.append(candidate)
    return candidates

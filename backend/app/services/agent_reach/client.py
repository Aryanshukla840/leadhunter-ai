"""Controlled client wrapper around the Agent-Reach runtime.

The integration talks to Agent-Reach through its supported runtime entry point
(``agent_reach.runtime.dispatch.run_action``), the same code path the
``agent-reach`` CLI uses. No shell commands are executed and no arbitrary
arguments are accepted: params are validated by the dispatcher against the
declared action schema before any backend runs.

Supported usage pattern (mirrors the documented CLI):

    agent-reach web search "<query>" --limit 5
    agent-reach web read "<url>"
    agent-reach reddit search "<query>" --limit 5
    agent-reach github search "<query>" --limit 5

This module only forwards validated params and maps the unified error codes
onto :class:`AgentReachError`.
"""

from __future__ import annotations

from typing import Any

from ...config import settings
from .exceptions import AgentReachError, agent_reach_error_from_code


def _load_channel_classes() -> dict[str, Any]:
    from agent_reach.channels import (
        BilibiliChannel,
        BossChannel,
        FacebookChannel,
        GitHubChannel,
        InstagramChannel,
        LinkedInChannel,
        RedditChannel,
        TwitterChannel,
        V2EXChannel,
        WebChannel,
        XiaoHongShuChannel,
        XiaoyuzhouChannel,
        XueqiuChannel,
        YouTubeChannel,
    )

    return {
        "web": WebChannel,
        "bilibili": BilibiliChannel,
        "boss": BossChannel,
        "facebook": FacebookChannel,
        "github": GitHubChannel,
        "instagram": InstagramChannel,
        "linkedin": LinkedInChannel,
        "reddit": RedditChannel,
        "twitter": TwitterChannel,
        "v2ex": V2EXChannel,
        "xiaohongshu": XiaoHongShuChannel,
        "xiaoyuzhou": XiaoyuzhouChannel,
        "xueqiu": XueqiuChannel,
        "youtube": YouTubeChannel,
    }


def channel_class(name: str) -> Any | None:
    """Return the Agent-Reach channel class for a channel name, or None."""
    key = (name or "").strip().lower()
    if not key:
        return None
    try:
        return _load_channel_classes().get(key)
    except Exception:  # noqa: BLE001 - agent-reach may not be installed in this env
        return None


def _channel_instance(name: str):
    cls = channel_class(name)
    if cls is None:
        raise AgentReachError("BAD_INPUT", f"Unsupported Agent Reach channel: {name or '(empty)'}")
    return cls()


class AgentReachClient:
    """Thin, controlled wrapper around the Agent-Reach unified dispatcher."""

    def __init__(
        self,
        timeout_seconds: float | None = None,
        max_results_per_query: int = 5,
    ) -> None:
        self.timeout_seconds = float(timeout_seconds or settings.agent_reach_timeout_seconds)
        self.max_results_per_query = int(max_results_per_query or settings.agent_reach_max_results_per_query)

    # ── low level ───────────────────────────────────────────────────────────
    def run(
        self,
        channel: str,
        action: str,
        params: dict[str, Any],
        timeout: float | None = None,
    ) -> dict[str, Any]:
        """Run one unified Agent-Reach action and return the raw result envelope."""
        try:
            from agent_reach.runtime.dispatch import run_action
        except Exception as exc:  # noqa: BLE001 - surface as NEED_SETUP
            raise AgentReachError(
                "NEED_SETUP",
                f"Agent Reach runtime is not available: {exc}",
                hint="Install the agent-reach package from the Agent-Reach GitHub repository and retry.",
            ) from exc

        channel_name = (channel or "").strip().lower()
        action_name = (action or "").strip().lower()
        resolved_timeout = float(timeout or self.timeout_seconds)
        try:
            return dict(
                run_action(
                    _channel_instance(channel_name),
                    action_name,
                    params,
                    timeout=resolved_timeout,
                )
            )
        except AgentReachError:
            raise
        except Exception as exc:  # noqa: BLE001 - never leak raw upstream errors
            raise AgentReachError(
                "UPSTREAM_BROKEN",
                f"Agent Reach action '{action_name}' on channel '{channel_name}' failed: {exc}",
                hint="The Agent Reach research channel reported a failure. Check the workspace setup.",
                action=action_name,
            ) from exc

    # ── convenience actions ─────────────────────────────────────────────────
    def search_public_web(self, query: str, limit: int | None = None) -> dict[str, Any]:
        """Web search through Agent-Reach (Exa semantic search with fallback read paths)."""
        return self.run(
            "web",
            "search",
            {"query": query, "limit": int(limit or self.max_results_per_query)},
            timeout=self.timeout_seconds,
        )

    def read_public_url(self, url: str, timeout: float | None = None) -> dict[str, Any]:
        """Read a public web page through Agent-Reach (Jina Reader with Exa fallback)."""
        return self.run(
            "web",
            "read",
            {"target": url},
            timeout=float(timeout or self.timeout_seconds),
        )

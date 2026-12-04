"""Error types for the Agent-Reach integration layer.

Wraps Agent-Reach's unified error codes (NEED_SETUP, NEED_LOGIN, UPSTREAM_BROKEN,
TIMEOUT, RATE_LIMITED, NOT_FOUND, BAD_INPUT, PLATFORM_BLOCKED, BUSY) into a single
exception type used by the LeadHunter backend services and API layer.
"""

from __future__ import annotations


class AgentReachError(RuntimeError):
    """A failure raised by an Agent-Reach research operation."""

    def __init__(
        self,
        code: str,
        message: str,
        hint: str | None = None,
        backend: str | None = None,
        action: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.hint = hint
        self.backend = backend
        self.action = action


def agent_reach_error_from_code(
    code: str,
    message: str,
    hint: str | None = None,
    backend: str | None = None,
    action: str | None = None,
) -> AgentReachError:
    """Build an AgentReachError, normalizing the Agent-Reach error code vocabulary."""
    normalized = str(code or "UPSTREAM_BROKEN").strip().upper()
    known = {
        "NEED_SETUP",
        "NEED_LOGIN",
        "UPSTREAM_BROKEN",
        "TIMEOUT",
        "RATE_LIMITED",
        "NOT_FOUND",
        "BAD_INPUT",
        "PLATFORM_BLOCKED",
        "BUSY",
    }
    if normalized not in known:
        normalized = "UPSTREAM_BROKEN"
    return AgentReachError(
        code=normalized,
        message=message or f"Agent Reach reported {normalized}",
        hint=hint or None,
        backend=backend,
        action=action,
    )

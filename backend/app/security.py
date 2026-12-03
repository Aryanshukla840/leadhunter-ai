from __future__ import annotations

import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt
import phonenumbers

from .config import settings


# ── Passwords ───────────────────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ── JWT ─────────────────────────────────────────────────────────────────────
def create_access_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.access_token_minutes)).timestamp()),
        "iss": "leadhunter-ai",
    }
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def decode_local_token(token: str) -> str | None:
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
        return str(payload.get("sub") or "") or None
    except jwt.PyJWTError:
        return None


def decode_supabase_token(token: str) -> dict[str, Any] | None:
    if not settings.supabase_jwt_secret:
        return None
    try:
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"verify_aud": True},
        )
    except jwt.PyJWTError:
        return None


# ── Rate limiting ───────────────────────────────────────────────────────────
class SlidingWindowLimiter:
    """In-process limiter. Use Redis for multi-worker deployments."""

    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: int = 60) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._events.setdefault(key, deque())
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def count(self, key: str, window_seconds: int = 3600) -> int:
        cutoff = time.monotonic() - window_seconds
        with self._lock:
            bucket = self._events.get(key, deque())
            return sum(1 for t in bucket if t >= cutoff)


limiter = SlidingWindowLimiter()


# ── Phone handling ──────────────────────────────────────────────────────────
def normalize_phone(raw: str | None, country_code: str | None = None) -> str | None:
    if not raw:
        return None
    candidate = raw.strip()
    if not candidate:
        return None
    region = (country_code or "").upper() or None
    try:
        parsed = phonenumbers.parse(candidate, region)
    except phonenumbers.NumberParseException:
        # Try a few common separators before giving up.
        cleaned = candidate.replace("(", "").replace(")", "").replace("-", " ").replace(".", " ")
        try:
            parsed = phonenumbers.parse(cleaned, region)
        except phonenumbers.NumberParseException:
            return None
    if not phonenumbers.is_possible_number(parsed) or not phonenumbers.is_valid_number(parsed):
        return None
    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


def whatsapp_url(phone_e164: str | None, message: str | None = None) -> str | None:
    if not phone_e164:
        return None
    digits = phone_e164.lstrip("+")
    if not digits.isdigit():
        return None
    base = f"https://wa.me/{digits}"
    if message:
        from urllib.parse import quote

        base += f"?text={quote(message[:1800])}"
    return base


# ── Export safety ───────────────────────────────────────────────────────────
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def csv_safe(value: Any) -> Any:
    if isinstance(value, str) and value.startswith(_FORMULA_PREFIXES):
        return "'" + value
    return value

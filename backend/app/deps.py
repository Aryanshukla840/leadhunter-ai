from __future__ import annotations

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import Lead, User, UserSettings
from .security import decode_local_token, decode_supabase_token, limiter


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def extract_token(request: Request) -> str | None:
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
        if token:
            return token
    return request.cookies.get(settings.cookie_name)


def ensure_user_settings(db: Session, user: User) -> UserSettings:
    row = db.get(UserSettings, user.id)
    if row is None:
        row = UserSettings(user_id=user.id)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = extract_token(request)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    user: User | None = None
    local_id = decode_local_token(token)
    if local_id:
        user = db.get(User, local_id)
    if user is None and settings.auth_mode in {"supabase", "both"}:
        payload = decode_supabase_token(token)
        if payload:
            sub = str(payload.get("sub") or "")
            email = str(payload.get("email") or "")
            if sub:
                user = db.get(User, sub)
                if user is None:
                    user = User(
                        id=sub,
                        email=email or f"{sub}@supabase.local",
                        full_name=(payload.get("user_metadata") or {}).get("full_name"),
                        auth_provider="supabase",
                    )
                    db.add(user)
                    db.commit()
                    db.refresh(user)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    ensure_user_settings(db, user)
    return user


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    try:
        return get_current_user(request, db)
    except HTTPException:
        return None


def check_rate_limit(request: Request, user: User | None, scope: str, limit: int, window: int = 60) -> None:
    key = f"{scope}:{user.id if user else client_ip(request)}"
    allowed, retry_after = limiter.allow(key, limit, window)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please slow down.",
            headers={"Retry-After": str(retry_after)},
        )


def lead_or_404(db: Session, lead_id: str, user_id: str) -> Lead:
    lead = db.scalar(select(Lead).where(Lead.id == lead_id, Lead.user_id == user_id))
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import check_rate_limit, ensure_user_settings, get_current_user
from ..models import User, UserSettings
from ..schemas import AuthOut, LoginIn, SignupIn, UserOut
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.access_token_minutes * 60,
        path="/",
    )


@router.post("/signup", response_model=AuthOut)
def signup(payload: SignupIn, request: Request, response: Response, db: Session = Depends(get_db)):
    check_rate_limit(request, None, "signup", 10, 60)
    email = payload.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=(payload.full_name or "").strip() or None,
        auth_provider="local",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    db.add(UserSettings(user_id=user.id))
    db.commit()
    token = create_access_token(user.id)
    _set_cookie(response, token)
    return AuthOut(user=UserOut.model_validate(user), token=token)


@router.post("/login", response_model=AuthOut)
def login(payload: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    check_rate_limit(request, None, "login", 20, 60)
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    ensure_user_settings(db, user)
    token = create_access_token(user.id)
    _set_cookie(response, token)
    return AuthOut(user=UserOut.model_validate(user), token=token)


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(settings.cookie_name, path="/")
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


class ProfileUpdate(BaseModel):
    full_name: str | None = None


@router.patch("/me", response_model=UserOut)
def update_me(payload: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()[:160] or None
        db.add(user)
        db.commit()
        db.refresh(user)
    return UserOut.model_validate(user)


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


@router.post("/password")
def change_password(
    payload: PasswordChange,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.auth_provider != "local":
        raise HTTPException(status_code=400, detail="Password changes are managed by your auth provider.")
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    user.password_hash = hash_password(payload.new_password)
    db.add(user)
    db.commit()
    return {"ok": True}


class SupabaseLogin(BaseModel):
    access_token: str


@router.post("/supabase", response_model=AuthOut)
def supabase_login(payload: SupabaseLogin, response: Response, db: Session = Depends(get_db)):
    from ..security import decode_supabase_token

    data = decode_supabase_token(payload.access_token)
    if not data:
        raise HTTPException(status_code=401, detail="Invalid Supabase token.")
    sub = str(data.get("sub") or "")
    email = str(data.get("email") or "")
    if not sub:
        raise HTTPException(status_code=401, detail="Supabase token has no subject.")
    user = db.get(User, sub)
    if user is None:
        user = User(
            id=sub,
            email=email or f"{sub}@supabase.local",
            full_name=(data.get("user_metadata") or {}).get("full_name"),
            auth_provider="supabase",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    ensure_user_settings(db, user)
    token = create_access_token(user.id)
    _set_cookie(response, token)
    return AuthOut(user=UserOut.model_validate(user), token=token)

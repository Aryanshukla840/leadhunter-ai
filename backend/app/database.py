from __future__ import annotations

from collections.abc import Generator
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit, urlunsplit

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


def _normalize_supabase_url(url: str) -> str:
    """Use Supabase's IPv4 session pooler when a direct URL is IPv6-only.

    Render's free runtime does not provide IPv6 egress, while Supabase's
    direct database hostname may resolve only to IPv6. The session pooler is
    IPv4-reachable and keeps the same database and password.
    """
    parsed = urlsplit(url)
    hostname = parsed.hostname or ""
    suffix = ".supabase.co"
    if not (hostname.startswith("db.") and hostname.endswith(suffix)):
        return url

    project_ref = hostname[3 : -len(suffix)]
    if not project_ref:
        return url

    username = parsed.username or "postgres"
    if username == "postgres":
        username = f"postgres.{project_ref}"
    password = parsed.password
    auth = quote(username, safe="")
    if password is not None:
        auth += ":" + quote(unquote(password), safe="")
    # Supabase pooler hostnames include an infrastructure index.  The project
    # is currently assigned to the Singapore `aws-1` pooler; unlike the direct
    # `db.<ref>.supabase.co` hostname, this endpoint is reachable from Render's
    # IPv4-only free runtime.
    pooler_host = "aws-1-ap-southeast-1.pooler.supabase.com"
    netloc = auth + "@" + pooler_host
    return urlunsplit((parsed.scheme, netloc, parsed.path or "/postgres", parsed.query, parsed.fragment))


def _make_engine():
    url = _normalize_supabase_url(settings.database_url)
    kwargs: dict = {"pool_pre_ping": True, "future": True}
    if url.startswith("sqlite"):
        path = url.replace("sqlite:///", "", 1)
        if path and not path.startswith(":memory:"):
            Path(path).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        kwargs["pool_size"] = 5
        kwargs["max_overflow"] = 10
    return create_engine(url, **kwargs)


engine = _make_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    # Import models so metadata is populated before create_all.
    from . import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

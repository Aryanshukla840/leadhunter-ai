from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .database import init_db
from .deps import client_ip
from .routers import ai, agent_reach, auth, dashboard, exports, followups, geo, leads, meta, search, settings as settings_router
from .security import limiter
from .services.discovery import recover_interrupted_searches
from .services.agent_reach.discovery import recover_interrupted_jobs

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
log = logging.getLogger("leadhunter")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    recover_interrupted_searches()
    recover_interrupted_jobs()
    log.info(
        "LeadHunter AI started | db=%s | openai=%s | google_places=%s",
        "sqlite" if settings.is_sqlite else "postgres",
        settings.openai_configured,
        settings.google_places_configured,
    )
    yield


app = FastAPI(
    title="LeadHunter AI API",
    version="1.0.0",
    description="Global business discovery, website opportunity detection, CRM, and outreach.",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Total-Count"],
)


@app.middleware("http")
async def security_and_rate_limit(request: Request, call_next):
    # CSRF: browsers send Origin on cross-origin unsafe requests. Reject unknown origins.
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        if origin and origin.rstrip("/") not in settings.frontend_origins_list:
            return JSONResponse(status_code=403, content={"detail": "Origin not allowed"})

    # General per-IP limit (auth/AI routes add tighter per-user limits).
    if request.url.path.startswith(settings.api_prefix) and request.method != "OPTIONS":
        allowed, retry_after = limiter.allow(
            f"general:{client_ip(request)}", settings.general_rate_limit_per_minute, 60
        )
        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please slow down."},
                headers={"Retry-After": str(retry_after)},
            )

    started = time.perf_counter()
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "geolocation=(self)")
    elapsed = (time.perf_counter() - started) * 1000
    if request.url.path.startswith(settings.api_prefix):
        log.info("%s %s -> %s (%.0fms)", request.method, request.url.path, response.status_code, elapsed)
    return response


for router in [
    auth.router,
    meta.router,
    geo.router,
    search.router,
    leads.router,
    followups.router,
    dashboard.router,
    exports.router,
    ai.router,
    settings_router.router,
    agent_reach.router,
]:
    app.include_router(router, prefix=settings.api_prefix)


@app.get("/")
def root():
    return {
        "name": settings.app_name,
        "version": "1.0.0",
        "docs": "/api/docs",
        "health": "/api/meta/health",
    }


@app.get("/health")
def health():
    return {"status": "ok"}

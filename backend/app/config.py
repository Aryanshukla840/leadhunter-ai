from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "LeadHunter AI"
    api_prefix: str = "/api"
    secret_key: str = "dev-only-change-me-please-use-a-long-random-secret"
    access_token_minutes: int = 60 * 24 * 7
    cookie_name: str = "lh_token"
    cookie_secure: bool = False

    database_url: str = f"sqlite:///{BASE_DIR / 'data' / 'leadhunter.db'}"
    frontend_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    auth_mode: str = "local"  # local | supabase | both
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    overpass_endpoints: str = (
        "https://overpass-api.de/api/interpreter,"
        "https://overpass.kumi.systems/api/interpreter,"
        "https://overpass.private.coffee/api/interpreter,"
        "https://overpass.osm.ch/api/interpreter"
    )
    overpass_timeout: int = 45
    overpass_read_timeout: float = 35.0
    overpass_max_attempts: int = 4
    max_results_per_location: int = 250
    country_city_limit: int = 8
    default_radius_km: float = 10.0
    user_agent: str = "LeadHunterAI/1.0 (+https://github.com/leadhunter-ai)"

    google_places_api_key: str = ""
    google_places_max_pages: int = 3
    brave_search_api_key: str = ""

    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    ai_rate_limit_per_hour: int = 40
    ai_timeout_seconds: float = 45.0

    website_verify_timeout: float = 8.0
    website_verify_max_bytes: int = 250_000
    general_rate_limit_per_minute: int = 240

    # ── Agent Reach research engine integration ─────────────────────────────
    agent_reach_enabled: bool = True
    agent_reach_channels: str = "web"
    agent_reach_timeout_seconds: float = 45.0
    agent_reach_max_results_per_query: int = 5
    agent_reach_max_concurrency: int = 2
    agent_reach_max_research_reads: int = 3
    agent_reach_job_timeout_seconds: float = 1800.0
    agent_reach_queries_per_job: int = 3

    @property
    def frontend_origins_list(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.frontend_origins.split(",") if o.strip()]
        # The production UI is served by the free Cloudflare Workers deployment.
        # Keep this explicit because credentials are enabled and wildcard CORS
        # origins are not permitted in that mode.
        for production_origin in (
            "https://leadhunter-ai.aryanshukla840.workers.dev",
            "https://leadhunter-ai.pages.dev",
        ):
            if production_origin not in origins:
                origins.append(production_origin)
        return origins

    @property
    def overpass_endpoint_list(self) -> list[str]:
        return [e.strip() for e in self.overpass_endpoints.split(",") if e.strip()]

    @property
    def openai_configured(self) -> bool:
        return bool(self.openai_api_key.strip())

    @property
    def google_places_configured(self) -> bool:
        return bool(self.google_places_api_key.strip())

    @property
    def brave_configured(self) -> bool:
        return bool(self.brave_search_api_key.strip())

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

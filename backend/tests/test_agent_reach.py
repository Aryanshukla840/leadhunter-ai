from __future__ import annotations

import asyncio
import time

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.agent_reach.client import channel_class
from app.services.agent_reach.discovery import _tasks


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        r = c.post("/api/auth/login", json={"email": "agentreach@example.com", "password": "password123"})
        if r.status_code != 200:
            r = c.post(
                "/api/auth/signup",
                json={"email": "agentreach@example.com", "password": "password123", "full_name": "AR Tester"},
            )
            assert r.status_code == 200, r.text
        yield c


def test_agent_reach_package_importable():
    assert channel_class("web") is not None
    assert channel_class("github") is not None
    assert channel_class("nonexistent_channel") is None


def test_agent_reach_job_validation(client):
    r = client.post("/api/agent-reach/jobs", json={"country": "United States", "num_queries": 1})
    assert r.status_code == 400


def test_agent_reach_lifecycle_filters_export_transfer_and_assistant(client, monkeypatch):
    async def fake_run_action(_client, channel, action, params):
        if action == "search":
            return {
                "ok": True,
                "channel": "web",
                "backend": "exa",
                "items": [
                    {
                        "title": "Bright Smile Dental Clinic",
                        "url": "https://example.org/bright-smile",
                        "text": "Dental care in Austin. Call +1 512 555 0199 or email hello@brightsmile.example.",
                    },
                    {
                        "title": "=cmd|'/C calc'!A0 NoSite Bakery",
                        "url": "https://facebook.com/nositebakery",
                        "text": "Fresh bread daily in Austin. Phone +1 512 555 0188.",
                    },
                ],
            }
        return {
            "ok": True,
            "channel": "web",
            "backend": "jina",
            "items": [
                {
                    "title": "Bright Smile Dental Clinic",
                    "url": params.get("target"),
                    "text": "Bright Smile Dental Clinic Austin TX +1 512 555 0199 hello@brightsmile.example",
                }
            ],
        }

    async def fake_verify(url):
        if not url:
            return "NO_WEBSITE_LISTED", None, "No URL"
        if "facebook.com" in url:
            return "POSSIBLE_WEBSITE", "medium", "Social profile"
        return "WEBSITE_FOUND", "high", "HTTP 200"

    monkeypatch.setattr("app.services.agent_reach.discovery._run_action", fake_run_action)
    monkeypatch.setattr("app.services.agent_reach.discovery._verify_website", fake_verify)

    # Create job
    r = client.post(
        "/api/agent-reach/jobs",
        json={"country": "United States", "country_code": "US", "city": "Austin", "category": "Dental clinics", "num_queries": 1},
    )
    assert r.status_code == 201, r.text
    job_id = r.json()["id"]

    # Wait briefly for background asyncio task to finish
    for _ in range(40):
        detail = client.get(f"/api/agent-reach/jobs/{job_id}").json()
        if detail["status"] in {"completed", "failed"}:
            break
        time.sleep(0.05)

    assert detail["status"] == "completed", detail
    assert detail["progress"] == 100
    assert detail["leads_found"] == 2
    assert len(detail["leads"]) == 2
    assert len(detail["sources"]) >= 2
    assert len(detail["research_history"]) >= 1
    assert len(detail["job_logs"]) >= 2

    # Ensure leads are isolated from main CRM before transfer
    crm_before = client.get("/api/leads", params={"q": "Bright Smile Dental Clinic"}).json()
    assert crm_before["total"] == 0

    # List leads with X-Total-Count & sorting
    leads_resp = client.get("/api/agent-reach/leads", params={"sort": "score_desc", "page": 1, "page_size": 10})
    assert leads_resp.status_code == 200
    assert int(leads_resp.headers["X-Total-Count"]) >= 2
    leads = leads_resp.json()
    assert all(l["lead_score"] is not None for l in leads)

    bright = next(l for l in leads if l["business_name"] == "Bright Smile Dental Clinic")
    bakery = next(l for l in leads if "NoSite Bakery" in l["business_name"])

    # Manual re-verify website
    verify_resp = client.post(f"/api/agent-reach/leads/{bright['id']}/verify")
    assert verify_resp.status_code == 200
    assert verify_resp.json()["lead"]["website_status"] == "WEBSITE_FOUND"

    # CSV export includes formula-injection protection
    exp = client.get("/api/agent-reach/leads/export")
    assert exp.status_code == 200
    assert "text/csv" in exp.headers["content-type"]
    csv_text = exp.content.decode("utf-8-sig")
    assert "'=cmd" in csv_text

    # Single transfer + duplicate protection
    t1 = client.post(f"/api/agent-reach/leads/{bright['id']}/transfer").json()
    assert t1["transferred"] is True
    assert t1["duplicate"] is False

    t2 = client.post(f"/api/agent-reach/leads/{bright['id']}/transfer").json()
    assert t2["duplicate"] is True

    # Bulk transfer handles remaining lead + already transferred duplicate
    bulk = client.post("/api/agent-reach/leads/bulk-transfer", json={"lead_ids": [bright["id"], bakery["id"]]}).json()
    assert bulk["transferred_count"] == 1
    assert bulk["duplicate_count"] == 1

    # Main CRM now contains transferred leads
    crm_after = client.get("/api/leads", params={"q": "Bright Smile Dental Clinic"}).json()
    assert crm_after["total"] == 1

    # Dashboard reflects discovered + transferred counts
    dash = client.get("/api/agent-reach/dashboard").json()
    assert dash["total_discovered"] >= 2
    assert dash["transfers_to_crm"] >= 2

    # Assistant routes queries over real workspace data
    a1 = client.post("/api/agent-reach/assistant", json={"messages": [{"role": "user", "content": "Show top prospects"}]}).json()
    assert "list_top_prospects" in a1["tool_calls_executed"]
    assert len(a1["data"]["leads"]) >= 2

    a2 = client.post("/api/agent-reach/assistant", json={"messages": [{"role": "user", "content": "Show active jobs"}]}).json()
    assert "list_recent_jobs" in a2["tool_calls_executed"]


def test_agent_reach_cancel_and_retry(client, monkeypatch):
    async def slow_action(_client, channel, action, params):
        await asyncio.sleep(0.2)
        return {"ok": True, "channel": "web", "backend": "exa", "items": []}

    monkeypatch.setattr("app.services.agent_reach.discovery._run_action", slow_action)

    r = client.post(
        "/api/agent-reach/jobs",
        json={"country": "Canada", "city": "Toronto", "category": "Auto garages", "num_queries": 1},
    )
    assert r.status_code == 201
    job_id = r.json()["id"]

    cancelled = client.post(f"/api/agent-reach/jobs/{job_id}/cancel")
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    retried = client.post(f"/api/agent-reach/jobs/{job_id}/retry")
    assert retried.status_code == 200
    assert retried.json()["status"] in {"queued", "running", "completed"}

    for _ in range(40):
        detail = client.get(f"/api/agent-reach/jobs/{job_id}").json()
        if detail["status"] in {"completed", "failed"}:
            break
        time.sleep(0.05)
    assert detail["status"] == "completed"

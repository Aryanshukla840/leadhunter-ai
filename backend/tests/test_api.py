from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.geo import find_city

CSV = """name,category,category_key,country_code,country,state,city,address,phone,website,rating,reviews,lat,lng
Bright Smile Dental,dental_clinics,dental_clinics,US,United States,California,San Diego,123 Main St,+1 619 555 0100,,4.6,86,32.7157,-117.1611
Harbor Law Office,law_firms,law_firms,US,United States,California,San Diego,456 Harbor Dr,+1 619 555 0111,https://example.com,4.2,12,32.7200,-117.1700
Sunset Cafe,cafes,cafes,US,United States,California,San Diego,789 Sunset Blvd,+1 619 555 0122,,4.8,210,32.7100,-117.1500
"""


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login_demo(client):
    r = client.post("/api/auth/login", json={"email": "demo@example.com", "password": "password123"})
    if r.status_code == 200:
        return
    r = client.post(
        "/api/auth/signup",
        json={"email": "demo@example.com", "password": "password123", "full_name": "Demo"},
    )
    assert r.status_code == 200, r.text


def test_auth_and_geo(client):
    _login_demo(client)
    assert client.get("/api/auth/me").status_code == 200
    countries = client.get("/api/geo/countries").json()
    assert any(c["code"] == "US" for c in countries)
    states = client.get("/api/geo/states", params={"country_code": "US"}).json()
    assert any(s["code"] == "CA" for s in states)
    cities = client.get("/api/geo/cities", params={"country_code": "US", "state_code": "CA"}).json()
    assert any(c["name"] == "San Diego" for c in cities)
    springfield = find_city("Springfield", "US", "MA")
    assert springfield and springfield["state"] == "Massachusetts"


def test_import_crm_ai_export(client):
    _login_demo(client)
    r = client.post(
        "/api/leads/import",
        files={"file": ("leads.csv", CSV.encode(), "text/csv")},
    )
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 3

    listing = client.get("/api/leads").json()
    assert listing["total"] == 3
    by_name = {item["business"]["name"]: item for item in listing["items"]}
    assert by_name["Bright Smile Dental"]["website_status"] == "NO_WEBSITE_LISTED"
    assert by_name["Bright Smile Dental"]["business"]["website"] is None
    assert by_name["Sunset Cafe"]["business"]["website"] is None
    assert by_name["Harbor Law Office"]["website_status"] == "WEBSITE_FOUND"
    assert by_name["Harbor Law Office"]["business"]["website"] == "https://example.com"
    assert by_name["Harbor Law Office"]["business"]["phone"] == "+1 619 555 0111"
    assert by_name["Harbor Law Office"]["business"]["phone_e164"] == "+16195550111"
    lead_id = listing["items"][0]["id"]
    assert client.patch(f"/api/leads/{lead_id}", json={"saved": False}).status_code == 200

    detail = client.get(f"/api/leads/{lead_id}")
    assert detail.status_code == 200
    assert set(["lead", "notes", "outreach", "followups", "verifications"]).issubset(detail.json())

    score = client.post(f"/api/ai/score/{lead_id}").json()
    assert score["fallback"] is True
    assert 0 <= score["data"]["score"] <= 100
    assert score["data"]["category"] in {
        "HOT LEAD", "HIGH POTENTIAL", "MEDIUM POTENTIAL", "LOW POTENTIAL"
    }

    outreach = client.post(
        f"/api/ai/outreach/{lead_id}",
        json={"channel": "whatsapp", "tone": "friendly", "language": "English", "kind": "initial"},
    ).json()
    assert outreach["data"]["messages"]["whatsapp"]
    assert outreach["data"]["messages"]["email"]

    opportunity = client.post(f"/api/ai/opportunity/{lead_id}").json()
    assert opportunity["data"]["features"]
    demo = client.post(f"/api/ai/demo/{lead_id}").json()
    assert "disclaimer" in demo["data"]

    assert client.post(f"/api/leads/{lead_id}/notes", json={"body": "Called"}).status_code == 201
    assert client.get(f"/api/leads/{lead_id}").json()["lead"]["saved"] is True
    assert (
        client.post(
            f"/api/leads/{lead_id}/followups",
            json={"due_at": "2026-12-10T10:00:00Z", "note": "Follow up"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/leads/{lead_id}/outreach",
            json={"channel": "whatsapp", "message": "Hello", "status": "sent_manual"},
        ).status_code
        == 201
    )

    csv_export = client.get("/api/export/leads", params={"format": "csv"})
    assert csv_export.status_code == 200
    assert b"Business" in csv_export.content
    xlsx_export = client.get("/api/export/leads", params={"format": "xlsx"})
    assert xlsx_export.status_code == 200
    assert xlsx_export.content[:2] == b"PK"

    summary = client.get("/api/dashboard/summary").json()
    assert summary["total_businesses"] == 3
    charts = client.get("/api/dashboard/charts").json()
    assert charts["by_city"]

    answer = client.post(
        "/api/ai/assistant",
        json={"messages": [{"role": "user", "content": "Which leads should I contact first?"}]},
    ).json()
    assert answer["used_ai"] is False
    assert answer["answer"]

    saved = client.post(
        "/api/saved-searches", json={"name": "San Diego dentists", "params": {"mode": "city"}}
    )
    assert saved.status_code == 201
    assert saved.json()["params"]["mode"] == "city"


def test_tenant_isolation(client):
    with TestClient(app) as other:
        r = other.post(
            "/api/auth/signup",
            json={"email": "other@example.com", "password": "password123"},
        )
        assert r.status_code == 200
        assert other.get("/api/leads").json()["total"] == 0


def test_website_verification_status(client):
    _login_demo(client)
    listing = client.get("/api/leads").json()
    assert listing["items"]
    lead_id = listing["items"][0]["id"]
    result = client.post(f"/api/leads/{lead_id}/verify")
    assert result.status_code == 200
    assert result.json()["verification"]["result"] in {
        "NO_WEBSITE_LISTED",
        "WEBSITE_FOUND",
        "POSSIBLE_WEBSITE",
        "WEBSITE_INACCESSIBLE",
        "UNKNOWN",
    }

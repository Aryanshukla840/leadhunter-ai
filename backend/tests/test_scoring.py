from __future__ import annotations

from types import SimpleNamespace

from app.services.scoring import heuristic_score


def _lead(status="NO_WEBSITE_LISTED"):
    return SimpleNamespace(website_status=status)


def _business(**overrides):
    base = dict(
        phone_e164="+16195550100",
        category_key="dental_clinics",
        review_count=120,
        rating=4.7,
        address="123 Main St",
        city="San Diego",
        opening_hours="Mo-Fr 09:00-17:00",
        lat=32.7,
        lng=-117.1,
        business_status="operational",
    )
    base.update(overrides)
    return SimpleNamespace(**base)


def test_no_website_scores_higher_than_found():
    no_site = heuristic_score(_lead("NO_WEBSITE_LISTED"), _business())
    found = heuristic_score(_lead("WEBSITE_FOUND"), _business())
    assert no_site["score"] > found["score"]
    assert no_site["category"] == "HOT LEAD"


def test_missing_phone_reduces_score():
    with_phone = heuristic_score(_lead(), _business())
    without = heuristic_score(_lead(), _business(phone_e164=None))
    assert with_phone["score"] > without["score"]
    assert "Public business phone number." in without["missing_information"]

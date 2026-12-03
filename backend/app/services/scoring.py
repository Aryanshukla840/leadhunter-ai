from __future__ import annotations

import json
from typing import Any

from ..models import Business, Lead

HIGH_VALUE = {
    "dental_clinics",
    "medical_clinics",
    "hospitals",
    "law_firms",
    "real_estate_agencies",
    "hotels",
    "restaurants",
    "gyms",
    "veterinary_clinics",
    "construction_companies",
    "interior_designers",
    "travel_agencies",
    "digital_agencies",
    "accountants",
}
MEDIUM_VALUE = {
    "cafes",
    "bakeries",
    "salons",
    "barbershops",
    "photography_studios",
    "cleaning_companies",
    "educational_institutes",
    "coaching_centers",
    "beauty_clinics",
    "event_planners",
    "furniture_stores",
    "electronics_repair_shops",
    "plumbing_services",
    "electrical_contractors",
    "landscaping_companies",
    "car_repair_shops",
    "auto_garages",
}


def category_for_score(score: int) -> str:
    if score >= 70:
        return "HOT LEAD"
    if score >= 50:
        return "HIGH POTENTIAL"
    if score >= 30:
        return "MEDIUM POTENTIAL"
    return "LOW POTENTIAL"


def heuristic_score(lead: Lead, business: Business) -> dict[str, Any]:
    score = 0
    reasons: list[str] = []
    missing: list[str] = []
    breakdown: dict[str, int] = {}

    status = lead.website_status
    if status == "NO_WEBSITE_LISTED":
        score += 30
        breakdown["no_website"] = 30
        reasons.append("No website is listed by the provider — a clear website opportunity.")
    elif status == "POSSIBLE_WEBSITE":
        score += 18
        breakdown["possible_website"] = 18
        reasons.append("Only a social/directory or possible website was found; an owned site is still valuable.")
    elif status == "WEBSITE_INACCESSIBLE":
        score += 14
        breakdown["inaccessible_website"] = 14
        reasons.append("The listed website is inaccessible, which suggests a redesign or rebuild opportunity.")
    elif status == "WEBSITE_FOUND":
        reasons.append("A working website is listed, so a website sale is less likely; focus on redesign/SEO.")
    else:
        missing.append("Website verification has not been run.")

    if business.phone_e164:
        score += 15
        breakdown["phone"] = 15
        reasons.append("A public phone number is available, so the business is directly contactable.")
    else:
        missing.append("Public business phone number.")

    if business.category_key in HIGH_VALUE:
        score += 10
        breakdown["category_value"] = 10
        reasons.append("The category typically has a strong commercial need for a professional website.")
    elif business.category_key in MEDIUM_VALUE:
        score += 5
        breakdown["category_value"] = 5

    reviews = business.review_count
    if reviews is not None:
        if reviews >= 100:
            score += 15
            breakdown["reviews"] = 15
            reasons.append(f"{reviews} reviews indicate an established, active business.")
        elif reviews >= 30:
            score += 10
            breakdown["reviews"] = 10
            reasons.append(f"{reviews} reviews indicate a reasonably active business.")
        elif reviews >= 5:
            score += 5
            breakdown["reviews"] = 5
    else:
        missing.append("Review count (not provided by this data source).")

    rating = business.rating
    if rating is not None:
        if rating >= 4.5:
            score += 8
            breakdown["rating"] = 8
        elif rating >= 4.0:
            score += 5
            breakdown["rating"] = 5
        elif rating >= 3.0:
            score += 2
            breakdown["rating"] = 2
    else:
        missing.append("Customer rating (not provided by this data source).")

    if business.address:
        score += 5
        breakdown["address"] = 5
    else:
        missing.append("Full street address.")
    if business.city:
        score += 2
    if business.opening_hours:
        score += 2
        breakdown["opening_hours"] = 2
    else:
        missing.append("Opening hours.")
    if business.lat is not None and business.lng is not None:
        score += 1
    if business.business_status == "operational":
        score += 5
        breakdown["active"] = 5
        reasons.append("The business appears to be currently active.")

    score = max(0, min(100, score))
    category = category_for_score(score)

    if category == "HOT LEAD":
        action = "Contact this business first with a short, personalized WhatsApp or phone message."
    elif category == "HIGH POTENTIAL":
        action = "Add to the outreach queue and verify contact details before messaging."
    elif category == "MEDIUM POTENTIAL":
        action = "Qualify further and look for the owner's contact channel before outreach."
    else:
        action = "Keep as a backup lead; prioritize higher-scoring prospects."

    return {
        "score": score,
        "category": category,
        "reasons": reasons,
        "missing_information": missing,
        "recommended_next_action": action,
        "breakdown": breakdown,
        "engine": "heuristic",
    }


def apply_score(lead: Lead, result: dict[str, Any]) -> None:
    lead.lead_score = int(result.get("score", 0))
    lead.lead_category = result.get("category") or category_for_score(lead.lead_score)
    lead.score_reasons = json.dumps(result.get("reasons") or [])
    lead.score_breakdown = json.dumps(
        {
            "breakdown": result.get("breakdown"),
            "missing_information": result.get("missing_information"),
            "recommended_next_action": result.get("recommended_next_action"),
            "engine": result.get("engine", "heuristic"),
        }
    )

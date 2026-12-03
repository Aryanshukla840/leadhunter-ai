"""Business category catalog shared by search and the UI.

OSM tags are the free discovery source. Google Places uses a text query and
optional included type, so no Google-specific enum is required.
"""

from __future__ import annotations

CATEGORIES: list[dict] = [
    {"key": "dental_clinics", "label": "Dental clinics", "icon": "Stethoscope", "osm": [("amenity", "dentist")], "google": "dentist"},
    {"key": "medical_clinics", "label": "Medical clinics", "icon": "HeartPulse", "osm": [("amenity", "clinic"), ("amenity", "doctors")], "google": "doctor"},
    {"key": "hospitals", "label": "Hospitals", "icon": "Hospital", "osm": [("amenity", "hospital")], "google": "hospital"},
    {"key": "restaurants", "label": "Restaurants", "icon": "UtensilsCrossed", "osm": [("amenity", "restaurant")], "google": "restaurant"},
    {"key": "cafes", "label": "Cafes", "icon": "Coffee", "osm": [("amenity", "cafe")], "google": "cafe"},
    {"key": "bakeries", "label": "Bakeries", "icon": "Croissant", "osm": [("shop", "bakery")], "google": "bakery"},
    {"key": "salons", "label": "Salons", "icon": "Scissors", "osm": [("shop", "beauty"), ("shop", "hairdresser")], "google": "beauty_salon"},
    {"key": "barbershops", "label": "Barbershops", "icon": "Scissors", "osm": [("shop", "hairdresser")], "google": "barber_shop"},
    {"key": "gyms", "label": "Gyms", "icon": "Dumbbell", "osm": [("leisure", "fitness_centre")], "google": "gym"},
    {"key": "hotels", "label": "Hotels", "icon": "Hotel", "osm": [("tourism", "hotel")], "google": "hotel"},
    {"key": "real_estate_agencies", "label": "Real estate agencies", "icon": "Building2", "osm": [("office", "estate_agent")], "google": "real_estate_agency"},
    {"key": "car_repair_shops", "label": "Car repair shops", "icon": "Car", "osm": [("shop", "car_repair")], "google": "car_repair"},
    {"key": "auto_garages", "label": "Auto garages", "icon": "Wrench", "osm": [("shop", "car_repair"), ("craft", "car_repair")], "google": "car_repair"},
    {"key": "law_firms", "label": "Law firms", "icon": "Scale", "osm": [("office", "lawyer")], "google": "lawyer"},
    {"key": "accountants", "label": "Accountants", "icon": "Calculator", "osm": [("office", "accountant")], "google": "accounting"},
    {"key": "construction_companies", "label": "Construction companies", "icon": "HardHat", "osm": [("office", "construction_company"), ("craft", "builder")], "google": "general_contractor"},
    {"key": "interior_designers", "label": "Interior designers", "icon": "Sofa", "osm": [("shop", "interior_decoration"), ("office", "interior_design")], "google": "interior_designer"},
    {"key": "photography_studios", "label": "Photography studios", "icon": "Camera", "osm": [("shop", "photo"), ("craft", "photographer")], "google": "photographer"},
    {"key": "veterinary_clinics", "label": "Veterinary clinics", "icon": "PawPrint", "osm": [("amenity", "veterinary")], "google": "veterinary_care"},
    {"key": "cleaning_companies", "label": "Cleaning companies", "icon": "Sparkles", "osm": [("shop", "cleaning"), ("office", "cleaning")], "google": "cleaning_service"},
    {"key": "educational_institutes", "label": "Educational institutes", "icon": "GraduationCap", "osm": [("amenity", "school"), ("amenity", "college"), ("amenity", "university")], "google": "school"},
    {"key": "coaching_centers", "label": "Coaching centers", "icon": "BookOpen", "osm": [("amenity", "prep_school"), ("office", "educational_institution")], "google": "tutoring_service"},
    {"key": "travel_agencies", "label": "Travel agencies", "icon": "Plane", "osm": [("shop", "travel_agency")], "google": "travel_agency"},
    {"key": "beauty_clinics", "label": "Beauty clinics", "icon": "Sparkle", "osm": [("shop", "beauty"), ("amenity", "clinic")], "google": "beauty_salon"},
    {"key": "event_planners", "label": "Event planners", "icon": "PartyPopper", "osm": [("office", "event_management"), ("shop", "event_planning")], "google": "event_planner"},
    {"key": "furniture_stores", "label": "Furniture stores", "icon": "Armchair", "osm": [("shop", "furniture")], "google": "furniture_store"},
    {"key": "electronics_repair_shops", "label": "Electronics repair shops", "icon": "CircuitBoard", "osm": [("shop", "electronics_repair"), ("shop", "computer_repair")], "google": "electronics_repair"},
    {"key": "plumbing_services", "label": "Plumbing services", "icon": "Wrench", "osm": [("craft", "plumber")], "google": "plumber"},
    {"key": "electrical_contractors", "label": "Electrical contractors", "icon": "Zap", "osm": [("craft", "electrician")], "google": "electrician"},
    {"key": "landscaping_companies", "label": "Landscaping companies", "icon": "Trees", "osm": [("craft", "gardener"), ("office", "landscaping")], "google": "landscaper"},
    {"key": "digital_agencies", "label": "Digital agencies", "icon": "MonitorSmartphone", "osm": [("office", "advertising_agency"), ("office", "it")], "google": "marketing_agency"},
]

CATEGORY_BY_KEY = {c["key"]: c for c in CATEGORIES}
CATEGORY_BY_LABEL = {c["label"].lower(): c for c in CATEGORIES}


def resolve_category(category: str | None, keyword: str | None) -> dict | None:
    """Return a known category, or a synthetic custom one when only a keyword is set."""
    if category:
        key = category.strip().lower()
        if key in CATEGORY_BY_KEY:
            return CATEGORY_BY_KEY[key]
        if key in CATEGORY_BY_LABEL:
            return CATEGORY_BY_LABEL[key]
        # Custom category text behaves like a keyword.
        return {
            "key": "custom",
            "label": category.strip(),
            "osm": [],
            "google": category.strip(),
        }
    if keyword and keyword.strip():
        return {
            "key": "custom",
            "label": keyword.strip(),
            "osm": [],
            "google": keyword.strip(),
        }
    return None

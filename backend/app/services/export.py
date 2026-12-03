from __future__ import annotations

import io

import pandas as pd
from sqlalchemy.orm import Session

from ..models import Lead
from ..security import csv_safe, whatsapp_url

COLUMNS = [
    "Business",
    "Category",
    "Country",
    "State",
    "City",
    "Address",
    "Phone",
    "Phone (E.164)",
    "WhatsApp link",
    "Website",
    "Website status",
    "Website confidence",
    "Google Maps",
    "Rating",
    "Reviews",
    "Lead score",
    "Lead category",
    "CRM status",
    "Saved",
    "Data source",
    "Source attribution",
    "Discovered at",
    "Last contacted",
    "Notes / verification",
]


def lead_rows(leads: list[Lead]) -> list[dict]:
    rows: list[dict] = []
    for lead in leads:
        b = lead.business
        rows.append(
            {
                "Business": b.name,
                "Category": b.category,
                "Country": b.country,
                "State": b.state,
                "City": b.city,
                "Address": b.address,
                "Phone": b.phone,
                "Phone (E.164)": b.phone_e164,
                "WhatsApp link": whatsapp_url(b.phone_e164) or "",
                "Website": b.website or "",
                "Website status": lead.website_status,
                "Website confidence": lead.website_confidence or "",
                "Google Maps": b.google_maps_url or "",
                "Rating": b.rating,
                "Reviews": b.review_count,
                "Lead score": lead.lead_score,
                "Lead category": lead.lead_category,
                "CRM status": lead.status,
                "Saved": "yes" if lead.saved else "no",
                "Data source": b.provider,
                "Source attribution": b.source_attribution or "",
                "Discovered at": lead.created_at.isoformat() if lead.created_at else "",
                "Last contacted": lead.last_contacted_at.isoformat() if lead.last_contacted_at else "",
                "Notes / verification": lead.website_note or "",
            }
        )
    return rows


def to_csv(leads: list[Lead]) -> bytes:
    rows = [{k: csv_safe(v) for k, v in row.items()} for row in lead_rows(leads)]
    df = pd.DataFrame(rows, columns=COLUMNS)
    return df.to_csv(index=False).encode("utf-8-sig")


def to_excel(leads: list[Lead]) -> bytes:
    rows = lead_rows(leads)
    df = pd.DataFrame(rows, columns=COLUMNS)
    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Leads")
        worksheet = writer.sheets["Leads"]
        for column_cells in worksheet.columns:
            max_len = max((len(str(c.value)) for c in column_cells if c.value is not None), default=8)
            letter = column_cells[0].column_letter
            worksheet.column_dimensions[letter].width = min(max(10, max_len + 2), 52)
        worksheet.freeze_panes = "A2"
    return buffer.getvalue()


def export_leads(db: Session, query) -> list[Lead]:
    return list(db.scalars(query).all())

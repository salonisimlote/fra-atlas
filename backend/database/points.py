"""
Database — Geospatial Points
==============================
Retrieves approved claim coordinates for WebGIS map rendering.
Returns GeoJSON-compatible structures.
"""

from __future__ import annotations

import logging
from typing import Any

from .claims import get_db

logger = logging.getLogger(__name__)


def get_points_with_meta() -> dict[str, Any]:
    """
    Return all claims that have valid GPS coordinates.
    Structures output as a GeoJSON FeatureCollection for Leaflet.js.
    """
    db = get_db()

    response = (
        db.table("claimants")
        .select(
            "id, name, category, village, gram_panchayat, district, "
            "state, area_hectares, latitude, longitude, status, created_at"
        )
        .not_.is_("latitude", "null")
        .not_.is_("longitude", "null")
        .execute()
    )

    records = response.data or []

    features = []
    for r in records:
        try:
            lat = float(r["latitude"])
            lng = float(r["longitude"])
        except (TypeError, ValueError):
            continue

        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [lng, lat],  # GeoJSON is [lng, lat]
                },
                "properties": {
                    "id": r.get("id"),
                    "name": r.get("name"),
                    "category": r.get("category"),
                    "village": r.get("village"),
                    "gram_panchayat": r.get("gram_panchayat"),
                    "district": r.get("district"),
                    "state": r.get("state"),
                    "area_hectares": r.get("area_hectares"),
                    "status": r.get("status"),
                    "created_at": r.get("created_at"),
                },
            }
        )

    logger.info("Returning %d geospatial features", len(features))
    return {"type": "FeatureCollection", "features": features}

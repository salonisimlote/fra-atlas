"""
Database — Claims & Audit Log
================================
All DB operations go through the Supabase Python client which uses
parameterized queries under the hood — no raw SQL string formatting,
so SQL injection is not possible.

The audit log table is append-only: the Supabase service-role key
has INSERT but no UPDATE/DELETE on audit_log (enforced in SQL, see
docs/schema.sql).
"""

from __future__ import annotations

import logging
import os
from typing import Optional

from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv()

logger = logging.getLogger(__name__)

# ── Supabase client (singleton) ───────────────────────────────────────────────
def _get_client() -> Client:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_KEY must be set in your .env file"
        )
    return create_client(url, key)


_client: Optional[Client] = None


def get_db() -> Client:
    global _client
    if _client is None:
        _client = _get_client()
    return _client


# ── Claims ─────────────────────────────────────────────────────────────────────
def store_claim(data: dict) -> dict:
    """
    Insert a new claim record. Returns the inserted row (including generated id).
    `data` must come from the Pydantic-validated FRAFormData.model_dump() — never
    raw AI output or user-supplied strings.
    """
    db = get_db()
    # Filter to only columns that exist in the table
    allowed_columns = {
        "name", "category", "village", "gram_panchayat", "tehsil",
        "district", "state", "survey_number", "area_hectares",
        "latitude", "longitude", "date_of_filing",
        "doc_hash", "uploader_id", "uploader_email", "status",
    }
    clean = {k: v for k, v in data.items() if k in allowed_columns and v is not None}
    clean.setdefault("status", "Pending")

    response = db.table("claimants").insert(clean).execute()
    if not response.data:
        raise RuntimeError("Failed to insert claim into database")
    logger.info("Stored claim id=%s", response.data[0].get("id"))
    return response.data[0]


def get_pending_claims(uploader_id: Optional[str] = None) -> list[dict]:
    """
    Retrieve pending/processing claims.
    If uploader_id is provided, filter to that officer's uploads only (RBAC).
    """
    db = get_db()
    query = (
        db.table("claimants")
        .select("*")
        .in_("status", ["Pending", "Processing"])
        .order("created_at", desc=True)
    )
    if uploader_id:
        query = query.eq("uploader_id", uploader_id)

    response = query.execute()
    return response.data or []


def get_all_claims() -> list[dict]:
    db = get_db()
    response = db.table("claimants").select("*").order("created_at", desc=True).execute()
    return response.data or []


def update_claim_status(claim_id: str, new_status: str) -> Optional[str]:
    """
    Update the status of a claim. Returns the old status for audit logging.
    """
    db = get_db()

    # Fetch old status first (for audit trail)
    old_response = db.table("claimants").select("status").eq("id", claim_id).execute()
    old_status = old_response.data[0]["status"] if old_response.data else None

    response = (
        db.table("claimants")
        .update({"status": new_status})
        .eq("id", claim_id)
        .execute()
    )
    if not response.data:
        raise RuntimeError(f"Claim {claim_id!r} not found")

    logger.info("Updated claim %s: %s → %s", claim_id, old_status, new_status)
    return old_status


# ── Audit Log ──────────────────────────────────────────────────────────────────
def write_audit_log(
    *,
    actor_id: str,
    actor_name: str,
    role: str,
    action: str,
    claim_id: Optional[str],
    old_status: Optional[str],
    new_status: Optional[str],
    ip_address: str,
) -> None:
    """
    Append an immutable audit record.
    The audit_log table has UPDATE/DELETE revoked at the DB level,
    so these records cannot be altered even by application code.
    """
    db = get_db()
    record = {
        "actor_id": actor_id,
        "actor_name": actor_name,
        "role": role,
        "action": action,
        "claim_id": str(claim_id) if claim_id else None,
        "old_status": old_status,
        "new_status": new_status,
        "ip_address": ip_address,
    }
    try:
        db.table("audit_log").insert(record).execute()
        logger.info("Audit: %s by %s on claim %s", action, actor_name, claim_id)
    except Exception as e:
        # Audit logging failure must never break the main request
        logger.error("Failed to write audit log: %s", e)


def get_audit_log(limit: int = 200) -> list[dict]:
    db = get_db()
    response = (
        db.table("audit_log")
        .select("*")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return response.data or []

"""
FRA Atlas — FastAPI Backend Server
====================================
Forest Rights Act Decision Support System
Cryptography & Network Security Project

Security layers implemented:
  - TLS 1.3 enforced at reverse-proxy / deployment layer
  - JWT HS256 authentication on all protected routes
  - Role-Based Access Control (admin / officer)
  - SHA-256 document fingerprinting
  - Filename sanitization (path traversal prevention)
  - MIME type + file size validation
  - Pydantic v2 schema validation on all inputs and AI output
  - Parameterized DB queries via Supabase client (SQL injection prevention)
  - Strict CORS whitelist
  - Append-only audit log for non-repudiation
"""

from __future__ import annotations

import hashlib
import os
import re
import time
from typing import Optional

import jwt as pyjwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pydantic import BaseModel, field_validator

from database.claims import (
    get_pending_claims,
    store_claim,
    update_claim_status,
    write_audit_log,
    get_audit_log,
    get_db,

)
from database.points import get_points_with_meta
from metadata_extractor.metadata import parse_fra_form
from ocr_service.ocr_agent import read_pdf

load_dotenv()

# ── Config ────────────────────────────────────────────────────────────────────
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
JWT_SECRET = os.getenv("JWT_SECRET", "change-this-in-production")
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
UPLOADS_DIR = os.getenv("UPLOADS_DIR", "uploads")
MAX_FILE_SIZE = int(os.getenv("MAX_FILE_SIZE_MB", "10")) * 1024 * 1024
ADMIN_EMAILS = {e.strip() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}
ALLOWED_STATES = {"Madhya Pradesh", "Odisha", "Tripura", "Telangana"}

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="FRA Atlas API",
    description="AI-powered Forest Rights Act Decision Support System",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

security = HTTPBearer()
os.makedirs(UPLOADS_DIR, exist_ok=True)


# ── Utilities ─────────────────────────────────────────────────────────────────
def sanitize_filename(filename: str) -> str:
    """Prevent path traversal: strip directory components, allow only safe chars."""
    filename = os.path.basename(filename)
    return re.sub(r"[^a-zA-Z0-9_.\-]", "_", filename)


def create_jwt(payload: dict) -> str:
    payload["iat"] = int(time.time())
    payload["exp"] = int(time.time()) + 3600  # 1-hour expiry
    return pyjwt.encode(payload, JWT_SECRET, algorithm="HS256")


def decode_jwt(token: str) -> dict:
    try:
        return pyjwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    return decode_jwt(credentials.credentials)


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# ── Pydantic Models ────────────────────────────────────────────────────────────
class GoogleAuthRequest(BaseModel):
    token: str


class ClaimUpdateRequest(BaseModel):
    id: str
    status: str

    @field_validator("status")
    @classmethod
    def status_must_be_valid(cls, v: str) -> str:
        allowed = {"Approved", "Rejected", "Pending", "Processing"}
        if v not in allowed:
            raise ValueError(f"status must be one of {allowed}")
        return v

    @field_validator("id")
    @classmethod
    def id_must_be_uuid_like(cls, v: str) -> str:
        if not re.match(r"^[a-zA-Z0-9\-]{8,64}$", v):
            raise ValueError("Invalid claim ID format")
        return v


# ── Auth Routes ───────────────────────────────────────────────────────────────
@app.post("/auth/google", summary="Verify Google ID token and issue JWT")
async def google_auth(body: GoogleAuthRequest):
    """
    Accepts a Google ID token from the frontend, verifies it with Google's
    public keys, then issues a signed JWT (HS256) containing user identity
    and role. The role is determined by checking against the ADMIN_EMAILS list.
    """
    try:
        idinfo = google_id_token.verify_oauth2_token(
            body.token,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=f"Invalid Google token: {exc}")

    email = idinfo.get("email", "")
    role = "admin" if email in ADMIN_EMAILS else "officer"

    issued_jwt = create_jwt(
        {
            "sub": idinfo["sub"],
            "name": idinfo.get("name", ""),
            "email": email,
            "picture": idinfo.get("picture", ""),
            "role": role,
            "iss": "fra-atlas",
        }
    )

    return {
        "jwt": issued_jwt,
        "name": idinfo.get("name", ""),
        "email": email,
        "role": role,
        "picture": idinfo.get("picture", ""),
    }


@app.get("/auth/me", summary="Return current user info from JWT")
async def get_me(user: dict = Depends(get_current_user)):
    return {k: v for k, v in user.items() if k not in ("iat", "exp", "iss")}


# ── Upload Route ──────────────────────────────────────────────────────────────
@app.post("/upload", summary="Upload FRA PDF, run OCR + AI extraction")
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    claim_id: Optional[str] = Form(None),
    state: Optional[str] = Form(None),
    user: dict = Depends(get_current_user),
):
    """
    Secure file ingestion pipeline:
    1. Validate extension and MIME type
    2. Enforce 10 MB size cap
    3. Sanitize filename (path traversal prevention)
    4. Compute SHA-256 fingerprint for integrity tracking
    5. Deduplicate by hash
    6. Run OCR (PyMuPDF + Tesseract fallback)
    7. AI metadata extraction (Claude) with Pydantic schema validation
    8. Store in Supabase + append audit log
    """
    # ── 1. Extension check ────────────────────────────────────────────────────
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    # ── 2. MIME type check ────────────────────────────────────────────────────
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        raise HTTPException(status_code=415, detail="MIME type must be application/pdf")

    # ── 3. Read and size check ────────────────────────────────────────────────
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail=f"File exceeds {MAX_FILE_SIZE // (1024*1024)} MB limit")

    # ── 4. Filename sanitization ──────────────────────────────────────────────
    safe_name = sanitize_filename(file.filename)
    file_path = os.path.join(UPLOADS_DIR, safe_name)

    # ── 5. SHA-256 fingerprint ────────────────────────────────────────────────
    doc_hash = hashlib.sha256(contents).hexdigest()

    # ── 6. Persist file ───────────────────────────────────────────────────────
    with open(file_path, "wb") as f:
        f.write(contents)

    # ── 7. OCR ────────────────────────────────────────────────────────────────
    extracted_text = read_pdf(file_path)

    # ── 8. AI parsing + Pydantic validation ───────────────────────────────────
    parsed = parse_fra_form(extracted_text)

    # ── 9. Enrich and store ───────────────────────────────────────────────────
    parsed["doc_hash"] = doc_hash
    parsed["uploader_id"] = user["sub"]
    parsed["uploader_email"] = user.get("email", "")
    if state and state in ALLOWED_STATES:
        parsed.setdefault("state", state)

    claim_record = store_claim(parsed)

    # ── 10. Audit log ─────────────────────────────────────────────────────────
    write_audit_log(
        actor_id=user["sub"],
        actor_name=user.get("name", ""),
        role=user.get("role", "officer"),
        action="UPLOAD",
        claim_id=claim_record.get("id"),
        old_status=None,
        new_status="Pending",
        ip_address=request.client.host if request.client else "unknown",
    )

    return {
        "status": "success",
        "filename": safe_name,
        "doc_hash": doc_hash,
        "claim_id": claim_record.get("id"),
        "parsed_fields": list(parsed.keys()),
    }


# ── Claim Routes ──────────────────────────────────────────────────────────────
@app.get("/pending", summary="Get all pending/processing claims (auth required)")
def get_pending(user: dict = Depends(get_current_user)):
    """
    Returns claims filtered by role:
    - admin → all pending claims across all states
    - officer → only claims uploaded by this officer
    """
    if user.get("role") == "admin":
        return {"result": get_pending_claims()}
    return {"result": get_pending_claims(uploader_id=user["sub"])}


@app.get("/mapping", summary="Get geospatial points for WebGIS map (auth required)")
def get_mapping(user: dict = Depends(get_current_user)):
    return get_points_with_meta()


@app.post("/update_claim", summary="Approve or reject a claim (admin only)")
def update_claim(
    request: Request,
    update: ClaimUpdateRequest,
    user: dict = Depends(require_admin),
):
    """
    Admin-only endpoint. Updates claim status and writes an immutable
    audit log entry for non-repudiation.
    """
    old = update_claim_status(update.id, update.status)

    write_audit_log(
        actor_id=user["sub"],
        actor_name=user.get("name", ""),
        role="admin",
        action=update.status.upper(),
        claim_id=update.id,
        old_status=old,
        new_status=update.status,
        ip_address=request.client.host if request.client else "unknown",
    )

    return {"status": "success", "claim_id": update.id, "new_status": update.status}


@app.get("/audit", summary="Get audit log (admin only)")
def get_audit_log(user: dict = Depends(require_admin)):
    from database.claims import get_audit_log
    return {"result": get_audit_log()}

@app.get("/stats", summary="Aggregated statistics for monitoring dashboard")
def get_stats(user: dict = Depends(get_current_user)):
    db = get_db()

    all_claims = db.table("claimants").select(
        "state, category, status, area_hectares, created_at"
    ).execute().data or []

    state_totals = {}
    state_approved = {}
    state_area = {}
    monthly = {}
    category_counts = {}

    for c in all_claims:
        state = c.get("state") or "Unknown"
        status = c.get("status") or "Pending"
        area = c.get("area_hectares") or 0
        category = c.get("category") or "Unknown"
        created = c.get("created_at") or ""

        state_totals[state] = state_totals.get(state, 0) + 1
        if status == "Approved":
            state_approved[state] = state_approved.get(state, 0) + 1
        state_area[state] = state_area.get(state, 0) + float(area)
        category_counts[category] = category_counts.get(category, 0) + 1

        if created:
            month = created[:7]
            monthly[month] = monthly.get(month, 0) + 1

    approval_rates = {}
    for state, total in state_totals.items():
        approved = state_approved.get(state, 0)
        approval_rates[state] = round((approved / total) * 100) if total > 0 else 0

    status_counts = {}
    for c in all_claims:
        s = c.get("status") or "Pending"
        status_counts[s] = status_counts.get(s, 0) + 1

    total_area = sum(state_area.values())

    villages = db.table("claimants").select("village").execute().data or []
    unique_villages = len(set(v["village"] for v in villages if v.get("village")))

    monthly_sorted = dict(sorted(monthly.items())[-6:])

    return {
        "total_claims": len(all_claims),
        "status_counts": status_counts,
        "approval_rates": approval_rates,
        "category_counts": category_counts,
        "state_area": {k: round(v, 2) for k, v in state_area.items()},
        "total_area_hectares": round(total_area, 2),
        "unique_villages": unique_villages,
        "monthly_volume": monthly_sorted,
    }

@app.get("/health", summary="Health check (public)")
def health():
    return {"status": "ok", "service": "fra-atlas-api", "version": "1.0.0"}

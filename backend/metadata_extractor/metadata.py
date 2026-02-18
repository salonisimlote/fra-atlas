"""
Metadata Extractor — AI-powered FRA Form Parser
=================================================
Uses the Anthropic Claude API to extract structured metadata from raw
OCR text of Forest Rights Act claim forms.

Security notes:
  - AI output is validated against a strict Pydantic v2 schema BEFORE
    any database write. This prevents prompt injection from malicious
    document content propagating into the DB.
  - Only known, typed fields are accepted; all extra keys are ignored.
"""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Optional

from pydantic import BaseModel, field_validator

logger = logging.getLogger(__name__)

# ── Pydantic schema for AI output validation ───────────────────────────────────
VALID_CATEGORIES = {"Individual", "Community", "Habitat", "Developmental"}
VALID_STATES = {"Madhya Pradesh", "Odisha", "Tripura", "Telangana"}


class FRAFormData(BaseModel):
    """
    Strict schema applied to AI output.
    Any field missing from the AI response defaults to None — we never
    crash on a missing field, but we also never accept unexpected keys.
    """

    name: Optional[str] = None
    category: Optional[str] = None
    village: Optional[str] = None
    gram_panchayat: Optional[str] = None
    tehsil: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    survey_number: Optional[str] = None
    area_hectares: Optional[float] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    date_of_filing: Optional[str] = None

    @field_validator("category")
    @classmethod
    def category_must_be_valid(cls, v: Optional[str]) -> Optional[str]:
        if v and v not in VALID_CATEGORIES:
            return None  # Silently drop invalid categories
        return v

    @field_validator("state")
    @classmethod
    def state_must_be_valid(cls, v: Optional[str]) -> Optional[str]:
        if v and v not in VALID_STATES:
            return None
        return v

    @field_validator("area_hectares", "latitude", "longitude", mode="before")
    @classmethod
    def coerce_numeric(cls, v):
        if v is None:
            return None
        try:
            return float(v)
        except (TypeError, ValueError):
            return None


# ── AI extraction ─────────────────────────────────────────────────────────────
EXTRACTION_PROMPT = """\
You are an expert at parsing Indian government Forest Rights Act (FRA) claim forms.
The text below was extracted via OCR from a scanned FRA form.

Extract the following fields and return ONLY a valid JSON object — no markdown, \
no code fences, no explanation:
  - name          : full name of the claimant
  - category      : one of "Individual", "Community", "Habitat", "Developmental"
  - village       : village name
  - gram_panchayat: gram panchayat name
  - tehsil        : tehsil / taluka name
  - district      : district name
  - state         : one of "Madhya Pradesh", "Odisha", "Tripura", "Telangana"
  - survey_number : survey / plot number
  - area_hectares : numeric area in hectares
  - latitude      : GPS latitude as a float (null if absent)
  - longitude     : GPS longitude as a float (null if absent)
  - date_of_filing: date string (YYYY-MM-DD if possible, else raw string)

If a field cannot be determined, use null.

OCR TEXT:
\"\"\"
{text}
\"\"\"
"""


def parse_fra_form(ocr_text: str) -> dict:
    """
    Parse raw OCR text into a validated FRA record.

    1. Send text to Claude API with a structured extraction prompt.
    2. Parse the JSON response.
    3. Validate through the FRAFormData Pydantic model.
    4. Return the validated dict (unknown fields stripped automatically).

    Args:
        ocr_text: Raw text from the OCR agent.

    Returns:
        A plain dict matching the FRAFormData schema.
    """
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        logger.warning("ANTHROPIC_API_KEY not set — returning empty metadata")
        return FRAFormData().model_dump()

    try:
        import anthropic
    except ImportError as e:
        raise RuntimeError("anthropic package not installed. Run: pip install anthropic") from e

    client = anthropic.Anthropic(api_key=api_key)

    prompt = EXTRACTION_PROMPT.format(text=ocr_text[:8000])  # Cap input to avoid token overflow

    try:
        message = client.messages.create(
            model="claude-opus-4-6",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = message.content[0].text.strip()
    except Exception as e:
        logger.error("Claude API error: %s", e)
        return FRAFormData().model_dump()

    # ── Strip markdown fences if Claude adds them despite the prompt ──────────
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    raw = raw.strip()

    try:
        raw_dict = json.loads(raw)
    except json.JSONDecodeError as e:
        logger.error("AI output is not valid JSON: %s\nRaw: %r", e, raw[:300])
        return FRAFormData().model_dump()

    # ── Pydantic validation — this is the security boundary ──────────────────
    try:
        validated = FRAFormData(**raw_dict)
    except Exception as e:
        logger.error("Pydantic validation failed: %s", e)
        return FRAFormData().model_dump()

    logger.info("Parsed FRA form: name=%r, state=%r, area=%s ha", validated.name, validated.state, validated.area_hectares)
    return validated.model_dump()

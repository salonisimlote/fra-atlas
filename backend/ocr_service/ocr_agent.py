"""
OCR Service — PDF Text Extraction
====================================
Uses PyMuPDF for digital PDFs (fast, accurate).
Falls back to Tesseract OCR for scanned / image-based pages.
Returns plain text — never writes to disk beyond the upload directory.
"""

from __future__ import annotations

import io
import logging

logger = logging.getLogger(__name__)


def read_pdf(pdf_path: str) -> str:
    """
    Extract all text from a PDF file.

    Strategy:
      1. Try PyMuPDF direct text extraction (works for digital PDFs).
      2. If a page yields fewer than 50 characters, render it to a
         300-DPI image and run Tesseract OCR on it.

    Args:
        pdf_path: Absolute or relative path to the PDF file.

    Returns:
        Concatenated text from all pages.

    Raises:
        RuntimeError: If the file cannot be opened.
    """
    try:
        import fitz  # PyMuPDF
    except ImportError as e:
        raise RuntimeError("PyMuPDF is not installed. Run: pip install PyMuPDF") from e

    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        raise RuntimeError(f"Cannot open PDF at {pdf_path!r}: {e}") from e

    page_texts: list[str] = []

    for page_number, page in enumerate(doc, start=1):
        # ── Attempt 1: direct digital text extraction ──────────────────────
        text = page.get_text("text").strip()

        if len(text) >= 50:
            logger.debug("Page %d: digital extraction (%d chars)", page_number, len(text))
            page_texts.append(text)
            continue

        # ── Attempt 2: OCR fallback ────────────────────────────────────────
        logger.debug("Page %d: falling back to OCR", page_number)
        ocr_text = _ocr_page(page)
        page_texts.append(ocr_text)

    doc.close()
    full_text = "\n\n--- PAGE BREAK ---\n\n".join(page_texts)
    logger.info("Extracted %d chars from %s", len(full_text), pdf_path)
    return full_text


def _ocr_page(page) -> str:  # type: ignore[type-arg]
    """Render a single PDF page to an image and run Tesseract OCR."""
    try:
        import pytesseract
        from PIL import Image
    except ImportError as e:
        logger.warning("OCR dependencies missing (%s). Returning empty string.", e)
        return ""

    # Render at 300 DPI for best OCR accuracy
    matrix = page.get_pixmap(dpi=300)  # type: ignore[attr-defined]
    img_bytes = matrix.tobytes("png")
    image = Image.open(io.BytesIO(img_bytes))

    # Use English + Hindi configs (adjust lang param as needed)
    config = "--oem 3 --psm 6"
    text: str = pytesseract.image_to_string(image, lang="eng", config=config)
    return text.strip()

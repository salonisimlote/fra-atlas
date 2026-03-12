from __future__ import annotations
import io
import logging

logger = logging.getLogger(__name__)

_reader = None

def _get_reader():
    global _reader
    if _reader is None:
        import easyocr
        _reader = easyocr.Reader(['en'], gpu=False)
    return _reader


def read_pdf(pdf_path: str) -> str:
    try:
        import fitz
    except ImportError as e:
        raise RuntimeError("PyMuPDF not installed. Run: pip install PyMuPDF") from e

    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        raise RuntimeError(f"Cannot open PDF: {e}") from e

    page_texts = []

    for page_number, page in enumerate(doc, start=1):
        text = page.get_text("text").strip()
        if len(text) >= 50:
            logger.debug("Page %d: digital extraction (%d chars)", page_number, len(text))
            page_texts.append(text)
        else:
            logger.debug("Page %d: falling back to EasyOCR", page_number)
            page_texts.append(_ocr_page(page))

    doc.close()
    return "\n\n--- PAGE BREAK ---\n\n".join(page_texts)


def _ocr_page(page) -> str:
    try:
        import numpy as np
        from PIL import Image
    except ImportError as e:
        logger.warning("OCR dependencies missing: %s", e)
        return ""

    pix = page.get_pixmap(dpi=200)
    img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    img_array = np.array(img)

    reader = _get_reader()
    results = reader.readtext(img_array, detail=0, paragraph=True)
    return "\n".join(results)

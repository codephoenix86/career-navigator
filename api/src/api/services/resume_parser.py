import asyncio
import base64
import io
import urllib.request
from pathlib import Path

import pdfplumber
from docx import Document


class ResumeParseError(ValueError):
    """Raised when a resume file is invalid, unsupported, or unreadable."""


def _download_bytes(url: str) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "CareerNavigator-AI/1.0"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:  # noqa: S310
        return resp.read()


def extract_text_from_pdf(file_bytes: bytes) -> str:
    pages_text: list[str] = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            if text.strip():
                pages_text.append(text.strip())
    return "\n\n".join(pages_text)


def extract_text_from_docx(file_bytes: bytes) -> str:
    doc = Document(io.BytesIO(file_bytes))
    blocks: list[str] = []

    for para in doc.paragraphs:
        if para.text.strip():
            blocks.append(para.text.strip())

    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                blocks.append(" | ".join(cells))

    return "\n".join(blocks)


async def extract_resume_text(
    filename: str,
    file_base64: str | None = None,
    file_url: str | None = None,
) -> str:
    """Resolve file bytes from base64 or URL and extract plain text."""
    if not file_base64 and not file_url:
        raise ResumeParseError("Either file_base64 or file_url must be provided.")

    if file_base64:
        # Strip optional data URI prefix (e.g. data:application/pdf;base64,...)
        payload = file_base64.split(",", 1)[-1]
        try:
            file_bytes = base64.b64decode(payload, validate=True)
        except Exception as exc:
            raise ResumeParseError("Invalid base64 file payload.") from exc
    else:
        assert file_url is not None
        try:
            file_bytes = await asyncio.to_thread(_download_bytes, file_url)
        except Exception as exc:
            raise ResumeParseError(f"Failed to download file_url: {exc}") from exc

    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        raw_text = await asyncio.to_thread(extract_text_from_pdf, file_bytes)
    elif ext in {".docx", ".doc"}:
        if ext == ".doc":
            raise ResumeParseError(
                "Legacy .doc format is unsupported; please upload .pdf or .docx."
            )
        raw_text = await asyncio.to_thread(extract_text_from_docx, file_bytes)
    else:
        raise ResumeParseError(f"Unsupported file extension: '{ext}'. Use PDF or DOCX.")

    cleaned = raw_text.strip()
    if not cleaned:
        raise ResumeParseError(
            "No readable text found in document (it may be an image-only scanned PDF)."
        )
    return cleaned

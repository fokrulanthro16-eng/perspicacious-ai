"""
Document Service — PDF text extraction and in-memory document context store.

PDF library: pypdf (install: pip install pypdf)
No local AI models — all AI calls go through HF cloud API.

Security:
  - Never logs full PDF content
  - Only stores full text in memory for the session
  - User must explicitly click "Save Insight to Memory" to persist anything
"""

import io
import uuid
from typing import Optional

try:
    from pypdf import PdfReader
    _PDF_OK = True
except ImportError:
    _PDF_OK = False

# In-memory session store: {doc_id: {filename, text, page_count, ...}}
_STORE: dict[str, dict] = {}


# ── Extraction ────────────────────────────────────────────────────────────────

def extract_pdf_text(file_bytes: bytes, filename: str) -> dict:
    """Extract text from a PDF. Returns info dict or error dict."""
    if not _PDF_OK:
        return {
            "error": "pypdf_missing",
            "message": "pypdf is not installed. Run: pip install pypdf",
        }

    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        pages_text = []
        full_text = ""

        for page in reader.pages:
            text = page.extract_text() or ""
            pages_text.append(text)
            full_text += text + "\n"

        if not full_text.strip():
            return {
                "error": "scanned_pdf",
                "message": (
                    "This PDF appears to be scanned or image-based. "
                    "OCR support can be added in a future version."
                ),
            }

        doc_id = str(uuid.uuid4())
        _STORE[doc_id] = {
            "filename": filename,
            "text": full_text,
            "page_count": len(reader.pages),
            "char_count": len(full_text),
        }

        return {
            "doc_id": doc_id,
            "filename": filename,
            "page_count": len(reader.pages),
            "char_count": len(full_text),
            "preview": full_text[:200].replace("\n", " "),
        }

    except Exception as e:
        return {"error": "extraction_failed",
                "message": f"PDF extraction failed: {str(e)[:120]}"}


# ── Store access ──────────────────────────────────────────────────────────────

def get_document(doc_id: str) -> Optional[dict]:
    return _STORE.get(doc_id)


def clear_document(doc_id: str) -> bool:
    if doc_id in _STORE:
        del _STORE[doc_id]
        return True
    return False


# ── Prompt builders ───────────────────────────────────────────────────────────

def _safe_context(text: str, max_chars: int = 4000) -> str:
    """Return at most max_chars of the document text for the AI prompt."""
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + f"\n\n[... document continues ({len(text):,} total chars) ...]"


def build_summarize_prompt(doc: dict) -> str:
    ctx = _safe_context(doc["text"])
    return f"""You are analyzing a document. Provide a structured summary.

Document: {doc["filename"]}
Content:
{ctx}

Provide:
1. Summary: A concise overview (2–4 sentences)
2. Key Points: Main ideas as bullet points
3. Action / Next Step: What someone reading this should do next

Be clear and helpful."""


def build_explain_prompt(doc: dict) -> str:
    ctx = _safe_context(doc["text"])
    return f"""Explain this document in simple, plain language.

Document: {doc["filename"]}
Content:
{ctx}

Answer:
- What is this about?
- What are the main points?
- What does it mean in plain everyday language?"""


def build_qa_prompt(doc: dict, question: str) -> str:
    ctx = _safe_context(doc["text"])
    return f"""Answer the question based strictly on the document content below.

Document: {doc["filename"]}
Content:
{ctx}

Question: {question}

Rules:
- Answer only from the document content above.
- If the answer is not in the document, say exactly:
  "I could not find that information in the uploaded PDF."
- Keep the answer concise and direct.

Answer:"""

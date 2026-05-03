"""
Document / PDF Router.

POST   /documents/upload       → upload + extract PDF text
POST   /documents/summarize    → summarize the uploaded PDF
POST   /documents/ask          → ask a question from the PDF
POST   /documents/explain      → explain the PDF simply
POST   /documents/save-insight → save a PDF insight to ChromaDB memory
DELETE /documents/clear        → remove PDF from session store

All AI calls use Hugging Face cloud API (no local models).
Full PDF text is NEVER logged or stored persistently unless the
user explicitly clicks "Save Insight to Memory".
"""

import time
from datetime import datetime
from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import JSONResponse

from services.document_service import (
    extract_pdf_text, get_document, clear_document,
    build_summarize_prompt, build_explain_prompt, build_qa_prompt,
)
from services.huggingface_service import call_hf_chat
from services.model_router import select_model
from services.memory_service import save_memory

router = APIRouter(prefix="/documents")

_MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB


# ── Upload ─────────────────────────────────────────────────────────────────────

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        return JSONResponse(
            {"error": "Only PDF files are supported currently."},
            status_code=400,
        )

    file_bytes = await file.read()
    if len(file_bytes) > _MAX_PDF_BYTES:
        return JSONResponse(
            {"error": "PDF too large. Maximum file size is 10 MB."},
            status_code=400,
        )

    result = extract_pdf_text(file_bytes, file.filename)

    if "error" in result:
        if result["error"] == "scanned_pdf":
            return JSONResponse(
                {"error": "scanned_pdf", "message": result["message"]},
                status_code=422,
            )
        return JSONResponse({"error": result.get("message", result["error"])}, status_code=500)

    return JSONResponse(result)


# ── Summarize ──────────────────────────────────────────────────────────────────

@router.post("/summarize")
async def summarize_document(doc_id: str = Form(...)):
    doc = get_document(doc_id)
    if not doc:
        return JSONResponse(
            {"error": "Document not found. Please upload the PDF again."},
            status_code=404,
        )

    t0 = time.time()
    model, _ = select_model("document_summary")
    prompt = build_summarize_prompt(doc)

    result = await call_hf_chat(model, [{"role": "user", "content": prompt}], max_tokens=700)

    if "error" in result:
        return JSONResponse({"error": result["message"]}, status_code=503)

    return JSONResponse({
        "summary": result["text"],
        "doc_id": doc_id,
        "filename": doc["filename"],
        "model": model,
        "latency_ms": round((time.time() - t0) * 1000),
    })


# ── Ask ────────────────────────────────────────────────────────────────────────

@router.post("/ask")
async def ask_document(
    doc_id: str = Form(...),
    question: str = Form(...),
):
    doc = get_document(doc_id)
    if not doc:
        return JSONResponse(
            {"error": "Document not found. Please upload the PDF again."},
            status_code=404,
        )

    t0 = time.time()
    model, _ = select_model("document_qa")
    prompt = build_qa_prompt(doc, question.strip())

    result = await call_hf_chat(model, [{"role": "user", "content": prompt}], max_tokens=500)

    if "error" in result:
        return JSONResponse({"error": result["message"]}, status_code=503)

    return JSONResponse({
        "answer": result["text"],
        "question": question,
        "doc_id": doc_id,
        "filename": doc["filename"],
        "model": model,
        "latency_ms": round((time.time() - t0) * 1000),
    })


# ── Explain simply ─────────────────────────────────────────────────────────────

@router.post("/explain")
async def explain_document(doc_id: str = Form(...)):
    doc = get_document(doc_id)
    if not doc:
        return JSONResponse(
            {"error": "Document not found. Please upload the PDF again."},
            status_code=404,
        )

    t0 = time.time()
    model, _ = select_model("document_summary")
    prompt = build_explain_prompt(doc)

    result = await call_hf_chat(model, [{"role": "user", "content": prompt}], max_tokens=500)

    if "error" in result:
        return JSONResponse({"error": result["message"]}, status_code=503)

    return JSONResponse({
        "explanation": result["text"],
        "doc_id": doc_id,
        "filename": doc["filename"],
        "model": model,
        "latency_ms": round((time.time() - t0) * 1000),
    })


# ── Save insight to memory ─────────────────────────────────────────────────────

@router.post("/save-insight")
async def save_insight(
    doc_id: str = Form(...),
    insight: str = Form(...),
    user_id: str = Form("default"),
):
    doc = get_document(doc_id)
    filename = doc["filename"] if doc else "unknown"

    # Save only the insight text — NOT the full PDF content
    content = f"[PDF Insight — {filename}]\n{insight}"
    metadata = {
        "type": "pdf_insight",
        "document_name": filename,
        "document_type": "pdf",
        "uploaded_at": datetime.utcnow().isoformat(),
        "user_id": user_id,
        "project_id": "default",  # TODO: multi-project support
    }

    saved_id = save_memory(content, metadata)
    return JSONResponse({"saved": True, "id": saved_id, "filename": filename})


# ── Clear ──────────────────────────────────────────────────────────────────────

@router.delete("/clear")
async def clear_document_context(doc_id: str):
    cleared = clear_document(doc_id)
    return JSONResponse({"cleared": cleared, "doc_id": doc_id})

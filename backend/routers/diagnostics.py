"""
Diagnostics Router — system health and feature tests.

GET  /diagnostics/providers   → provider key/status summary
POST /diagnostics/run-all     → run all safe automated tests
POST /diagnostics/test/backend
POST /diagnostics/test/chat
POST /diagnostics/test/memory
POST /diagnostics/test/gemini
POST /diagnostics/test/groq
POST /diagnostics/test/ollama
POST /diagnostics/test/huggingface

Each test returns:
  {name, status: PASS|FAIL|SKIPPED, provider, model, latency_ms, message, suggestion}
"""

import time
import logging
from fastapi import APIRouter
from fastapi.responses import JSONResponse

from services.provider_service import (
    get_all_providers_config,
    get_active_gemini_key, get_active_groq_key, get_active_key as get_hf_key,
)
from services.provider_router import route_chat
from services.ollama_service import check_ollama
from services.memory_service import save_memory, search_memory

router = APIRouter(prefix="/diagnostics")
logger = logging.getLogger(__name__)

_TEST_MESSAGES = [
    {"role": "system", "content": "You are a test assistant. Reply with exactly: OK"},
    {"role": "user",   "content": "Reply with exactly: OK"},
]


def _result(name: str, status: str, provider: str = "none", model: str = "none",
            latency_ms: int = 0, message: str = "", suggestion: str = "") -> dict:
    return {
        "name":        name,
        "status":      status,
        "provider":    provider,
        "model":       model,
        "latency_ms":  latency_ms,
        "message":     message,
        "suggestion":  suggestion,
    }


# ── Provider summary ──────────────────────────────────────────────────────────

@router.get("/providers")
async def get_providers_status():
    cfg = get_all_providers_config()
    ollama = await check_ollama()
    return JSONResponse({
        "providers": cfg,
        "ollama_running": ollama["running"],
        "ollama_models":  ollama["models"],
    })


# ── Individual tests ──────────────────────────────────────────────────────────

@router.post("/test/backend")
async def test_backend():
    return JSONResponse(_result(
        "Backend Health", "PASS", "backend", "fastapi",
        0, "Backend is reachable and responding.",
    ))


@router.post("/test/gemini")
async def test_gemini():
    from services.gemini_service import test_gemini_connection
    key = get_active_gemini_key()
    if not key:
        return JSONResponse(_result(
            "Gemini", "SKIPPED", "gemini", "none", 0,
            "No Gemini API key configured.",
            "Add your Gemini key in Provider Settings → Gemini tab.",
        ))
    t0 = time.time()
    r = await test_gemini_connection(key)
    ms = int((time.time() - t0) * 1000)
    if r.get("status") == "connected":
        return JSONResponse(_result("Gemini", "PASS", "gemini", "gemini-1.5-flash", ms, r["message"]))
    return JSONResponse(_result("Gemini", "FAIL", "gemini", "none", ms, r["message"],
                                "Check your Gemini API key at aistudio.google.com."))


@router.post("/test/groq")
async def test_groq():
    from services.groq_service import test_groq_connection
    key = get_active_groq_key()
    if not key:
        return JSONResponse(_result(
            "Groq", "SKIPPED", "groq", "none", 0,
            "No Groq API key configured.",
            "Add your Groq key in Provider Settings → Groq tab.",
        ))
    t0 = time.time()
    r = await test_groq_connection(key)
    ms = int((time.time() - t0) * 1000)
    if r.get("status") == "connected":
        return JSONResponse(_result("Groq", "PASS", "groq", "llama-3.1-8b-instant", ms, r["message"]))
    return JSONResponse(_result("Groq", "FAIL", "groq", "none", ms, r["message"],
                                "Check your Groq key at console.groq.com."))


@router.post("/test/ollama")
async def test_ollama():
    t0 = time.time()
    status = await check_ollama()
    ms = int((time.time() - t0) * 1000)
    if status["running"]:
        models = status["models"]
        model_str = models[0] if models else "none"
        return JSONResponse(_result(
            "Ollama", "PASS", "ollama", model_str, ms,
            f"Ollama running — {len(models)} model(s): {', '.join(models[:3]) or 'none'}",
        ))
    return JSONResponse(_result(
        "Ollama", "SKIPPED", "ollama", "none", ms,
        "Ollama is not running.",
        "Run: ollama serve  — then optionally: ollama pull phi3:mini",
    ))


@router.post("/test/huggingface")
async def test_huggingface():
    from services.huggingface_service import test_hf_connection
    key = get_hf_key()
    if not key:
        return JSONResponse(_result(
            "Hugging Face", "SKIPPED", "huggingface", "none", 0,
            "No Hugging Face API key configured.",
            "Add your HF key in Provider Settings → Hugging Face tab.",
        ))
    t0 = time.time()
    r = await test_hf_connection(key)
    ms = int((time.time() - t0) * 1000)
    if r.get("status") == "connected":
        return JSONResponse(_result("Hugging Face", "PASS", "huggingface", "Qwen2.5", ms, r["message"]))
    return JSONResponse(_result("Hugging Face", "FAIL", "huggingface", "none", ms, r["message"],
                                "Check your token at huggingface.co/settings/tokens."))


@router.post("/test/chat")
async def test_chat():
    t0 = time.time()
    result = await route_chat(_TEST_MESSAGES, preferred_provider="auto", max_tokens=20)
    ms = int((time.time() - t0) * 1000)
    if "error" in result:
        return JSONResponse(_result(
            "Auto Chat", "FAIL", "none", "none", ms,
            result.get("message", "No provider available."),
            "Add a Gemini or Groq key, or run Ollama with a small model.",
        ))
    return JSONResponse(_result(
        "Auto Chat", "PASS",
        result.get("provider", "unknown"),
        result.get("model", "unknown"),
        ms, f"Response: {result['text'][:80]}",
    ))


@router.post("/test/memory")
async def test_memory():
    t0 = time.time()
    try:
        save_memory("diagnostics_test_entry_xyz", {"type": "diagnostic"})
        results = search_memory("diagnostics_test_entry_xyz", n_results=1)
        ms = int((time.time() - t0) * 1000)
        if results:
            return JSONResponse(_result("Memory", "PASS", "chromadb", "local", ms,
                                        "Memory save + search working."))
        return JSONResponse(_result("Memory", "FAIL", "chromadb", "local", ms,
                                    "Memory saved but search returned no results.",
                                    "Check ChromaDB at D:/AI/perspicacious-ai/memory/chroma"))
    except Exception as e:
        ms = int((time.time() - t0) * 1000)
        return JSONResponse(_result("Memory", "FAIL", "chromadb", "local", ms,
                                    f"Memory error: {str(e)[:100]}",
                                    "Ensure the memory/chroma directory is writable."))


@router.post("/test/vision")
async def test_vision():
    return JSONResponse(_result(
        "Image/Vision", "SKIPPED", "none", "none", 0,
        "Vision test requires an actual image upload.",
        "Upload an image in the Vision Feed panel and send a chat message.",
    ))


@router.post("/test/camera")
async def test_camera():
    return JSONResponse(_result(
        "Camera Preview", "SKIPPED", "none", "none", 0,
        "Camera is a frontend-only feature — cannot be tested from backend.",
        "Click the camera icon in the Vision Feed panel to verify.",
    ))


@router.post("/test/voice")
async def test_voice():
    return JSONResponse(_result(
        "Voice / TTS", "SKIPPED", "none", "none", 0,
        "Voice test requires audio output — not available via API.",
        "Use the mic button in the chat panel to test voice input.",
    ))


@router.post("/test/pdf")
async def test_pdf():
    return JSONResponse(_result(
        "PDF Q&A", "SKIPPED", "none", "none", 0,
        "PDF test requires an uploaded document.",
        "Upload a PDF in the Document Reader panel to test Q&A.",
    ))


# ── Run all safe tests ────────────────────────────────────────────────────────

@router.post("/run-all")
async def run_all():
    """Run all automated (non-upload-required) tests in sequence."""
    tests = []

    async def run(coro):
        r = await coro
        # Extract JSONResponse body
        if hasattr(r, "body"):
            import json
            tests.append(json.loads(r.body))
        return r

    await run(test_backend())
    await run(test_gemini())
    await run(test_groq())
    await run(test_ollama())
    await run(test_huggingface())
    await run(test_chat())
    await run(test_memory())
    await run(test_vision())
    await run(test_camera())
    await run(test_voice())
    await run(test_pdf())

    passed  = sum(1 for t in tests if t["status"] == "PASS")
    failed  = sum(1 for t in tests if t["status"] == "FAIL")
    skipped = sum(1 for t in tests if t["status"] == "SKIPPED")

    return JSONResponse({
        "tests":   tests,
        "summary": {"passed": passed, "failed": failed, "skipped": skipped, "total": len(tests)},
    })

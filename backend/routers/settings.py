"""
Provider Settings Router — manages BYOK keys for Gemini, Groq, and Hugging Face.

Legacy HF endpoints kept for backwards compatibility:
  GET    /settings/provider
  POST   /settings/provider
  DELETE /settings/provider
  POST   /settings/test-provider

New multi-provider endpoints:
  GET    /settings/providers         → all provider configs (masked)
  POST   /settings/providers/mode    → set preferred provider + model mode

  POST   /settings/gemini/key        → save Gemini key
  DELETE /settings/gemini/key        → clear Gemini key
  POST   /settings/gemini/test       → test Gemini key

  POST   /settings/groq/key          → save Groq key
  DELETE /settings/groq/key          → clear Groq key
  POST   /settings/groq/test         → test Groq key

  GET    /settings/ollama/status     → Ollama running status + models
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.provider_service import (
    get_provider_config, save_provider_config, delete_provider_key, get_active_key,
    get_all_providers_config, save_preferred_provider,
    get_active_gemini_key, save_gemini_key, delete_gemini_key,
    get_active_groq_key, save_groq_key, delete_groq_key,
)
from services.huggingface_service import test_hf_connection
from services.gemini_service import test_gemini_connection
from services.groq_service import test_groq_connection
from services.ollama_service import check_ollama

router = APIRouter(prefix="/settings")


# ── Pydantic models ───────────────────────────────────────────────────────────

class SaveKeyRequest(BaseModel):
    api_key: str


class SaveProviderRequest(BaseModel):
    hf_api_key: str
    model_mode: str = "auto"


class TestProviderRequest(BaseModel):
    api_key: str


class ProviderModeRequest(BaseModel):
    preferred_provider: str = "auto"
    model_mode: str = "auto"


# ── All-providers ─────────────────────────────────────────────────────────────

@router.get("/providers")
async def get_providers():
    return JSONResponse(get_all_providers_config())


@router.post("/providers/mode")
async def set_provider_mode(req: ProviderModeRequest):
    save_preferred_provider(req.preferred_provider)
    return JSONResponse({"ok": True, "preferred_provider": req.preferred_provider})


# ── Gemini ────────────────────────────────────────────────────────────────────

@router.post("/gemini/key")
async def save_gemini(req: SaveKeyRequest):
    key = req.api_key.strip()
    if not key:
        return JSONResponse({"error": "API key cannot be empty."}, status_code=400)
    save_gemini_key(key)
    return JSONResponse({"ok": True, "message": "Gemini key saved."})


@router.delete("/gemini/key")
async def clear_gemini():
    delete_gemini_key()
    return JSONResponse({"ok": True, "message": "Gemini key cleared."})


@router.post("/gemini/test")
async def test_gemini(req: TestProviderRequest):
    key = req.api_key.strip() or get_active_gemini_key()
    result = await test_gemini_connection(key)
    result["ok"] = result.get("status") == "connected"
    result["provider"] = "gemini"
    return JSONResponse(result)


# ── Groq ──────────────────────────────────────────────────────────────────────

@router.post("/groq/key")
async def save_groq(req: SaveKeyRequest):
    key = req.api_key.strip()
    if not key:
        return JSONResponse({"error": "API key cannot be empty."}, status_code=400)
    save_groq_key(key)
    return JSONResponse({"ok": True, "message": "Groq key saved."})


@router.delete("/groq/key")
async def clear_groq():
    delete_groq_key()
    return JSONResponse({"ok": True, "message": "Groq key cleared."})


@router.post("/groq/test")
async def test_groq(req: TestProviderRequest):
    key = req.api_key.strip() or get_active_groq_key()
    result = await test_groq_connection(key)
    result["ok"] = result.get("status") == "connected"
    result["provider"] = "groq"
    return JSONResponse(result)


# ── Ollama ────────────────────────────────────────────────────────────────────

@router.get("/ollama/status")
async def get_ollama_status():
    status = await check_ollama()
    return JSONResponse({
        "running": status["running"],
        "models": status["models"],
        "model_count": len(status["models"]),
        "message": (
            f"Ollama running — {len(status['models'])} model(s) available"
            if status["running"]
            else "Ollama not running. Start with: ollama serve"
        ),
    })


# ── Legacy HF endpoints (backwards compatible) ────────────────────────────────

@router.get("/provider")
async def get_provider():
    return JSONResponse(get_provider_config())


@router.post("/provider")
async def save_provider(req: SaveProviderRequest):
    key = req.hf_api_key.strip()
    if not key:
        return JSONResponse({"error": "API key cannot be empty."}, status_code=400)
    result = save_provider_config(key, req.model_mode)
    return JSONResponse(result)


@router.delete("/provider")
async def delete_provider():
    result = delete_provider_key()
    return JSONResponse(result)


@router.post("/test-provider")
async def test_provider(req: TestProviderRequest):
    cfg = get_provider_config()
    key = req.api_key.strip() or get_active_key()
    result = await test_hf_connection(key)
    result["ok"] = result.get("status") == "connected"
    result["provider"] = "huggingface"
    result["byok_active"] = cfg.get("has_customer_key", False)
    result["saved_key_exists"] = bool(get_active_key())
    result["validation_method"] = "whoami-v2"
    return JSONResponse(result)

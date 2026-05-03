"""
Central Provider Router.

Routing order for chat/text:  Gemini → Groq → Ollama → Hugging Face
Routing order for vision:     Gemini → Hugging Face → Ollama vision

Usage:
    from services.provider_router import route_chat, route_vision
    result = await route_chat(messages)
    result = await route_vision(image_bytes, prompt)
"""

import logging
from services.provider_service import (
    get_active_gemini_key, get_active_groq_key, get_active_key as get_hf_key,
    get_preferred_provider,
)

logger = logging.getLogger(__name__)

_NO_CHAT_MSG = (
    "No chat provider is currently available. "
    "Add a Gemini or Groq API key in Provider Settings, "
    "or run Ollama with a small model: ollama pull phi3:mini"
)

_NO_VISION_MSG = (
    "Vision provider unavailable. "
    "Add a Gemini API key for image analysis. Camera preview still works."
)

# Ollama text models — preferred in this order (non-vision)
_OLLAMA_TEXT_PREFERRED = ["phi3", "llama3.2", "qwen2.5", "mistral", "gemma"]


def _pick_ollama_text_model(models: list[str]) -> str | None:
    """Return the best non-vision Ollama text model from available list."""
    non_vision = [m for m in models if "vision" not in m.lower() and "llava" not in m.lower()]
    if not non_vision:
        return None
    for pref in _OLLAMA_TEXT_PREFERRED:
        for m in non_vision:
            if pref in m.lower():
                return m
    return non_vision[0]


def _pick_ollama_vision_model(models: list[str]) -> str | None:
    for m in models:
        if "vision" in m.lower() or "llava" in m.lower():
            return m
    return None


async def route_chat(
    messages: list,
    preferred_provider: str = "auto",
    max_tokens: int = 512,
) -> dict:
    """
    Route a chat request to the best available provider.
    Returns {"text": ..., "model": ..., "provider": ...} or {"error": ..., "message": ...}.
    """
    from services.gemini_service import call_gemini_chat
    from services.groq_service import call_groq_chat
    from services.huggingface_service import call_hf_chat_with_fallback
    from services.ollama_service import check_ollama, chat_ollama

    # Determine provider order
    if preferred_provider == "auto":
        preferred_provider = get_preferred_provider()

    if preferred_provider == "gemini":
        providers = ["gemini"]
    elif preferred_provider == "groq":
        providers = ["groq"]
    elif preferred_provider == "ollama":
        providers = ["ollama"]
    elif preferred_provider == "huggingface":
        providers = ["huggingface"]
    else:
        # Auto: build ordered list from what's configured
        providers = []
        if get_active_gemini_key():
            providers.append("gemini")
        if get_active_groq_key():
            providers.append("groq")
        providers.append("ollama")  # always try Ollama (free/local)
        if get_hf_key():
            providers.append("huggingface")

    for provider in providers:
        result = None

        if provider == "gemini":
            result = await call_gemini_chat(messages, max_tokens)

        elif provider == "groq":
            result = await call_groq_chat(messages, max_tokens)

        elif provider == "ollama":
            status = await check_ollama()
            if status["running"] and status["models"]:
                model = _pick_ollama_text_model(status["models"])
                if model:
                    result = await chat_ollama(model, messages, max_tokens)
                else:
                    logger.info("Ollama: no text model found (only vision models?)")
                    continue
            else:
                continue  # Ollama not running or no models — skip silently

        elif provider == "huggingface":
            result = await call_hf_chat_with_fallback(messages, max_tokens)

        if result and "error" not in result:
            logger.info("route_chat success via %s", provider)
            return result

        if result:
            # Stop on key/rate errors — switching providers won't fix them
            if result.get("error") in ("invalid_key", "rate_limit"):
                return result
            logger.info("route_chat: %s returned error=%s, trying next", provider, result.get("error"))

    return {"error": "no_provider", "message": _NO_CHAT_MSG}


async def route_vision(
    image_bytes: bytes,
    prompt: str,
    preferred_provider: str = "auto",
) -> dict:
    """
    Route a vision request to the best available provider.
    Returns {"text": ..., "model": ..., "provider": ...} or {"error": ..., "message": ...}.
    """
    from services.gemini_service import call_gemini_vision
    from services.huggingface_service import call_hf_vision
    from services.ollama_service import check_ollama, vision_analyze
    from config import HF_VISION_SAFE

    providers = []
    if get_active_gemini_key():
        providers.append("gemini")
    if get_hf_key():
        providers.append("huggingface")
    providers.append("ollama")  # always try (if vision model installed)

    for provider in providers:
        result = None

        if provider == "gemini":
            result = await call_gemini_vision(image_bytes, prompt)

        elif provider == "huggingface":
            result = await call_hf_vision(HF_VISION_SAFE, image_bytes, prompt)

        elif provider == "ollama":
            status = await check_ollama()
            if status["running"]:
                vm = _pick_ollama_vision_model(status["models"])
                if vm:
                    text = await vision_analyze(image_bytes, prompt)
                    if text and not text.startswith("Ollama") and not text.startswith("Vision model"):
                        return {"text": text, "model": vm, "provider": "ollama"}
            continue

        if result and "error" not in result:
            return result

        if result and result.get("error") in ("invalid_key", "rate_limit"):
            return result

    return {"error": "no_vision_provider", "message": _NO_VISION_MSG}

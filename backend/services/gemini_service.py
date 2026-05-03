"""
Google Gemini Provider Service.

Chat/text: POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}
Vision:    Same endpoint with inline_data image part.
Test:      GET  https://generativelanguage.googleapis.com/v1beta/models?key={key}
"""

import logging
import base64
import httpx

logger = logging.getLogger(__name__)

_GEMINI_BASE   = "https://generativelanguage.googleapis.com/v1beta"
_CHAT_MODELS   = ["gemini-1.5-flash", "gemini-1.5-flash-8b", "gemini-2.0-flash"]
_VISION_MODELS = ["gemini-1.5-flash", "gemini-2.0-flash"]


def _chat_url(model: str, key: str) -> str:
    return f"{_GEMINI_BASE}/models/{model}:generateContent?key={key}"


def _messages_to_gemini(messages: list) -> tuple[list, str]:
    """Convert OpenAI-style messages → (contents, systemInstruction_text)."""
    contents, system_text = [], ""
    for msg in messages:
        role    = msg.get("role", "user")
        content = msg.get("content", "")
        if role == "system":
            system_text = content
            continue
        gem_role = "user" if role == "user" else "model"
        if isinstance(content, str):
            contents.append({"role": gem_role, "parts": [{"text": content}]})
    return contents, system_text


def _build_payload(contents: list, system_text: str, max_tokens: int) -> dict:
    payload: dict = {
        "contents": contents,
        "generationConfig": {"maxOutputTokens": max_tokens, "temperature": 0.7},
    }
    if system_text:
        payload["systemInstruction"] = {"parts": [{"text": system_text}]}
    return payload


def _extract_text(data: dict) -> str | None:
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        return None


async def call_gemini_chat(
    messages: list,
    max_tokens: int = 512,
    api_key: str | None = None,
) -> dict:
    """
    Send a chat request to Gemini. Tries each model in _CHAT_MODELS on 400/503.
    Returns {"text": "...", "model": "...", "provider": "gemini"} or {"error": ...}.
    """
    from services.provider_service import get_active_gemini_key
    key = api_key or get_active_gemini_key()
    if not key:
        return {"error": "no_key", "message": "Add your Gemini API key in Provider Settings."}

    contents, system_text = _messages_to_gemini(messages)
    if not contents:
        return {"error": "invalid_input", "message": "No user message to send."}

    payload = _build_payload(contents, system_text, max_tokens)

    for model in _CHAT_MODELS:
        url = _chat_url(model, key)
        logger.info("Gemini chat: model=%s", model)
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                r = await client.post(url, json=payload)
        except httpx.TimeoutException:
            logger.warning("Gemini timeout: model=%s", model)
            continue
        except Exception as e:
            logger.error("Gemini exception: %s", str(e)[:100])
            continue

        if r.status_code == 200:
            text = _extract_text(r.json())
            if text:
                logger.info("Gemini chat success: model=%s", model)
                return {"text": text, "model": model, "provider": "gemini"}
            continue
        if r.status_code in (401, 403):
            return {"error": "invalid_key", "message": "Invalid Gemini API key. Check your key at aistudio.google.com."}
        if r.status_code == 429:
            return {"error": "rate_limit", "message": "Gemini rate limit reached. Please wait and retry."}
        logger.warning("Gemini %d: model=%s body=%.200s", r.status_code, model, r.text)

    return {"error": "model_unavailable",
            "message": "Gemini models unavailable. Check your key or quota at aistudio.google.com."}


async def call_gemini_vision(
    image_bytes: bytes,
    prompt: str,
    api_key: str | None = None,
) -> dict:
    """Send image + prompt to Gemini vision."""
    from services.provider_service import get_active_gemini_key
    key = api_key or get_active_gemini_key()
    if not key:
        return {"error": "no_key", "message": "Add your Gemini API key for vision analysis."}

    b64 = base64.b64encode(image_bytes).decode()
    payload = {
        "contents": [{
            "parts": [
                {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                {"text": prompt},
            ]
        }],
        "generationConfig": {"maxOutputTokens": 512, "temperature": 0.4},
    }

    for model in _VISION_MODELS:
        url = _chat_url(model, key)
        logger.info("Gemini vision: model=%s", model)
        try:
            async with httpx.AsyncClient(timeout=90) as client:
                r = await client.post(url, json=payload)
        except httpx.TimeoutException:
            continue
        except Exception as e:
            logger.error("Gemini vision exception: %s", str(e)[:100])
            continue

        if r.status_code == 200:
            text = _extract_text(r.json())
            if text:
                return {"text": text, "model": model, "provider": "gemini"}
            continue
        if r.status_code in (401, 403):
            return {"error": "invalid_key", "message": "Invalid Gemini API key."}
        if r.status_code == 429:
            return {"error": "rate_limit", "message": "Gemini rate limit reached."}
        logger.warning("Gemini vision %d: model=%s", r.status_code, model)

    return {"error": "vision_unavailable",
            "message": "Gemini vision unavailable. Try again or check your quota."}


async def test_gemini_connection(api_key: str) -> dict:
    """Validate a Gemini key by listing models — never calls a generation endpoint."""
    if not api_key:
        return {"status": "missing", "message": "No Gemini API key provided."}

    url = f"{_GEMINI_BASE}/models?key={api_key}"
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(url)
    except httpx.TimeoutException:
        return {"status": "error", "message": "Gemini connection timed out."}
    except Exception as e:
        return {"status": "error", "message": f"Gemini error: {str(e)[:80]}"}

    if r.status_code == 200:
        models = [m.get("name", "").split("/")[-1]
                  for m in r.json().get("models", [])
                  if "generateContent" in m.get("supportedGenerationMethods", [])][:4]
        return {
            "status": "connected",
            "message": f"Gemini key is valid. Available: {', '.join(models) or 'flash models'}",
        }
    if r.status_code in (400, 401, 403):
        return {"status": "invalid", "message": "Invalid Gemini API key. Get one at aistudio.google.com."}
    return {"status": "error", "message": f"Gemini returned {r.status_code}."}

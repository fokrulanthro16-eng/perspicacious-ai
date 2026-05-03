"""
Groq Provider Service.

OpenAI-compatible endpoint:
POST https://api.groq.com/openai/v1/chat/completions
Authorization: Bearer {key}

Good for: fast chat, reasoning, PDF Q&A from extracted text.
NOT suitable for image/vision.
"""

import logging
import httpx

logger = logging.getLogger(__name__)

_GROQ_URL    = "https://api.groq.com/openai/v1/chat/completions"
_GROQ_MODELS = ["llama-3.1-8b-instant", "llama-3.3-70b-versatile", "gemma2-9b-it"]


def _headers(key: str) -> dict:
    return {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}


async def call_groq_chat(
    messages: list,
    max_tokens: int = 512,
    api_key: str | None = None,
) -> dict:
    """
    Send a chat request to Groq. Tries each model in _GROQ_MODELS on 400/503.
    Returns {"text": "...", "model": "...", "provider": "groq"} or {"error": ...}.
    """
    from services.provider_service import get_active_groq_key
    key = api_key or get_active_groq_key()
    if not key:
        return {"error": "no_key", "message": "Add your Groq API key in Provider Settings."}

    for model in _GROQ_MODELS:
        payload = {
            "model": model,
            "messages": messages,
            "max_tokens": max_tokens,
            "temperature": 0.7,
            "stream": False,
        }
        logger.info("Groq chat: model=%s", model)
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                r = await client.post(_GROQ_URL, json=payload, headers=_headers(key))
        except httpx.TimeoutException:
            logger.warning("Groq timeout: model=%s", model)
            continue
        except Exception as e:
            logger.error("Groq exception: %s", str(e)[:100])
            continue

        if r.status_code == 200:
            try:
                text = r.json()["choices"][0]["message"]["content"]
                logger.info("Groq chat success: model=%s", model)
                return {"text": text, "model": model, "provider": "groq"}
            except (KeyError, IndexError):
                continue
        if r.status_code in (401, 403):
            return {"error": "invalid_key", "message": "Invalid Groq API key. Check console.groq.com."}
        if r.status_code == 429:
            return {"error": "rate_limit", "message": "Groq rate limit reached. Please wait and retry."}
        logger.warning("Groq %d: model=%s body=%.200s", r.status_code, model, r.text)

    return {"error": "model_unavailable",
            "message": "Groq models unavailable. Check your key at console.groq.com."}


async def test_groq_connection(api_key: str) -> dict:
    """Test a Groq key with a minimal chat request."""
    if not api_key:
        return {"status": "missing", "message": "No Groq API key provided."}

    payload = {
        "model": "llama-3.1-8b-instant",
        "messages": [{"role": "user", "content": "hi"}],
        "max_tokens": 5,
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(_GROQ_URL, json=payload, headers=_headers(api_key))
    except httpx.TimeoutException:
        return {"status": "error", "message": "Groq connection timed out."}
    except Exception as e:
        return {"status": "error", "message": f"Groq error: {str(e)[:80]}"}

    if r.status_code == 200:
        return {"status": "connected", "message": "Groq key is valid. Fast inference ready."}
    if r.status_code == 429:
        return {"status": "connected", "message": "Groq key valid (rate limited — try again shortly)."}
    if r.status_code in (401, 403):
        return {"status": "invalid", "message": "Invalid Groq API key. Get one at console.groq.com."}
    return {"status": "error", "message": f"Groq returned {r.status_code}."}

import httpx
import base64
import json
import logging
from config import OLLAMA_BASE_URL, VISION_MODEL, REASONING_MODEL

logger = logging.getLogger(__name__)


async def check_ollama() -> dict:
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            if r.status_code == 200:
                models = [m["name"] for m in r.json().get("models", [])]
                return {"running": True, "models": models}
    except Exception:
        pass
    return {"running": False, "models": []}


async def vision_analyze(image_bytes: bytes, prompt: str) -> str:
    status = await check_ollama()
    if not status["running"]:
        return "Ollama is not running. Please run: ollama serve"

    available = status["models"]
    vision_available = any(VISION_MODEL in m for m in available)
    if not vision_available:
        return f"Vision model not found. Run: ollama pull {VISION_MODEL}"

    b64 = base64.b64encode(image_bytes).decode()
    payload = {
        "model": VISION_MODEL,
        "prompt": prompt,
        "images": [b64],
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            r = await client.post(f"{OLLAMA_BASE_URL}/api/generate", json=payload)
            r.raise_for_status()
            return r.json().get("response", "No response from vision model.")
    except Exception as e:
        return f"Vision error: {str(e)}"


async def reason(prompt: str) -> str:
    status = await check_ollama()
    if not status["running"]:
        return "Ollama is not running. Please run: ollama serve"

    available = status["models"]
    reason_available = any(REASONING_MODEL in m for m in available)
    if not reason_available:
        # fallback to any available model
        if available:
            model = available[0]
        else:
            return f"No models available. Run: ollama pull {REASONING_MODEL}"
    else:
        model = REASONING_MODEL

    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            r = await client.post(f"{OLLAMA_BASE_URL}/api/generate", json=payload)
            r.raise_for_status()
            return r.json().get("response", "No response from reasoning model.")
    except Exception as e:
        return f"Reasoning error: {str(e)}"


async def chat_ollama(model: str, messages: list, max_tokens: int = 512) -> dict:
    """
    Send OpenAI-style messages to Ollama /api/chat.
    Returns {"text": "...", "model": "...", "provider": "ollama"} or {"error": ...}.
    """
    payload = {
        "model": model,
        "messages": messages,
        "stream": False,
        "options": {"num_predict": max_tokens},
    }
    logger.info("Ollama chat: model=%s", model)
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            r = await client.post(f"{OLLAMA_BASE_URL}/api/chat", json=payload)
            r.raise_for_status()
            text = r.json().get("message", {}).get("content", "")
            if text:
                return {"text": text, "model": model, "provider": "ollama"}
            return {"error": "empty_response", "message": "Ollama returned empty response."}
    except httpx.TimeoutException:
        return {"error": "timeout", "message": "Ollama request timed out."}
    except Exception as e:
        return {"error": "ollama_error", "message": f"Ollama error: {str(e)[:100]}"}


async def stream_reason(prompt: str):
    status = await check_ollama()
    if not status["running"]:
        yield "Ollama is not running. Please run: ollama serve"
        return

    available = status["models"]
    if not available:
        yield f"No models found. Run: ollama pull {REASONING_MODEL}"
        return

    model = next((m for m in available if REASONING_MODEL in m), available[0])
    payload = {"model": model, "prompt": prompt, "stream": True}

    try:
        async with httpx.AsyncClient(timeout=180) as client:
            async with client.stream("POST", f"{OLLAMA_BASE_URL}/api/generate", json=payload) as resp:
                async for line in resp.aiter_lines():
                    if line:
                        try:
                            data = json.loads(line)
                            token = data.get("response", "")
                            if token:
                                yield token
                            if data.get("done"):
                                break
                        except Exception:
                            pass
    except Exception as e:
        yield f"Stream error: {str(e)}"

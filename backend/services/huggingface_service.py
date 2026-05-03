"""
Hugging Face Inference Service.

Token validation:  GET  https://huggingface.co/api/whoami-v2
Chat (text):       POST https://router.huggingface.co/v1/chat/completions
Vision:            POST https://router.huggingface.co/v1/chat/completions  (image_url content)

Model is passed in the request body as {"model": "Qwen/...", ...}.
"""

import logging
import httpx
import base64
from services.provider_service import get_active_key
from config import HF_TEXT_SAFE

logger = logging.getLogger(__name__)

_HF_ROUTER_URL = "https://router.huggingface.co/v1/chat/completions"
_HF_WHOAMI_URL = "https://huggingface.co/api/whoami-v2"

# Fallback chain — tried in order when the preferred model returns a model error
_FALLBACK_MODELS = [
    "Qwen/Qwen2.5-1.5B-Instruct",
    "Qwen/Qwen2.5-0.5B-Instruct",
    "microsoft/Phi-3-mini-4k-instruct",
    "meta-llama/Llama-3.2-3B-Instruct",
]

_UNAVAILABLE_MSG = (
    "Model/provider endpoint unavailable. Your Hugging Face key is valid, "
    "but the selected model/provider is not available for this account. "
    "Try saving your key again or check your Hugging Face subscription."
)


def _headers(key: str) -> dict:
    return {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def _map_error(status: int, body: str) -> dict:
    if status == 400:
        return {"error": "model_unavailable", "message": _UNAVAILABLE_MSG}
    if status == 401:
        return {
            "error": "invalid_key",
            "message": "Invalid API key. Please check your Hugging Face API key in Provider Settings.",
        }
    if status == 404:
        return {"error": "model_unavailable", "message": _UNAVAILABLE_MSG}
    if status == 422:
        return {"error": "model_unavailable", "message": _UNAVAILABLE_MSG}
    if status == 429:
        return {
            "error": "rate_limit",
            "message": "Rate limit or credit limit reached. Please wait or check your Hugging Face account.",
        }
    if status == 503:
        return {
            "error": "model_loading",
            "message": "Model is loading on Hugging Face servers. Please retry in ~20 seconds.",
        }
    return {
        "error": "api_error",
        "message": f"Hugging Face API returned {status}. Please try again.",
    }


async def call_hf_chat(
    model: str,
    messages: list,
    max_tokens: int = 512,
    api_key: str | None = None,
) -> dict:
    """
    Call HF Inference Providers chat completions endpoint.
    Returns {"text": "...", "model": "..."} on success or {"error": "...", "message": "..."}.
    """
    key = api_key or get_active_key()
    if not key:
        return {
            "error": "no_key",
            "message": "Add your Hugging Face API key to activate cloud AI.",
        }

    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": 0.7,
        "stream": False,
    }

    logger.info("HF chat request: model=%s endpoint=%s", model, _HF_ROUTER_URL)

    try:
        async with httpx.AsyncClient(timeout=90) as client:
            r = await client.post(_HF_ROUTER_URL, json=payload, headers=_headers(key))
            if r.status_code != 200:
                logger.warning(
                    "HF chat failed: model=%s status=%d body=%.300s",
                    model, r.status_code, r.text,
                )
                return _map_error(r.status_code, r.text)
            data = r.json()
            content = data["choices"][0]["message"]["content"]
            logger.info("HF chat success: model=%s", model)
            return {"text": content, "model": model}
    except httpx.TimeoutException:
        logger.warning("HF chat timeout: model=%s", model)
        return {
            "error": "timeout",
            "message": "Request timed out. The model may be busy — please try again.",
        }
    except Exception as e:
        logger.error("HF chat exception: model=%s error=%s", model, str(e)[:120])
        return {"error": "api_error", "message": f"Hugging Face API error: {str(e)[:120]}"}


async def call_hf_chat_with_fallback(
    messages: list,
    max_tokens: int = 512,
    preferred_model: str | None = None,
    api_key: str | None = None,
) -> dict:
    """
    Try preferred_model first, then work through _FALLBACK_MODELS in order.
    Stops early on key/rate-limit errors. Returns the last error if all fail.
    """
    # Build deduped ordered model list
    models_to_try: list[str] = []
    seen: set[str] = set()
    for m in ([preferred_model] if preferred_model else []) + _FALLBACK_MODELS:
        if m and m not in seen:
            models_to_try.append(m)
            seen.add(m)

    last_result: dict = {"error": "model_unavailable", "message": _UNAVAILABLE_MSG}

    for model in models_to_try:
        result = await call_hf_chat(model, messages, max_tokens, api_key)
        if "error" not in result:
            return result
        last_result = result
        # Stop immediately for errors that won't be fixed by trying another model
        if result.get("error") in ("invalid_key", "no_key", "rate_limit"):
            break

    return last_result


async def call_hf_vision(
    model: str,
    image_bytes: bytes,
    prompt: str,
    api_key: str | None = None,
) -> dict:
    """
    Call HF vision model with an image + text prompt via the router endpoint.
    Returns {"text": "..."} on success or {"error": "...", "message": "..."}.
    """
    key = api_key or get_active_key()
    if not key:
        return {
            "error": "no_key",
            "message": "Add your Hugging Face API key to activate cloud AI vision.",
        }

    b64 = base64.b64encode(image_bytes).decode()

    messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
                },
                {"type": "text", "text": prompt},
            ],
        }
    ]

    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": 512,
        "temperature": 0.7,
        "stream": False,
    }

    logger.info("HF vision request: model=%s", model)

    try:
        async with httpx.AsyncClient(timeout=90) as client:
            r = await client.post(_HF_ROUTER_URL, json=payload, headers=_headers(key))
            if r.status_code != 200:
                logger.warning(
                    "HF vision failed: model=%s status=%d body=%.300s",
                    model, r.status_code, r.text,
                )
                return _map_error(r.status_code, r.text)
            data = r.json()
            content = data["choices"][0]["message"]["content"]
            return {"text": content, "model": model}
    except httpx.TimeoutException:
        return {"error": "timeout", "message": "Vision request timed out. Please try again."}
    except Exception as e:
        return {"error": "api_error", "message": f"Vision API error: {str(e)[:120]}"}


async def test_hf_connection(api_key: str) -> dict:
    """
    Validate a HF token using the whoami-v2 endpoint only.
    Never calls a model endpoint. Returns hf_status_code for transparency.
    """
    if not api_key:
        return {
            "status": "missing",
            "message": "No API key provided.",
            "hf_status_code": 0,
        }

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(
                _HF_WHOAMI_URL,
                headers={"Authorization": f"Bearer {api_key}"},
            )
            if r.status_code == 200:
                username = r.json().get("name", "unknown")
                return {
                    "status": "connected",
                    "message": f"Hugging Face key is valid. Logged in as: {username}",
                    "hf_status_code": 200,
                }
            if r.status_code == 401:
                return {
                    "status": "invalid",
                    "message": "Invalid API key. Check your token at huggingface.co/settings/tokens.",
                    "hf_status_code": 401,
                }
            return {
                "status": "error",
                "message": f"Hugging Face returned {r.status_code} during validation.",
                "hf_status_code": r.status_code,
            }
    except httpx.TimeoutException:
        return {
            "status": "error",
            "message": "Validation timed out. Check your internet connection.",
            "hf_status_code": 0,
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Validation error: {str(e)[:100]}",
            "hf_status_code": 0,
        }

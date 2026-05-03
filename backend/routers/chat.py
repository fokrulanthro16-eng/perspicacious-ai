"""
Chat Router — uses the central Provider Router to handle all requests.

Provider order (auto mode):  Gemini → Groq → Ollama → Hugging Face
Vision order:                Gemini → Hugging Face → Ollama vision
"""

import time
from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import JSONResponse
from typing import Optional

from services.provider_router import route_chat, route_vision
from services.model_router import classify_task, select_model, build_model_metadata
from services.provider_service import get_all_providers_config, get_preferred_provider
from services.memory_service import save_memory, search_memory
from services.voice_service import text_to_speech
from prompts.system_prompts import SYSTEM_PROMPT, VISION_PROMPT

router = APIRouter()

_NO_PROVIDER_HINT = (
    "No chat provider available. "
    "Add a Gemini or Groq API key in Provider Settings, "
    "or run Ollama with a small model."
)

# Keywords that mark a memory as setup/debug context — filtered unless the user asks about them
_SETUP_MEMORY_KEYWORDS = (
    "ollama pull", "ollama serve", "ollama run", "hermes3", "phi3", "llama3",
    "api key", "provider settings", "groq key", "gemini key", "hugging face key",
    "diagnostics", "test provider", "call_hf_", "no models found", "run: ollama",
)

# Phrases stripped from AI responses if they appear in non-setup answers
_STRIP_RESPONSE_PHRASES = (
    "ollama pull", "ollama serve", "ollama run",
    "hermes3", "run: ollama",
    "command has been executed",
    "the command was executed",
)


def _is_setup_topic(message: str) -> bool:
    """True when the user is asking about providers, setup, or configuration."""
    lower = message.lower()
    return any(kw in lower for kw in (
        "ollama", "provider", "api key", "setup", "configure", "install",
        "gemini", "groq", "hugging face", "model", "hermes", "diagnostics",
    ))


def _filter_memories(memories: list, message: str) -> list:
    """Remove setup/debug memories unless the user is asking about those topics."""
    if _is_setup_topic(message):
        return memories
    return [
        m for m in memories
        if not any(kw in m.get("content", "").lower() for kw in _SETUP_MEMORY_KEYWORDS)
    ]


def _clean_response(text: str, is_setup_query: bool) -> str:
    """Strip provider setup phrases from responses when the user asked a normal question."""
    if is_setup_query:
        return text
    lines = text.split("\n")
    cleaned = [
        line for line in lines
        if not any(phrase in line.lower() for phrase in _STRIP_RESPONSE_PHRASES)
    ]
    return "\n".join(cleaned).strip() or text


@router.post("/chat")
async def chat(
    message: str = Form(""),
    lang: str = Form("en"),
    generate_audio: str = Form("false"),
    image: Optional[UploadFile] = File(None),
):
    t0 = time.time()
    do_audio = str(generate_audio).lower() in ("true", "1", "yes", "on")
    cfg = get_all_providers_config()
    preferred = get_preferred_provider()

    image_bytes: bytes | None = None
    vision_result = ""
    fallback_used = False

    if image:
        try:
            image_bytes = await image.read()
        except Exception:
            image_bytes = None

    # Task classification (still used for metadata)
    task_type = classify_task(message, has_image=bool(image_bytes))

    # Memory search — filter out setup/debug entries for normal questions
    raw_memories = search_memory(message, n_results=5)
    memories = _filter_memories(raw_memories, message)[:3]
    mem_ctx = "\n".join(f"- {m['content']}" for m in memories) if memories else "No relevant memories."

    # ── Vision analysis ────────────────────────────────────────────────────
    if image_bytes:
        try:
            vis = await route_vision(image_bytes, VISION_PROMPT, preferred)
            vision_result = str(vis.get("text") or vis.get("message") or "Vision analysis failed.")
            if vis.get("error") == "no_vision_provider":
                vision_result = "Vision provider unavailable. Camera preview still works."
        except Exception as e:
            vision_result = "Image analysis failed. Check image format or vision provider."

    # ── Text chat / reasoning ─────────────────────────────────────────────
    vision_ctx = f"\nVISION ANALYSIS:\n{vision_result}" if vision_result else ""
    chat_messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": (
                f"Memory context:\n{mem_ctx}"
                f"{vision_ctx}"
                f"\n\nUser: {message}"
            ),
        },
    ]

    result = await route_chat(chat_messages, preferred, max_tokens=600)

    if "error" in result:
        response = result.get("message", _NO_PROVIDER_HINT)
        model_used = "none"
    else:
        response  = _clean_response(result["text"], _is_setup_topic(message))
        model_used = result.get("model", "unknown")
        fallback_used = result.get("provider", "unknown") != preferred and preferred != "auto"

    latency = time.time() - t0

    # Save to memory only on successful AI response
    if "error" not in result and response:
        interaction = f"User: {message}\nAssistant: {response[:300]}"
        if vision_result and "unavailable" not in vision_result:
            interaction += f"\nVision: {vision_result[:150]}"
        save_memory(interaction, {"type": "chat", "has_image": bool(image_bytes)})

    # TTS
    audio_url = None
    if do_audio and response:
        audio_url = text_to_speech(response[:500], lang=lang)

    return JSONResponse({
        "response": response,
        "vision_analysis": vision_result,
        "memory_used": len(memories),
        "audio_url": audio_url,
        "model_meta": build_model_metadata(
            task_type,
            model_used,
            fallback_used,
            latency,
            provider=result.get("provider", "none"),
        ),
        "provider_mode": result.get("provider", cfg.get("preferred_provider", "auto")),
    })

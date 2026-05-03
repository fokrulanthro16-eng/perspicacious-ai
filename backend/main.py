import sys
import os

# Force all caches to D drive
os.environ.setdefault("TEMP", "D:\\AI\\temp")
os.environ.setdefault("TMP", "D:\\AI\\temp")
os.environ.setdefault("PYTHONPYCACHEPREFIX", "D:\\AI\\pycache")

sys.path.insert(0, str(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
import json

from config import AUDIO_DIR
from routers import chat, vision, voice, memory
from routers import settings as settings_router
from routers import documents as documents_router
from routers import diagnostics as diagnostics_router
from services.ollama_service import check_ollama
from services.memory_service import search_memory, save_memory
from services.provider_service import get_provider_config, get_active_key, get_all_providers_config
from services.provider_router import route_chat
from routers.chat import _filter_memories, _clean_response, _is_setup_topic
from prompts.system_prompts import SYSTEM_PROMPT

app = FastAPI(title="PERSPICACIOUS API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(AUDIO_DIR.parent)), name="static")

app.include_router(chat.router)
app.include_router(vision.router)
app.include_router(voice.router)
app.include_router(memory.router)
app.include_router(settings_router.router)
app.include_router(documents_router.router)
app.include_router(diagnostics_router.router)


@app.get("/")
async def root():
    cfg = get_all_providers_config()
    return {
        "name": "PERSPICACIOUS",
        "subtitle": "Hybrid Vision Intelligence — BYOK Edition",
        "version": "2.0.0",
        "status": "operational",
        "preferred_provider": cfg.get("preferred_provider", "auto"),
        "open_source": True,
        "byok_first": True,
    }


@app.get("/health")
async def health():
    cfg = get_all_providers_config()
    hf_cfg = get_provider_config()
    ollama = await check_ollama()
    return {
        "backend": "healthy",
        "version": "2.0.0",
        "preferred_provider": cfg.get("preferred_provider", "auto"),
        "gemini_key_active":  cfg.get("gemini", {}).get("has_key", False),
        "groq_key_active":    cfg.get("groq", {}).get("has_key", False),
        "hf_key_active":      bool(get_active_key()),
        "byok_active":        hf_cfg.get("has_customer_key", False),
        "ollama_running":     ollama["running"],
        "ollama_models":      ollama["models"],
        "saas_mode": "open_source_byok",
        "plan": "open_source",
    }


# ── WebSocket ─────────────────────────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)

    async def send(self, ws: WebSocket, data: dict):
        await ws.send_text(json.dumps(data))


manager = ConnectionManager()


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)
    await manager.send(ws, {
        "type": "connected",
        "message": "PERSPICACIOUS WebSocket connected",
        "version": "2.0.0",
    })

    try:
        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                await manager.send(ws, {"type": "error", "message": "Invalid JSON"})
                continue

            msg_type = data.get("type", "chat")
            message = data.get("message", "")

            if msg_type == "ping":
                await manager.send(ws, {"type": "pong"})
                continue

            if msg_type == "status":
                ollama = await check_ollama()
                cfg = get_provider_config()
                await manager.send(ws, {"type": "status", "ollama": ollama, "provider": cfg})
                continue

            await manager.send(ws, {"type": "phase", "phase": "memory", "message": "Searching memory..."})
            raw_memories = search_memory(message, n_results=5)
            memories = _filter_memories(raw_memories, message)[:3]
            mem_ctx = "\n".join(f"- {m['content']}" for m in memories) if memories else "No relevant memories."

            await manager.send(ws, {"type": "phase", "phase": "reasoning", "message": "Reasoning..."})

            chat_messages = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Memory context:\n{mem_ctx}\n\nUser: {message}"},
            ]
            result = await route_chat(chat_messages, max_tokens=600)

            await manager.send(ws, {"type": "stream_start"})

            if "error" in result:
                full_response = result.get("message", "No AI provider available. Add a Gemini or Groq key in Provider Settings.")
            else:
                full_response = _clean_response(result["text"], _is_setup_topic(message))

            await manager.send(ws, {"type": "token", "content": full_response})
            await manager.send(ws, {
                "type": "stream_end",
                "full_response": full_response,
                "memory_used": len(memories),
            })

            if "error" not in result and full_response:
                interaction = f"User: {message}\nAssistant: {full_response[:300]}"
                save_memory(interaction, {"type": "ws_chat"})

    except WebSocketDisconnect:
        manager.disconnect(ws)

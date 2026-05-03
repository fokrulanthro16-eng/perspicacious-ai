import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

BASE_DIR = Path("D:/AI/perspicacious-ai")
BACKEND_DIR = BASE_DIR / "backend"
MEMORY_DIR = BASE_DIR / "memory"
MODELS_DIR = BASE_DIR / "models"
TEMP_DIR = BASE_DIR / "temp"
AUDIO_DIR = BACKEND_DIR / "static" / "audio"
CONFIG_DATA_DIR = BACKEND_DIR / "config_data"

for d in [MEMORY_DIR, MODELS_DIR, TEMP_DIR, AUDIO_DIR, CONFIG_DATA_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# ── Ollama (optional local fallback) ─────────────────────────────────────────
OLLAMA_BASE_URL  = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
VISION_MODEL     = os.getenv("VISION_MODEL",    "llama3.2-vision")
REASONING_MODEL  = os.getenv("REASONING_MODEL", "hermes3")

CHROMA_PATH = str(MEMORY_DIR / "chroma")

# ── Provider default ──────────────────────────────────────────────────────────
PROVIDER = os.getenv("PROVIDER", "auto")

# ── Gemini ────────────────────────────────────────────────────────────────────
GEMINI_API_KEY       = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL_DEFAULT = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

# ── Groq ──────────────────────────────────────────────────────────────────────
GROQ_API_KEY        = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL_DEFAULT  = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")

# ── Hugging Face (developer demo key — local testing only) ────────────────────
HF_API_KEY = os.getenv("HUGGINGFACE_API_KEY", "")

MODEL_SELECTION = os.getenv("MODEL_SELECTION", "auto")

# HF cloud-inference models (no local download)
HF_TEXT_SAFE   = os.getenv("HF_TEXT_SAFE",   "Qwen/Qwen2.5-1.5B-Instruct")
HF_TEXT_PRO    = os.getenv("HF_TEXT_PRO",    "Qwen/Qwen2.5-7B-Instruct")
HF_CODER       = os.getenv("HF_CODER",       "Qwen/Qwen2.5-Coder-7B-Instruct")
HF_VISION_SAFE = os.getenv("HF_VISION_SAFE", "HuggingFaceTB/SmolVLM-Instruct")
HF_VISION_PRO  = os.getenv("HF_VISION_PRO",  "Qwen/Qwen2.5-VL-7B-Instruct")

# Provider config file (stores all BYOK keys)
PROVIDER_CONFIG_FILE = CONFIG_DATA_DIR / "provider_config.json"

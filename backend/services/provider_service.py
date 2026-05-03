"""
Multi-Provider Service — manages BYOK keys for Gemini, Groq, and Hugging Face.

Storage: backend/config_data/provider_config.json (local file, not committed to git).

Key priority for each provider:
  1. Customer key saved in-app
  2. Developer .env key (for local dev/testing only)
  3. No key → friendly error shown in UI
"""

import json
from config import PROVIDER_CONFIG_FILE, HF_API_KEY, GEMINI_API_KEY, GROQ_API_KEY


def _load() -> dict:
    if PROVIDER_CONFIG_FILE.exists():
        try:
            return json.loads(PROVIDER_CONFIG_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def _save(data: dict) -> None:
    PROVIDER_CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    PROVIDER_CONFIG_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")


def mask_key(key: str) -> str:
    if not key or len(key) < 8:
        return "****"
    return f"{key[:3]}****{key[-4:]}"


# ── HF (backwards-compatible) ─────────────────────────────────────────────────

def get_active_key() -> str:
    cfg = _load()
    return cfg.get("hf_api_key", "") or HF_API_KEY


def get_provider_config() -> dict:
    cfg = _load()
    customer_key = cfg.get("hf_api_key", "")
    has_dev = bool(HF_API_KEY)
    if customer_key:
        mode = "customer_byok"
    elif has_dev:
        mode = "developer_demo"
    else:
        mode = "no_key"
    return {
        "provider": "huggingface",
        "model_mode": cfg.get("model_mode", "auto"),
        "has_customer_key": bool(customer_key),
        "masked_key": mask_key(customer_key) if customer_key else "",
        "has_dev_key": has_dev,
        "mode": mode,
    }


def save_provider_config(hf_api_key: str, model_mode: str = "auto") -> dict:
    cfg = _load()
    cfg["hf_api_key"] = hf_api_key
    cfg["model_mode"] = model_mode
    _save(cfg)
    return get_provider_config()


def delete_provider_key() -> dict:
    cfg = _load()
    cfg.pop("hf_api_key", None)
    _save(cfg)
    return get_provider_config()


def get_model_mode() -> str:
    return _load().get("model_mode", "auto")


# ── Gemini ────────────────────────────────────────────────────────────────────

def get_active_gemini_key() -> str:
    return _load().get("gemini_api_key", "") or GEMINI_API_KEY


def save_gemini_key(key: str) -> None:
    cfg = _load()
    cfg["gemini_api_key"] = key
    _save(cfg)


def delete_gemini_key() -> None:
    cfg = _load()
    cfg.pop("gemini_api_key", None)
    _save(cfg)


# ── Groq ──────────────────────────────────────────────────────────────────────

def get_active_groq_key() -> str:
    return _load().get("groq_api_key", "") or GROQ_API_KEY


def save_groq_key(key: str) -> None:
    cfg = _load()
    cfg["groq_api_key"] = key
    _save(cfg)


def delete_groq_key() -> None:
    cfg = _load()
    cfg.pop("groq_api_key", None)
    _save(cfg)


# ── All-providers summary ─────────────────────────────────────────────────────

def get_all_providers_config() -> dict:
    cfg = _load()
    hc  = cfg.get("hf_api_key", "")
    gc  = cfg.get("gemini_api_key", "")
    grc = cfg.get("groq_api_key", "")

    def _info(customer, env):
        has_any = bool(customer or env)
        return {
            "has_key": has_any,
            "has_customer_key": bool(customer),
            "has_env_key": bool(env),
            "masked_key": mask_key(customer) if customer else (mask_key(env) if env else ""),
        }

    return {
        "preferred_provider": cfg.get("preferred_provider", "auto"),
        "model_mode": cfg.get("model_mode", "auto"),
        "gemini":     _info(gc,  GEMINI_API_KEY),
        "groq":       _info(grc, GROQ_API_KEY),
        "huggingface": _info(hc, HF_API_KEY),
    }


def save_preferred_provider(provider: str) -> None:
    cfg = _load()
    cfg["preferred_provider"] = provider
    _save(cfg)


def get_preferred_provider() -> str:
    return _load().get("preferred_provider", "auto")

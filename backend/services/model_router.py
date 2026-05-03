"""
Auto Model Router — classifies the task type and selects the best HF model.

Task types:
  text_simple     → Qwen2.5-1.5B-Instruct  (fast, cheap)
  text_complex    → Qwen2.5-7B-Instruct    (deeper reasoning)
  coding          → Qwen2.5-Coder-7B       (code tasks)
  vision_simple   → SmolVLM-Instruct        (basic image Q&A)
  vision_complex  → Qwen2.5-VL-7B-Instruct (OCR, diagrams, UI analysis)
  document_summary→ Qwen2.5-7B-Instruct
  document_qa     → Qwen2.5-7B-Instruct

Manual modes (override auto):
  safe   → always use the smallest/cheapest models
  pro    → always use the larger/higher-quality models
  coder  → always use the coder model for text
"""

import time
from config import (
    HF_TEXT_SAFE, HF_TEXT_PRO, HF_CODER,
    HF_VISION_SAFE, HF_VISION_PRO,
)
from services.provider_service import get_model_mode

_CODING = {
    "code", "function", "debug", "bug", "error", "script", "api", "terminal",
    "python", "javascript", "typescript", "react", "fastapi", "backend", "frontend",
    "sql", "database", "class", "method", "variable", "import", "module",
    "implement", "refactor", "endpoint", "router", "component", "class",
    "algorithm", "loop", "syntax", "compile", "runtime", "exception",
}

_COMPLEX = {
    "analyze", "analyse", "plan", "architect", "design", "reasoning",
    "think deeply", "detailed", "comprehensive", "explain why", "explain how",
    "in depth", "thorough", "advanced", "research", "evaluate", "compare",
    "strategy", "decision", "complex", "philosophy", "theory", "deeply",
    "elaborate", "breakdown", "step by step", "critical", "assessment",
}

_VISION_COMPLEX = {
    "ocr", "text in", "read text", "diagram", "chart", "ui", "screenshot",
    "interface", "layout", "code in image", "handwriting", "graph", "table",
    "extract text", "what does it say",
}

_DOC_SUMMARY = {"summarize", "summary", "overview", "key points", "brief", "main points"}
_DOC_QA      = {"from the pdf", "in the document", "from this document",
                "the file says", "according to", "from this pdf", "in this pdf"}


def classify_task(
    message: str,
    has_image: bool = False,
    is_document: bool = False,
) -> str:
    lower = message.lower()

    if is_document:
        if any(k in lower for k in _DOC_SUMMARY):
            return "document_summary"
        return "document_qa"

    if has_image:
        if any(k in lower for k in _VISION_COMPLEX):
            return "vision_complex"
        return "vision_simple"

    if any(k in lower for k in _CODING):
        return "coding"

    if any(k in lower for k in _COMPLEX):
        return "text_complex"

    return "text_simple"


def select_model(task_type: str, override_mode: str | None = None) -> tuple[str, bool]:
    """
    Returns (model_id, is_vision_model).
    override_mode: auto | safe | pro | coder (None → read from saved config)
    """
    mode = override_mode or get_model_mode()

    if mode == "safe":
        is_vision = task_type in ("vision_simple", "vision_complex")
        return (HF_VISION_SAFE, True) if is_vision else (HF_TEXT_SAFE, False)

    if mode == "pro":
        is_vision = task_type in ("vision_simple", "vision_complex")
        return (HF_VISION_PRO, True) if is_vision else (HF_TEXT_PRO, False)

    if mode == "coder":
        return (HF_CODER, False)

    # Auto routing
    route = {
        "text_simple":      (HF_TEXT_SAFE,   False),
        "text_complex":     (HF_TEXT_PRO,    False),
        "coding":           (HF_CODER,       False),
        "vision_simple":    (HF_VISION_SAFE, True),
        "vision_complex":   (HF_VISION_PRO,  True),
        "document_summary": (HF_TEXT_PRO,    False),
        "document_qa":      (HF_TEXT_PRO,    False),
    }
    return route.get(task_type, (HF_TEXT_SAFE, False))


def build_model_metadata(
    task_type: str,
    model: str,
    fallback_used: bool,
    latency_s: float,
    provider: str = "huggingface",
) -> dict:
    return {
        "task_type": task_type,
        "selected_model": model,
        "fallback_used": fallback_used,
        "provider": provider,
        "latency_ms": round(latency_s * 1000),
    }

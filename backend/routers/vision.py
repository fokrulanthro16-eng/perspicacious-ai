"""
Vision Router — standalone image analysis using Hugging Face cloud.

POST /vision  → analyze image with optional custom prompt
POST /analyze → comprehensive 6-part image analysis
"""

import time
from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import JSONResponse
from typing import Optional

from services.huggingface_service import call_hf_vision
from services.model_router import classify_task, select_model
from services.provider_service import get_active_key
from prompts.system_prompts import VISION_PROMPT
from config import HF_VISION_SAFE

router = APIRouter()

_NO_KEY_MSG = (
    "Add your Hugging Face API key to activate cloud AI vision. "
    "Text chat still works without a key."
)

_DETAILED_PROMPT = """Analyze this image with deep insight. Provide:

Observation: What is visible — objects, people, environment, text
Context: The setting, situation, or purpose
Intent: What is happening or being communicated
Hidden Signals: Subtle details, emotions, patterns, or anomalies
Insight: Deep observations, inferences, and interpretations
Action: What the viewer should consider, do, or investigate

Be specific and insightful, not just descriptive."""


@router.post("/vision")
async def analyze_vision(
    image: UploadFile = File(...),
    prompt: Optional[str] = Form(None),
):
    active_key = get_active_key()
    if not active_key:
        return JSONResponse({
            "analysis": _NO_KEY_MSG,
            "model": "none",
            "provider": "none",
        })

    image_bytes = await image.read()
    p = prompt or VISION_PROMPT
    t0 = time.time()

    task_type = classify_task(p, has_image=True)
    model, _ = select_model(task_type)

    result = await call_hf_vision(model, image_bytes, p)
    if "error" in result and model != HF_VISION_SAFE:
        result = await call_hf_vision(HF_VISION_SAFE, image_bytes, p)
        model = HF_VISION_SAFE

    if "error" in result:
        return JSONResponse({
            "analysis": result.get(
                "message",
                "Vision provider unavailable. Text chat still works.",
            ),
            "model": model,
            "provider": "huggingface",
        })

    return JSONResponse({
        "analysis": result["text"],
        "model": model,
        "provider": "huggingface",
        "latency_ms": round((time.time() - t0) * 1000),
    })


@router.post("/analyze")
async def analyze_detailed(image: UploadFile = File(...)):
    active_key = get_active_key()
    if not active_key:
        return JSONResponse({"analysis": _NO_KEY_MSG, "model": "none"})

    image_bytes = await image.read()
    t0 = time.time()

    result = await call_hf_vision(HF_VISION_SAFE, image_bytes, _DETAILED_PROMPT)
    if "error" in result:
        return JSONResponse({
            "analysis": result.get("message", "Vision analysis failed."),
            "model": "none",
        })

    return JSONResponse({
        "analysis": result["text"],
        "model": HF_VISION_SAFE,
        "provider": "huggingface",
        "latency_ms": round((time.time() - t0) * 1000),
    })

from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services.voice_service import text_to_speech, speech_to_text

router = APIRouter()


class SpeakRequest(BaseModel):
    text: str
    lang: str = "en"


@router.post("/speak")
async def speak(req: SpeakRequest):
    if not req.text.strip():
        return JSONResponse({"error": "Text is required"}, status_code=400)
    audio_url = text_to_speech(req.text[:1000], lang=req.lang)
    return JSONResponse({"audio_url": audio_url, "lang": req.lang})


@router.post("/transcribe")
async def transcribe(
    audio: UploadFile = File(...),
    lang: str = Form("en-US"),
):
    """Transcribe uploaded audio (WAV/FLAC/AIFF) to text."""
    if not audio.filename:
        return JSONResponse({"error": "Audio file required"}, status_code=400)
    try:
        audio_bytes = await audio.read()
        transcript = speech_to_text(audio_bytes, language=lang)
        return JSONResponse({"transcript": transcript, "lang": lang})
    except RuntimeError as e:
        return JSONResponse({"error": str(e)}, status_code=502)
    except Exception as e:
        return JSONResponse({"error": f"Transcription failed: {str(e)}"}, status_code=500)

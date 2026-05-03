import io
import os
import time
import uuid
import speech_recognition as sr
from gtts import gTTS
from config import AUDIO_DIR

_AUDIO_MAX_AGE_SECONDS = 3600  # clean up files older than 1 hour


def text_to_speech(text: str, lang: str = "en") -> str:
    """Generate TTS audio, return relative URL path."""
    _cleanup_old_audio()
    filename = f"{uuid.uuid4()}.mp3"
    filepath = AUDIO_DIR / filename
    tts = gTTS(text=text, lang=lang, slow=False)
    tts.save(str(filepath))
    return f"/static/audio/{filename}"


def speech_to_text(audio_bytes: bytes, language: str = "en-US") -> str:
    """Transcribe WAV/FLAC/AIFF audio bytes to text via Google Speech API."""
    recognizer = sr.Recognizer()
    audio_io = io.BytesIO(audio_bytes)
    try:
        with sr.AudioFile(audio_io) as source:
            audio_data = recognizer.record(source)
        result = recognizer.recognize_google(audio_data, language=language)
        return result
    except sr.UnknownValueError:
        return ""
    except sr.RequestError as e:
        raise RuntimeError(f"Google Speech API error: {e}")
    except Exception as e:
        raise RuntimeError(f"Transcription failed: {e}")


def _cleanup_old_audio():
    """Remove audio files older than _AUDIO_MAX_AGE_SECONDS."""
    now = time.time()
    try:
        for f in AUDIO_DIR.iterdir():
            if f.is_file() and (now - f.stat().st_mtime) > _AUDIO_MAX_AGE_SECONDS:
                f.unlink(missing_ok=True)
    except Exception:
        pass

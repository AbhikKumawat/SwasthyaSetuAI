"""
Speech-to-Text endpoint.
Uses modular provider registry (Sarvam AI Saaras v4).
Supports explicit language selection, automatic language detection,
and mixed-language speech recognition (`codemix`).
"""
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from pydantic import BaseModel

from app.core.languages import get_language
from app.providers.base import ProviderConfigError, ProviderAuthError, ProviderUpstreamError
from app.providers.registry import get_provider

router = APIRouter()


class TranscribeResponse(BaseModel):
    transcript: str
    language_code: str
    detected_language: Optional[str] = None
    supported: bool = True
    auto_detected: bool = False
    mixed_language: bool = False
    provider: str
    confidence: Optional[float] = None
    low_confidence_warning: bool = False
    warning: Optional[str] = None


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_audio(
    audio: UploadFile = File(...),
    language_code: str = Form("auto"),
    auto_detect: bool = Form(False),
    mixed_language: bool = Form(False),
):
    use_auto = auto_detect or language_code.strip().lower() in ("auto", "unknown", "")
    lang = None if use_auto else get_language(language_code)

    if not use_auto and lang is None:
        raise HTTPException(status_code=400, detail=f"Unknown language code: {language_code}")

    if lang is not None and not lang.capabilities.stt:
        return TranscribeResponse(
            transcript="",
            language_code=lang.code,
            supported=False,
            provider="none",
            warning=(
                f"Speech recognition is not supported for {lang.name} ({lang.native_name}). "
                "Please enter your symptoms manually in the text box."
            ),
        )

    if lang is not None and mixed_language and not lang.capabilities.mixed_language:
        return TranscribeResponse(
            transcript="",
            language_code=lang.code,
            supported=False,
            provider="none",
            warning=(
                f"Mixed-language speech recognition is not supported for {lang.name}. "
                "Please switch off mixed-language mode or enter text manually."
            ),
        )

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")

    provider = get_provider()
    try:
        res = await provider.transcribe(
            audio_bytes=audio_bytes,
            filename=audio.filename or "recording.webm",
            content_type=audio.content_type or "audio/webm",
            language_code=lang.api_code if lang else None,
            auto_detect=use_auto,
            mixed_language=mixed_language,
        )
    except ProviderConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ProviderAuthError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except ProviderUpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    detected_lang_obj = get_language(res.detected_language) if res.detected_language else None
    resolved_code = detected_lang_obj.code if detected_lang_obj else (res.detected_language or (lang.code if lang else "unknown"))

    low_conf = res.confidence is not None and res.confidence < 0.7
    warning_msg = None
    if low_conf:
        warning_msg = "Low speech recognition confidence — please review and correct the transcribed text."
    elif not res.transcript:
        warning_msg = "No speech was detected in the recording. Please try speaking closer to the microphone or type manually."

    return TranscribeResponse(
        transcript=res.transcript,
        language_code=lang.code if lang else resolved_code,
        detected_language=resolved_code if use_auto or res.detected_language else None,
        supported=True,
        auto_detected=use_auto,
        mixed_language=mixed_language,
        provider=res.provider,
        confidence=res.confidence,
        low_confidence_warning=low_conf,
        warning=warning_msg,
    )

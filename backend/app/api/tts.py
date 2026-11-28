"""
Text-to-Speech endpoint.
Uses modular provider registry (Sarvam AI Bulbul v4 Flash).
"""
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, field_validator

from app.core.languages import get_language
from app.providers.base import ProviderConfigError, ProviderAuthError, ProviderUpstreamError
from app.providers.registry import get_provider

router = APIRouter()


class TTSRequest(BaseModel):
    text: str
    language_code: str
    speaker: Optional[str] = None

    @field_validator("text")
    @classmethod
    def text_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Text for speech synthesis cannot be empty")
        return v.strip()


class TTSResponse(BaseModel):
    audio_base64: Optional[str] = None
    content_type: Optional[str] = None
    language_code: str
    supported: bool = True
    provider: str
    warning: Optional[str] = None


@router.post("/tts", response_model=TTSResponse)
async def text_to_speech(request: TTSRequest):
    lang = get_language(request.language_code)
    if lang is None:
        raise HTTPException(status_code=400, detail=f"Unknown language: {request.language_code}")

    if not lang.capabilities.tts:
        return TTSResponse(
            audio_base64=None,
            content_type=None,
            language_code=lang.code,
            supported=False,
            provider="none",
            warning=(
                f"Text-to-speech is not supported for {lang.name} ({lang.native_name}). "
                "The translated text is displayed for visual reading."
            ),
        )

    provider = get_provider()
    try:
        res = await provider.synthesize_speech(
            text=request.text,
            language_code=lang.api_code,
            speaker=request.speaker,
        )
    except ProviderConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ProviderAuthError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except ProviderUpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    return TTSResponse(
        audio_base64=res.audio_base64,
        content_type=res.content_type,
        language_code=lang.code,
        supported=True,
        provider=res.provider,
    )

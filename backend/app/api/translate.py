"""
Text translation endpoint.
Uses modular provider registry (Sarvam Translate v1).

SAFETY: Never generates diagnoses or medicine recommendations.
Checks preservation of medication names, dosages, units, and frequencies.
"""
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, field_validator

from app.core.languages import get_language
from app.core.safety import evaluate_translation_quality
from app.providers.base import ProviderConfigError, ProviderAuthError, ProviderUpstreamError
from app.providers.registry import get_provider

router = APIRouter()


class TranslateRequest(BaseModel):
    text: str
    source_language: str
    target_language: str

    @field_validator("text")
    @classmethod
    def text_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Text to translate cannot be empty")
        return v.strip()


class TranslateResponse(BaseModel):
    original_text: str
    translated_text: str
    source_language: str
    target_language: str
    supported: bool = True
    provider: str
    confidence: Optional[float] = None
    low_confidence_warning: bool = False
    safety_notes: list[str] = []
    warning: Optional[str] = None


@router.post("/translate", response_model=TranslateResponse)
async def translate_text(request: TranslateRequest):
    src = get_language(request.source_language)
    tgt = get_language(request.target_language)

    if src is None:
        raise HTTPException(status_code=400, detail=f"Unknown source language: {request.source_language}")
    if tgt is None:
        raise HTTPException(status_code=400, detail=f"Unknown target language: {request.target_language}")

    if not src.capabilities.translation:
        return TranslateResponse(
            original_text=request.text,
            translated_text="",
            source_language=src.code,
            target_language=tgt.code,
            supported=False,
            provider="none",
            warning=(
                f"Translation from {src.name} ({src.native_name}) is not currently supported. "
                "Automatic translation is disabled to avoid inaccurate substitution; "
                "please enter or verify the translation manually."
            ),
        )

    if not tgt.capabilities.translation:
        return TranslateResponse(
            original_text=request.text,
            translated_text="",
            source_language=src.code,
            target_language=tgt.code,
            supported=False,
            provider="none",
            warning=(
                f"Translation into {tgt.name} ({tgt.native_name}) is not currently supported. "
                "Please enter or verify the translation manually."
            ),
        )

    if src.code == tgt.code:
        return TranslateResponse(
            original_text=request.text,
            translated_text=request.text,
            source_language=src.code,
            target_language=tgt.code,
            supported=True,
            provider="passthrough",
        )

    provider = get_provider()
    try:
        res = await provider.translate(
            text=request.text,
            source_language_code=src.api_code,
            target_language_code=tgt.api_code,
        )
    except ProviderConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ProviderAuthError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except ProviderUpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    quality_low_conf, safety_notes = evaluate_translation_quality(
        source_text=request.text,
        translated_text=res.translated_text,
        source_code=src.code,
        target_code=tgt.code,
    )
    api_low_conf = res.confidence is not None and res.confidence < 0.7
    low_conf = quality_low_conf or api_low_conf

    warning = None
    if safety_notes:
        warning = " ".join(safety_notes)
    elif low_conf:
        warning = "Low translation confidence — please verify this translation carefully."

    return TranslateResponse(
        original_text=request.text,
        translated_text=res.translated_text,
        source_language=src.code,
        target_language=tgt.code,
        supported=True,
        provider=res.provider,
        confidence=res.confidence,
        low_confidence_warning=low_conf,
        safety_notes=safety_notes,
        warning=warning,
    )

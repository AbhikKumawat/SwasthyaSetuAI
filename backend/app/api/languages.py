"""Language registry & capability matrix endpoints."""
from fastapi import APIRouter, HTTPException
from app.core.languages import LANGUAGE_REGISTRY, get_language, get_capability_matrix

router = APIRouter()


def _serialize_lang(lang) -> dict:
    cap = lang.capabilities
    providers = sorted(
        {p for p in (cap.stt_provider, cap.translation_provider, cap.tts_provider) if p}
    )
    return {
        "code": lang.code,
        "short_code": lang.short_code,
        "name": lang.name,
        "native_name": lang.native_name,
        "script": lang.script,
        "is_scheduled": lang.is_scheduled,
        "is_dialect": lang.is_dialect,
        "capabilities": {
            "stt": cap.stt,
            "stt_provider": cap.stt_provider,
            "translation": cap.translation,
            "translation_provider": cap.translation_provider,
            "tts": cap.tts,
            "tts_provider": cap.tts_provider,
            "auto_detect": cap.auto_detect,
            "mixed_language": cap.mixed_language,
        },
        "provider_name": ", ".join(providers) if providers else "Manual Fallback Only",
    }


@router.get("/languages")
async def list_languages():
    """Return all registered languages with metadata and capabilities."""
    return [_serialize_lang(lang) for lang in LANGUAGE_REGISTRY]


@router.get("/languages/capabilities")
async def language_capabilities():
    """Return full capability matrix for all languages."""
    return get_capability_matrix()


@router.get("/languages/{code}")
async def get_language_detail(code: str):
    lang = get_language(code)
    if not lang:
        raise HTTPException(status_code=404, detail=f"Language '{code}' not found")
    return _serialize_lang(lang)

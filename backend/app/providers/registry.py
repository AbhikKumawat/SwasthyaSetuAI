"""
Provider registry / factory.
"""
from app.core.config import settings
from app.providers.base import SpeechAndTranslationProvider
from app.providers.sarvam import SarvamProvider

_PROVIDERS: dict[str, type[SpeechAndTranslationProvider]] = {
    "sarvam": SarvamProvider,
}


def get_provider(name: str | None = None) -> SpeechAndTranslationProvider:
    key = (name or settings.ai_provider or "sarvam").lower()
    cls = _PROVIDERS.get(key)
    if cls is None:
        raise ValueError(f"Unknown AI provider '{key}'. Available: {', '.join(_PROVIDERS)}")
    return cls()

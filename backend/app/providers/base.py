"""
Abstract AI Provider interfaces for SwasthyaSetu AI.
Allows additional speech/translation providers to be plugged in
without modifying frontend code or API contracts.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


class ProviderConfigError(Exception):
    """Raised when required provider credentials/settings are missing."""


class ProviderAuthError(Exception):
    """Raised when provider rejects credentials (401/403)."""


class ProviderUpstreamError(Exception):
    """Raised when provider API fails or is unreachable."""


@dataclass
class ProviderTranscribeResult:
    transcript: str
    detected_language: Optional[str]
    confidence: Optional[float]
    provider: str


@dataclass
class ProviderTranslateResult:
    translated_text: str
    detected_source_language: Optional[str]
    confidence: Optional[float]
    provider: str


@dataclass
class ProviderTTSResult:
    audio_base64: str
    content_type: str
    provider: str


class SpeechAndTranslationProvider(ABC):
    """Base contract for speech-to-text, translation, and text-to-speech providers."""

    name: str = "base"

    @abstractmethod
    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        language_code: Optional[str],
        auto_detect: bool = False,
        mixed_language: bool = False,
    ) -> ProviderTranscribeResult:
        """Convert audio into text."""

    @abstractmethod
    async def translate(
        self,
        text: str,
        source_language_code: str,
        target_language_code: str,
    ) -> ProviderTranslateResult:
        """Translate text from source language to target language."""

    @abstractmethod
    async def synthesize_speech(
        self,
        text: str,
        language_code: str,
        speaker: Optional[str] = None,
    ) -> ProviderTTSResult:
        """Generate spoken audio from text."""

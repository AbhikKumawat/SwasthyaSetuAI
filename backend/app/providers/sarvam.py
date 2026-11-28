"""
Sarvam AI Provider implementation:
- Speech-to-Text: Saaras v4 (`saaras:v4`), supporting auto-detect (`unknown`) and `codemix`
- Text Translation: Sarvam Translate (`sarvam-translate:v1`)
- Text-to-Speech: Bulbul v4 Flash (`bulbul:v4-flash`)
"""
from typing import Optional
import httpx

from app.core.config import settings
from app.providers.base import (
    SpeechAndTranslationProvider,
    ProviderConfigError,
    ProviderAuthError,
    ProviderUpstreamError,
    ProviderTranscribeResult,
    ProviderTranslateResult,
    ProviderTTSResult,
)

SARVAM_BASE = "https://api.sarvam.ai"

# Default Bulbul v4 Flash speakers per language
DEFAULT_BULBUL_V4_SPEAKERS: dict[str, str] = {
    "hi-IN": "ishita_hi_devotional",
    "en-IN": "simran_en_customer",
}
FALLBACK_BULBUL_V4_SPEAKER = "shubh_enhi_ads"


def _extract_error_message(resp: httpx.Response) -> str:
    try:
        payload = resp.json()
        err = payload.get("error")
        if isinstance(err, dict):
            return err.get("message") or str(payload)
        return payload.get("detail") or payload.get("message") or resp.text
    except Exception:
        return resp.text


class SarvamProvider(SpeechAndTranslationProvider):
    name = "sarvam"

    def _get_api_key(self) -> str:
        key = (settings.sarvam_api_key or "").strip()
        if not key:
            raise ProviderConfigError(
                "Sarvam AI API key is not configured. Set SARVAM_API_KEY in .env "
                "using a subscription key from https://dashboard.sarvam.ai/."
            )
        return key

    def _handle_http_error(self, resp: httpx.Response, service_label: str) -> None:
        msg = _extract_error_message(resp)
        if resp.status_code in (401, 403):
            raise ProviderAuthError(
                f"Sarvam {service_label} authentication failed ({resp.status_code}): {msg}. "
                "Ensure SARVAM_API_KEY is a valid Sarvam AI Model API key from dashboard.sarvam.ai."
            )
        raise ProviderUpstreamError(f"Sarvam {service_label} error ({resp.status_code}): {msg}")

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        language_code: Optional[str],
        auto_detect: bool = False,
        mixed_language: bool = False,
    ) -> ProviderTranscribeResult:
        api_key = self._get_api_key()
        mode = "codemix" if mixed_language else "transcribe"
        form_data: dict[str, str] = {
            "model": "saaras:v4",
            "mode": mode,
        }
        if auto_detect or not language_code:
            form_data["language_code"] = "unknown"
        else:
            form_data["language_code"] = language_code

        async with httpx.AsyncClient(timeout=30.0) as client:
            clean_mime = (content_type or "audio/webm").split(";")[0].strip().lower()
            allowed_mimes = {
                "audio/mpeg", "audio/mp3", "audio/mpeg3", "audio/x-mpeg-3", "audio/x-mp3",
                "audio/wav", "audio/x-wav", "audio/wave", "audio/pcm_s16le", "audio/l16",
                "audio/raw", "application/octet-stream", "audio/aac", "audio/x-aac",
                "audio/aiff", "audio/x-aiff", "audio/ogg", "audio/opus", "audio/flac",
                "audio/x-flac", "audio/mp4", "audio/x-m4a", "audio/amr",
                "audio/x-ms-wma", "audio/webm", "video/webm",
            }
            if clean_mime not in allowed_mimes:
                clean_mime = "application/octet-stream"

            try:
                resp = await client.post(
                    f"{SARVAM_BASE}/speech-to-text",
                    headers={"api-subscription-key": api_key},
                    files={"file": (filename or "recording.webm", audio_bytes, clean_mime)},
                    data=form_data,
                )
            except httpx.RequestError as exc:
                raise ProviderUpstreamError(f"Unable to reach Sarvam STT service: {exc}") from exc

        if resp.status_code >= 400:
            self._handle_http_error(resp, "STT")

        data = resp.json()
        return ProviderTranscribeResult(
            transcript=(data.get("transcript") or "").strip(),
            detected_language=data.get("language_code") or language_code,
            confidence=data.get("language_probability"),
            provider="Sarvam AI (saaras:v4)",
        )

    async def translate(
        self,
        text: str,
        source_language_code: str,
        target_language_code: str,
    ) -> ProviderTranslateResult:
        api_key = self._get_api_key()
        payload = {
            "input": text,
            "source_language_code": source_language_code,
            "target_language_code": target_language_code,
            "model": "sarvam-translate:v1",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                resp = await client.post(
                    f"{SARVAM_BASE}/translate",
                    headers={
                        "api-subscription-key": api_key,
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
            except httpx.RequestError as exc:
                raise ProviderUpstreamError(f"Unable to reach Sarvam Translate service: {exc}") from exc

        if resp.status_code >= 400:
            self._handle_http_error(resp, "Translate")

        data = resp.json()
        return ProviderTranslateResult(
            translated_text=(data.get("translated_text") or "").strip(),
            detected_source_language=data.get("source_language_code"),
            confidence=data.get("confidence"),
            provider="Sarvam AI (sarvam-translate:v1)",
        )

    async def synthesize_speech(
        self,
        text: str,
        language_code: str,
        speaker: Optional[str] = None,
    ) -> ProviderTTSResult:
        api_key = self._get_api_key()
        chosen_speaker = speaker or DEFAULT_BULBUL_V4_SPEAKERS.get(
            language_code, FALLBACK_BULBUL_V4_SPEAKER
        )
        payload = {
            "text": text,
            "language_code": language_code,
            "model": "bulbul:v4-flash",
            "speaker": chosen_speaker,
            "output_audio_codec": "wav",
            "speech_sample_rate": 22050,
            "enable_preprocessing": True,
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                resp = await client.post(
                    f"{SARVAM_BASE}/text-to-speech",
                    headers={
                        "api-subscription-key": api_key,
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
            except httpx.RequestError as exc:
                raise ProviderUpstreamError(f"Unable to reach Sarvam TTS service: {exc}") from exc

        if resp.status_code >= 400:
            self._handle_http_error(resp, "TTS")

        data = resp.json()
        audios = data.get("audios") or []
        if not audios:
            raise ProviderUpstreamError("Sarvam TTS returned no audio data.")

        return ProviderTTSResult(
            audio_base64=audios[0],
            content_type="audio/wav",
            provider="Sarvam AI (bulbul:v4-flash)",
        )

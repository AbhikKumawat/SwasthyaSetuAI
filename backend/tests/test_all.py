"""
Automated test suite for SwasthyaSetu AI Backend:
- Language registry & capability matrix completeness
- Strict honest capability checks (no false capability claims)
- Modular provider integration (mocked Sarvam API calls & missing-key errors)
- Safety checks (medication/dosage preservation & mandatory doctor approval)
- SQLite consultation persistence
"""
import os
import sys
import tempfile
from unittest.mock import AsyncMock, patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ["DATA_DIR"] = tempfile.mkdtemp(prefix="ssai_test_")

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.languages import (
    LANGUAGE_REGISTRY,
    SARVAM_STT_CODES,
    SARVAM_TRANSLATE_CODES,
    SARVAM_TTS_CODES,
    get_capability_matrix,
    get_language,
)
from app.core.safety import check_medication_preservation
from app.providers.base import (
    ProviderTranscribeResult,
    ProviderTranslateResult,
    ProviderTTSResult,
)

client = TestClient(app)


# ── Health & Root ────────────────────────────────────────────────────────────
def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "healthy"
    assert "provider" in body
    assert "provider_configured" in body


def test_root_endpoint():
    r = client.get("/")
    assert r.status_code == 200
    assert "disclaimer" in r.json()


# ── Language Registry & Capability Matrix ───────────────────────────────────
def test_registry_has_22_scheduled_languages():
    scheduled = [lang for lang in LANGUAGE_REGISTRY if lang.is_scheduled]
    assert len(scheduled) == 22


def test_registry_has_english():
    lang = get_language("en-IN")
    assert lang is not None
    assert lang.name == "English"
    assert get_language("en").code == "en-IN"


def test_registry_has_all_required_dialects():
    expected_dialects = {"mwr", "bho", "raj", "bgc", "hne", "gbm", "kfy", "tcy"}
    actual_dialects = {lang.code for lang in LANGUAGE_REGISTRY if lang.is_dialect}
    assert expected_dialects == actual_dialects


def test_capability_matrix_fields():
    matrix = get_capability_matrix()
    assert len(matrix) == 31  # 22 scheduled + 1 English + 8 dialects
    required_keys = {
        "code", "name", "native_name", "script",
        "stt", "translation", "tts", "auto_detect", "mixed_language",
        "provider_name",
    }
    for row in matrix:
        assert required_keys.issubset(row.keys())


def test_no_false_capability_claims():
    for lang in LANGUAGE_REGISTRY:
        cap = lang.capabilities
        if lang.api_code not in SARVAM_STT_CODES:
            assert cap.stt is False
            assert cap.auto_detect is False
            assert cap.mixed_language is False
        if lang.api_code not in SARVAM_TRANSLATE_CODES:
            assert cap.translation is False
        if lang.api_code not in SARVAM_TTS_CODES:
            assert cap.tts is False


def test_scheduled_language_without_tts_honest():
    # Assamese has STT and Translation in Sarvam, but NOT Bulbul v4 Flash TTS
    as_lang = get_language("as-IN")
    assert as_lang is not None
    assert as_lang.capabilities.stt is True
    assert as_lang.capabilities.translation is True
    assert as_lang.capabilities.tts is False


def test_dialects_unsupported_no_substitution():
    for code in ("mwr", "bho", "raj", "bgc", "hne", "gbm", "kfy", "tcy"):
        lang = get_language(code)
        assert lang is not None
        assert lang.capabilities.stt is False
        assert lang.capabilities.translation is False
        assert lang.capabilities.tts is False
        assert lang.capabilities.auto_detect is False
        assert lang.capabilities.mixed_language is False


# ── Language Endpoints ──────────────────────────────────────────────────────
def test_languages_endpoints():
    r = client.get("/api/languages")
    assert r.status_code == 200
    assert len(r.json()) == 31

    r2 = client.get("/api/languages/capabilities")
    assert r2.status_code == 200
    assert len(r2.json()) == 31

    r3 = client.get("/api/languages/hi-IN")
    assert r3.status_code == 200
    assert r3.json()["capabilities"]["tts"] is True

    r4 = client.get("/api/languages/does-not-exist")
    assert r4.status_code == 404


# ── Transcribe / Translate / TTS Capability Checks & Provider Integration ───
def test_transcribe_unsupported_dialect_returns_warning_not_hindi():
    r = client.post(
        "/api/transcribe",
        files={"audio": ("test.webm", b"RIFF0000", "audio/webm")},
        data={"language_code": "mwr"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is False
    assert body["transcript"] == ""
    assert "Marwari" in body["warning"]


def test_transcribe_missing_api_key_returns_503():
    with patch("app.providers.sarvam.settings.sarvam_api_key", ""):
        r = client.post(
            "/api/transcribe",
            files={"audio": ("test.webm", b"RIFF0000", "audio/webm")},
            data={"language_code": "hi-IN"},
        )
    assert r.status_code == 503
    assert "SARVAM_API_KEY" in r.json()["detail"]


def test_transcribe_auto_detect_and_codemix_with_mocked_provider():
    mock_result = ProviderTranscribeResult(
        transcript="Mujhe do din se bukhar hai",
        detected_language="hi-IN",
        confidence=0.92,
        provider="Sarvam AI (saaras:v4)",
    )
    with patch("app.providers.sarvam.SarvamProvider.transcribe", new=AsyncMock(return_value=mock_result)):
        r = client.post(
            "/api/transcribe",
            files={"audio": ("test.webm", b"RIFF0000", "audio/webm")},
            data={"language_code": "auto", "auto_detect": "true", "mixed_language": "true"},
        )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is True
    assert body["auto_detected"] is True
    assert body["mixed_language"] is True
    assert body["detected_language"] == "hi-IN"
    assert body["transcript"] == "Mujhe do din se bukhar hai"


def test_transcribe_strips_codec_suffix_from_mime():
    import asyncio
    from unittest.mock import MagicMock
    from app.providers.sarvam import SarvamProvider

    captured = {}

    class DummyClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, files=None, data=None):
            captured["file"] = files["file"]
            resp = MagicMock()
            resp.status_code = 200
            resp.json.return_value = {"transcript": "Hello doctor", "language_code": "en-IN"}
            return resp

    with patch("app.providers.sarvam.settings.sarvam_api_key", "sk_test_dummy"):
        with patch("app.providers.sarvam.httpx.AsyncClient", DummyClient):
            res = asyncio.run(
                SarvamProvider().transcribe(
                    audio_bytes=b"webm-bytes",
                    filename="patient_recording.webm",
                    content_type="audio/webm;codecs=opus",
                    language_code="en-IN",
                )
            )
    assert captured["file"][2] == "audio/webm"
    assert res.transcript == "Hello doctor"


def test_translate_unsupported_dialect_returns_warning():
    r = client.post(
        "/api/translate",
        json={"text": "म्हारे पेट में दर्द है", "source_language": "mwr", "target_language": "en-IN"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is False
    assert body["translated_text"] == ""
    assert "Marwari" in body["warning"]


def test_translate_with_mocked_provider_and_dosage_warning():
    mock_res = ProviderTranslateResult(
        translated_text="पैरासिटामोल लें और आराम करें।",  # dropped 500mg & BD
        detected_source_language="en-IN",
        confidence=0.95,
        provider="Sarvam AI (sarvam-translate:v1)",
    )
    with patch("app.providers.sarvam.SarvamProvider.translate", new=AsyncMock(return_value=mock_res)):
        r = client.post(
            "/api/translate",
            json={
                "text": "Take Paracetamol 500mg BD for 3 days.",
                "source_language": "en-IN",
                "target_language": "hi-IN",
            },
        )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is True
    assert body["low_confidence_warning"] is True
    assert len(body["safety_notes"]) >= 1


def test_tts_unsupported_scheduled_language_returns_supported_false():
    r = client.post(
        "/api/tts",
        json={"text": "নমস্কাৰ", "language_code": "as-IN"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is False
    assert body["audio_base64"] is None
    assert "Assamese" in body["warning"]


def test_tts_supported_language_with_mocked_provider():
    mock_res = ProviderTTSResult(
        audio_base64="UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=",
        content_type="audio/wav",
        provider="Sarvam AI (bulbul:v4-flash)",
    )
    with patch("app.providers.sarvam.SarvamProvider.synthesize_speech", new=AsyncMock(return_value=mock_res)):
        r = client.post(
            "/api/tts",
            json={"text": "कृपया आराम करें।", "language_code": "hi-IN"},
        )
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is True
    assert body["audio_base64"] is not None


# ── Healthcare Safety & Consultation Persistence ────────────────────────────
def test_medication_preservation_helper():
    ok_notes = check_medication_preservation(
        "Take Amoxicillin 500mg twice daily for 5 days.",
        "5 दिनों के लिए दिन में दो बार Amoxicillin 500mg लें।",
    )
    assert ok_notes == []

    bad_notes = check_medication_preservation(
        "Take Amoxicillin 500mg BD for 5 days.",
        "Amoxicillin लें।",
    )
    assert len(bad_notes) == 1


def test_consultation_lifecycle_and_mandatory_approval():
    # 1. Patient submits
    r = client.post(
        "/api/consultation",
        json={
            "patient_language": "hi-IN",
            "doctor_language": "en-IN",
            "original_text": "मुझे दो दिनों से बुखार है।",
            "translated_text": "I have had a fever for two days.",
        },
    )
    assert r.status_code == 201
    cid = r.json()["id"]
    assert r.json()["status"] == "pending"
    assert "communication assistant" in r.json()["disclaimer"].lower()

    # 2. Unapproved doctor response must be rejected (400)
    r_unapproved = client.post(
        f"/api/consultation/{cid}/respond",
        json={
            "doctor_response_original": "Take Paracetamol 500mg every 8 hours.",
            "doctor_response_translated": "हर 8 घंटे में पैरासिटामोल 500mg लें।",
            "doctor_language": "en-IN",
            "patient_language": "hi-IN",
            "doctor_approved": False,
        },
    )
    assert r_unapproved.status_code == 400

    # 3. Approved doctor response succeeds and persists
    r_approved = client.post(
        f"/api/consultation/{cid}/respond",
        json={
            "doctor_response_original": "Take Paracetamol 500mg every 8 hours.",
            "doctor_response_translated": "हर 8 घंटे में पैरासिटामोल 500mg लें।",
            "doctor_language": "en-IN",
            "patient_language": "hi-IN",
            "doctor_approved": True,
        },
    )
    assert r_approved.status_code == 200
    assert r_approved.json()["status"] == "responded"
    assert r_approved.json()["doctor_approved"] is True

    # 4. Retrieve persisted record
    r_get = client.get(f"/api/consultation/{cid}")
    assert r_get.status_code == 200
    assert r_get.json()["doctor_response_translated"] == "हर 8 घंटे में पैरासिटामोल 500mg लें।"

    # 5. Delete single consultation and confirm 404 afterwards
    r_del = client.delete(f"/api/consultation/{cid}")
    assert r_del.status_code == 200
    assert r_del.json()["deleted"] is True
    assert client.get(f"/api/consultation/{cid}").status_code == 404


def test_patient_submission_without_doctor_language_and_auto_doctor_assignment():
    # Patient submits only their native language and symptoms (doctor language unassigned)
    r = client.post(
        "/api/consultation",
        json={
            "patient_language": "hi-IN",
            "original_text": "मुझे दो दिनों से बुखार है।",
        },
    )
    assert r.status_code == 201
    data = r.json()
    cid = data["id"]
    assert data["patient_language"] == "hi-IN"
    assert data["doctor_language"] == ""
    assert data["translated_text"] == ""

    # Doctor chooses their working language (e.g. ta-IN) when responding
    r_resp = client.post(
        f"/api/consultation/{cid}/respond",
        json={
            "doctor_response_original": "இரண்டு நாட்களுக்கு ஓய்வு எடுக்கவும்.",
            "doctor_response_translated": "दो दिनों तक आराम करें।",
            "doctor_language": "ta-IN",
            "patient_language": "hi-IN",
            "doctor_approved": True,
        },
    )
    assert r_resp.status_code == 200
    assert r_resp.json()["doctor_language"] == "ta-IN"
    assert r_resp.json()["status"] == "responded"
    client.delete(f"/api/consultation/{cid}")


def test_clear_consultations_by_status_and_all():
    # Create one pending and one responded consultation
    c1 = client.post(
        "/api/consultation",
        json={
            "patient_language": "hi-IN",
            "doctor_language": "en-IN",
            "original_text": "सिर दर्द है",
            "translated_text": "Headache",
        },
    ).json()["id"]
    c2 = client.post(
        "/api/consultation",
        json={
            "patient_language": "hi-IN",
            "doctor_language": "en-IN",
            "original_text": "बुखार है",
            "translated_text": "Fever",
        },
    ).json()["id"]
    client.post(
        f"/api/consultation/{c2}/respond",
        json={
            "doctor_response_original": "Drink water",
            "doctor_response_translated": "पानी पिएं",
            "doctor_language": "en-IN",
            "patient_language": "hi-IN",
            "doctor_approved": True,
        },
    )

    # Clear only responded history
    r_clr = client.delete("/api/consultations", params={"status": "responded"})
    assert r_clr.status_code == 200
    assert r_clr.json()["deleted_count"] >= 1
    assert client.get(f"/api/consultation/{c2}").status_code == 404
    assert client.get(f"/api/consultation/{c1}").status_code == 200

    # Clear all remaining consultations
    r_all = client.delete("/api/consultations")
    assert r_all.status_code == 200
    assert client.get("/api/consultations").json() == []

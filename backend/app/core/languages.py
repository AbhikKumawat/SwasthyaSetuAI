"""
Language Registry & Capability Matrix – SwasthyaSetu AI

Covers all 22 Scheduled Indian Languages, English, and 8 regional dialects.
Capability flags reflect verified Sarvam AI official support:
- STT (Speech-to-Text): Sarvam Saaras v4 (22 scheduled languages + English)
- Automatic Language Detection: Sarvam Saaras v4 (`language_code="unknown"`)
- Mixed-Language Speech (Code-Mix): Sarvam Saaras v4 (`mode="codemix"`)
- Translation: Sarvam Translate v1 (22 scheduled languages + English)
- TTS (Text-to-Speech): Sarvam Bulbul v4 Flash (11 languages only)
- Regional dialects: Not supported by Sarvam APIs -> manual text entry fallback
"""

from dataclasses import dataclass, field
from typing import Optional


@dataclass(frozen=True)
class LanguageCapability:
    stt: bool = False
    translation: bool = False
    tts: bool = False
    auto_detect: bool = False
    mixed_language: bool = False
    stt_provider: Optional[str] = None
    translation_provider: Optional[str] = None
    tts_provider: Optional[str] = None


@dataclass(frozen=True)
class Language:
    code: str            # BCP-47 or ISO 639-3 code (e.g. hi-IN, en-IN, mwr)
    short_code: str      # Short code alias (e.g. hi, en, mwr)
    api_code: Optional[str]  # Provider BCP-47 code when supported
    name: str            # English name
    native_name: str     # Name in native script
    script: str          # Writing script
    is_scheduled: bool   # One of the 22 Eighth Schedule languages
    is_dialect: bool = False
    capabilities: LanguageCapability = field(default_factory=LanguageCapability)


# Verified Sarvam AI language support (docs.sarvam.ai):
# - saaras:v4 supports 23 languages: 22 scheduled Indian languages + en-IN
# - sarvam-translate:v1 supports 23 languages: 22 scheduled Indian languages + en-IN
# - bulbul:v4-flash supports 11 languages: bn-IN, en-IN, gu-IN, hi-IN, kn-IN,
#   ml-IN, mr-IN, od-IN, pa-IN, ta-IN, te-IN
SARVAM_STT_CODES = {
    "as-IN", "bn-IN", "brx-IN", "doi-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN",
    "ks-IN", "kok-IN", "mai-IN", "ml-IN", "mni-IN", "mr-IN", "ne-IN", "od-IN",
    "pa-IN", "sa-IN", "sat-IN", "sd-IN", "ta-IN", "te-IN", "ur-IN",
}

SARVAM_TRANSLATE_CODES = set(SARVAM_STT_CODES)

SARVAM_TTS_CODES = {
    "bn-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN",
    "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN",
}


def _cap(api_code: Optional[str]) -> LanguageCapability:
    has_stt = bool(api_code and api_code in SARVAM_STT_CODES)
    has_trans = bool(api_code and api_code in SARVAM_TRANSLATE_CODES)
    has_tts = bool(api_code and api_code in SARVAM_TTS_CODES)
    return LanguageCapability(
        stt=has_stt,
        translation=has_trans,
        tts=has_tts,
        auto_detect=has_stt,
        mixed_language=has_stt,
        stt_provider="Sarvam AI (saaras:v4)" if has_stt else None,
        translation_provider="Sarvam AI (sarvam-translate:v1)" if has_trans else None,
        tts_provider="Sarvam AI (bulbul:v4-flash)" if has_tts else None,
    )


LANGUAGE_REGISTRY: list[Language] = [
    # ── 22 Scheduled Indian Languages ───────────────────────────────────────
    Language("as-IN",  "as",  "as-IN",  "Assamese",  "অসমীয়া",     "Bengali-Assamese", True,  capabilities=_cap("as-IN")),
    Language("bn-IN",  "bn",  "bn-IN",  "Bengali",   "বাংলা",        "Bengali",          True,  capabilities=_cap("bn-IN")),
    Language("brx-IN", "brx", "brx-IN", "Bodo",      "बड़ो",          "Devanagari",       True,  capabilities=_cap("brx-IN")),
    Language("doi-IN", "doi", "doi-IN", "Dogri",     "डोगरी",         "Devanagari",       True,  capabilities=_cap("doi-IN")),
    Language("gu-IN",  "gu",  "gu-IN",  "Gujarati",  "ગુજરાતી",      "Gujarati",         True,  capabilities=_cap("gu-IN")),
    Language("hi-IN",  "hi",  "hi-IN",  "Hindi",     "हिन्दी",        "Devanagari",       True,  capabilities=_cap("hi-IN")),
    Language("kn-IN",  "kn",  "kn-IN",  "Kannada",   "ಕನ್ನಡ",         "Kannada",          True,  capabilities=_cap("kn-IN")),
    Language("ks-IN",  "ks",  "ks-IN",  "Kashmiri",  "كٲشُر",         "Perso-Arabic",     True,  capabilities=_cap("ks-IN")),
    Language("kok-IN", "kok", "kok-IN", "Konkani",   "कोंकणी",        "Devanagari",       True,  capabilities=_cap("kok-IN")),
    Language("mai-IN", "mai", "mai-IN", "Maithili",  "मैथिली",        "Devanagari",       True,  capabilities=_cap("mai-IN")),
    Language("ml-IN",  "ml",  "ml-IN",  "Malayalam", "മലയാളം",        "Malayalam",        True,  capabilities=_cap("ml-IN")),
    Language("mni-IN", "mni", "mni-IN", "Manipuri",  "মেইতেই লোন্",  "Meitei / Bengali", True,  capabilities=_cap("mni-IN")),
    Language("mr-IN",  "mr",  "mr-IN",  "Marathi",   "मराठी",          "Devanagari",       True,  capabilities=_cap("mr-IN")),
    Language("ne-IN",  "ne",  "ne-IN",  "Nepali",    "नेपाली",         "Devanagari",       True,  capabilities=_cap("ne-IN")),
    Language("od-IN",  "od",  "od-IN",  "Odia",      "ଓଡ଼ିଆ",          "Odia",             True,  capabilities=_cap("od-IN")),
    Language("pa-IN",  "pa",  "pa-IN",  "Punjabi",   "ਪੰਜਾਬੀ",         "Gurmukhi",         True,  capabilities=_cap("pa-IN")),
    Language("sa-IN",  "sa",  "sa-IN",  "Sanskrit",  "संस्कृतम्",       "Devanagari",       True,  capabilities=_cap("sa-IN")),
    Language("sat-IN", "sat", "sat-IN", "Santali",   "ᱥᱟᱱᱛᱟᱲᱤ",        "Ol Chiki",         True,  capabilities=_cap("sat-IN")),
    Language("sd-IN",  "sd",  "sd-IN",  "Sindhi",    "سنڌي",           "Perso-Arabic",     True,  capabilities=_cap("sd-IN")),
    Language("ta-IN",  "ta",  "ta-IN",  "Tamil",     "தமிழ்",           "Tamil",            True,  capabilities=_cap("ta-IN")),
    Language("te-IN",  "te",  "te-IN",  "Telugu",    "తెలుగు",          "Telugu",           True,  capabilities=_cap("te-IN")),
    Language("ur-IN",  "ur",  "ur-IN",  "Urdu",      "اردو",            "Perso-Arabic",     True,  capabilities=_cap("ur-IN")),

    # ── English ─────────────────────────────────────────────────────────────
    Language("en-IN",  "en",  "en-IN",  "English",   "English",        "Latin",            False, capabilities=_cap("en-IN")),

    # ── Regional Dialects (manual text fallback; no API claims made) ────────
    Language("mwr", "mwr", None, "Marwari",      "मारवाड़ी",      "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("bho", "bho", None, "Bhojpuri",     "भोजपुरी",       "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("raj", "raj", None, "Rajasthani",   "राजस्थानी",     "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("bgc", "bgc", None, "Haryanvi",     "हरयाणवी",       "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("hne", "hne", None, "Chhattisgarhi","छत्तीसगढ़ी",   "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("gbm", "gbm", None, "Garhwali",     "गढ़वाली",        "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("kfy", "kfy", None, "Kumaoni",      "कुमाऊँनी",       "Devanagari", False, is_dialect=True, capabilities=_cap(None)),
    Language("tcy", "tcy", None, "Tulu",         "ತುಳು",           "Kannada",    False, is_dialect=True, capabilities=_cap(None)),
]

LANGUAGE_MAP: dict[str, Language] = {}
for _lang in LANGUAGE_REGISTRY:
    LANGUAGE_MAP[_lang.code] = _lang
    LANGUAGE_MAP[_lang.code.lower()] = _lang
    LANGUAGE_MAP[_lang.short_code] = _lang
    LANGUAGE_MAP[_lang.short_code.lower()] = _lang
LANGUAGE_MAP["or-IN"] = LANGUAGE_MAP["od-IN"]
LANGUAGE_MAP["or"] = LANGUAGE_MAP["od-IN"]


def get_language(code: str) -> Optional[Language]:
    if not code:
        return None
    return LANGUAGE_MAP.get(code.strip()) or LANGUAGE_MAP.get(code.strip().lower())


def get_capability_matrix() -> list[dict]:
    rows = []
    for lang in LANGUAGE_REGISTRY:
        c = lang.capabilities
        providers = sorted(
            {p for p in (c.stt_provider, c.translation_provider, c.tts_provider) if p}
        )
        rows.append({
            "code": lang.code,
            "short_code": lang.short_code,
            "name": lang.name,
            "native_name": lang.native_name,
            "script": lang.script,
            "is_scheduled": lang.is_scheduled,
            "is_dialect": lang.is_dialect,
            "stt": c.stt,
            "stt_provider": c.stt_provider,
            "translation": c.translation,
            "translation_provider": c.translation_provider,
            "tts": c.tts,
            "tts_provider": c.tts_provider,
            "auto_detect": c.auto_detect,
            "mixed_language": c.mixed_language,
            "provider_name": ", ".join(providers) if providers else "Manual Fallback Only",
        })
    return rows

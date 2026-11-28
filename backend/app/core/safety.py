"""
Healthcare communication safety helpers.
- Never generates diagnoses or treatment recommendations.
- Checks preservation of medication dosages, units, numeric quantities,
  and dosing schedules between original text and translated output.
"""
import re
import unicodedata

# Standardized pharmacological dosage & dosing pattern (not natural language words like 'days')
_DOSAGE_PATTERN = re.compile(
    r"\b(?:\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|gm|ml|l|iu|meq|mmol|%)"
    r"|\d+-\d+-\d+(?:-\d+)?"
    r"|(?:OD|BD|TID|QID|HS|SOS|PRN|STAT))\b",
    re.IGNORECASE,
)

_NUMBER_PATTERN = re.compile(r"\d+(?:[.,]\d+)?")


def _normalize_digits(text: str) -> str:
    """Normalize Indic/Unicode decimal numerals (e.g. '५' -> '5') for comparison."""
    out = []
    for ch in text:
        if ch.isdigit() and not ("0" <= ch <= "9"):
            try:
                out.append(str(unicodedata.digit(ch)))
                continue
            except (TypeError, ValueError):
                pass
        out.append(ch)
    return "".join(out)


def check_medication_preservation(source_text: str, translated_text: str) -> list[str]:
    """
    Compare dosage expressions and numeric quantities between source and translation.
    Returns human-readable safety warnings if values appear dropped or altered.
    """
    warnings: list[str] = []
    if not source_text or not translated_text:
        return warnings

    src_norm = _normalize_digits(source_text)
    tgt_norm = _normalize_digits(translated_text)

    src_dosages = {re.sub(r"\s+", "", m.group(0).lower()) for m in _DOSAGE_PATTERN.finditer(src_norm)}
    tgt_compact = re.sub(r"\s+", "", tgt_norm.lower())

    missing_dosages = [d for d in sorted(src_dosages) if d not in tgt_compact]
    src_numbers = set(_NUMBER_PATTERN.findall(src_norm))
    tgt_numbers = set(_NUMBER_PATTERN.findall(tgt_norm))
    missing_numbers = sorted(n for n in src_numbers if n not in tgt_numbers)

    if missing_dosages:
        warnings.append(
            "Medication dosage/schedule tokens may have changed during translation "
            f"({', '.join(missing_dosages)}). Verify exact dose, units, and frequency before approval."
        )
    elif missing_numbers:
        warnings.append(
            "Numeric quantities from the original message were not found in translation "
            f"({', '.join(missing_numbers)}). Please verify quantities carefully."
        )
    return warnings


def evaluate_translation_quality(
    source_text: str,
    translated_text: str,
    source_code: str,
    target_code: str,
) -> tuple[bool, list[str]]:
    """
    Determine whether a low-confidence / verification warning should be raised.
    """
    notes = check_medication_preservation(source_text, translated_text)
    low_conf = False

    if not translated_text.strip():
        low_conf = True
        notes.append("Translation returned empty text.")
    elif source_code != target_code and translated_text.strip() == source_text.strip() and len(source_text.strip()) > 6:
        low_conf = True
        notes.append("Translated output is identical to source text — please verify manually.")
    elif notes:
        low_conf = True

    return low_conf, notes

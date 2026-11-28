"""
Consultation workflow endpoints with SQLite persistence.

SAFETY:
- Communication assistant only; never generates diagnoses or recommends medicines.
- Requires explicit doctor approval (`doctor_approved=True`) before sharing
  translated instructions/prescriptions with the patient.
- Verifies dosage/unit/frequency preservation between doctor input and translation.
"""
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, field_validator

from app.core.languages import get_language
from app.core.safety import check_medication_preservation
from app.core.storage import (
    create_consultation,
    delete_consultation_by_id,
    delete_consultations,
    get_consultation_by_id,
    list_all_consultations,
    update_consultation_response,
)

router = APIRouter()

SAFETY_DISCLAIMER = (
    "This platform is a multilingual communication assistant only. "
    "It does not provide medical diagnoses or treatment recommendations. "
    "All clinical decisions must be made by a licensed healthcare professional."
)


class PatientSubmission(BaseModel):
    patient_language: str
    doctor_language: Optional[str] = None
    original_text: str
    translated_text: Optional[str] = None
    detected_language: Optional[str] = None
    mixed_language_mode: bool = False

    @field_validator("original_text")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Text cannot be empty")
        return v.strip()


class DoctorResponse(BaseModel):
    doctor_response_original: str
    doctor_response_translated: str
    doctor_language: str
    patient_language: str
    doctor_approved: bool = False

    @field_validator("doctor_response_original", "doctor_response_translated")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Response text cannot be empty")
        return v.strip()


class ConsultationOut(BaseModel):
    id: str
    status: str
    created_at: str
    responded_at: Optional[str] = None
    patient_language: str
    doctor_language: str
    original_text: str
    translated_text: str
    detected_language: Optional[str] = None
    mixed_language_mode: bool = False
    doctor_response_original: Optional[str] = None
    doctor_response_translated: Optional[str] = None
    doctor_approved: bool = False
    safety_warnings: list[str] = []
    disclaimer: str


@router.post("/consultation", response_model=ConsultationOut, status_code=201)
async def submit_consultation(submission: PatientSubmission):
    p_lang = get_language(submission.patient_language)
    if p_lang is None:
        raise HTTPException(status_code=400, detail=f"Unknown patient language: {submission.patient_language}")

    d_code = ""
    if submission.doctor_language:
        d_lang = get_language(submission.doctor_language)
        if d_lang is None:
            raise HTTPException(status_code=400, detail=f"Unknown doctor language: {submission.doctor_language}")
        d_code = d_lang.code

    cid = str(uuid.uuid4())
    record = {
        "id": cid,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "responded_at": None,
        "patient_language": p_lang.code,
        "doctor_language": d_code,
        "original_text": submission.original_text,
        "translated_text": (submission.translated_text or "").strip(),
        "detected_language": submission.detected_language,
        "mixed_language_mode": submission.mixed_language_mode,
        "doctor_response_original": None,
        "doctor_response_translated": None,
        "doctor_approved": False,
        "safety_warnings": [],
        "disclaimer": SAFETY_DISCLAIMER,
    }
    return create_consultation(record)


@router.get("/consultation/{consultation_id}", response_model=ConsultationOut)
async def get_consultation(consultation_id: str):
    record = get_consultation_by_id(consultation_id)
    if not record:
        raise HTTPException(status_code=404, detail="Consultation not found")
    record["safety_warnings"] = check_medication_preservation(
        record.get("doctor_response_original") or "",
        record.get("doctor_response_translated") or "",
    )
    return record


@router.get("/consultations", response_model=list[ConsultationOut])
async def list_consultations():
    records = list_all_consultations()
    for rec in records:
        rec["safety_warnings"] = check_medication_preservation(
            rec.get("doctor_response_original") or "",
            rec.get("doctor_response_translated") or "",
        )
    return records


@router.post("/consultation/{consultation_id}/respond", response_model=ConsultationOut)
async def doctor_respond(consultation_id: str, response: DoctorResponse):
    existing = get_consultation_by_id(consultation_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if not response.doctor_approved:
        raise HTTPException(
            status_code=400,
            detail="Doctor verification and approval (doctor_approved=true) is required before sharing translated responses or prescriptions with the patient.",
        )

    d_lang = get_language(response.doctor_language)
    if d_lang is None:
        raise HTTPException(status_code=400, detail=f"Unknown doctor language: {response.doctor_language}")

    safety_warnings = check_medication_preservation(
        response.doctor_response_original,
        response.doctor_response_translated,
    )

    updated = update_consultation_response(
        consultation_id=consultation_id,
        doctor_language=d_lang.code,
        doctor_response_original=response.doctor_response_original,
        doctor_response_translated=response.doctor_response_translated,
        doctor_approved=response.doctor_approved,
        responded_at=datetime.now(timezone.utc).isoformat(),
    )
    updated["safety_warnings"] = safety_warnings
    return updated


@router.delete("/consultation/{consultation_id}")
async def delete_consultation(consultation_id: str):
    if not delete_consultation_by_id(consultation_id):
        raise HTTPException(status_code=404, detail="Consultation not found")
    return {"deleted": True, "id": consultation_id}


@router.delete("/consultations")
async def clear_consultations(status: Optional[str] = None):
    if status is not None and status not in ("pending", "responded", "draft"):
        raise HTTPException(status_code=400, detail=f"Invalid status filter: {status}")
    deleted_count = delete_consultations(status=status)
    return {"deleted_count": deleted_count, "status": status}

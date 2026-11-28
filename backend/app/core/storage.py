"""
SQLite persistence for consultations.
Stores records inside settings.data_dir (mounted volume /app/data in Docker).
"""
import os
import sqlite3
from pathlib import Path
from typing import Optional

from app.core.config import settings


def _db_path() -> Path:
    data_dir = Path(os.environ.get("DATA_DIR", settings.data_dir))
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir / "consultations.db"


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS consultations (
            id TEXT PRIMARY KEY,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL,
            responded_at TEXT,
            patient_language TEXT NOT NULL,
            doctor_language TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            detected_language TEXT,
            mixed_language_mode INTEGER NOT NULL DEFAULT 0,
            doctor_response_original TEXT,
            doctor_response_translated TEXT,
            doctor_approved INTEGER NOT NULL DEFAULT 0,
            disclaimer TEXT NOT NULL
        )
        """
    )
    conn.commit()
    return conn


def _row_to_dict(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["doctor_approved"] = bool(d["doctor_approved"])
    d["mixed_language_mode"] = bool(d["mixed_language_mode"])
    return d


def create_consultation(record: dict) -> dict:
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO consultations (
                id, status, created_at, responded_at, patient_language, doctor_language,
                original_text, translated_text, detected_language, mixed_language_mode,
                doctor_response_original, doctor_response_translated, doctor_approved, disclaimer
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["status"],
                record["created_at"],
                record.get("responded_at"),
                record["patient_language"],
                record["doctor_language"],
                record["original_text"],
                record["translated_text"],
                record.get("detected_language"),
                1 if record.get("mixed_language_mode") else 0,
                record.get("doctor_response_original"),
                record.get("doctor_response_translated"),
                1 if record.get("doctor_approved") else 0,
                record["disclaimer"],
            ),
        )
        conn.commit()
    return record


def get_consultation_by_id(consultation_id: str) -> Optional[dict]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM consultations WHERE id = ?",
            (consultation_id,),
        ).fetchone()
    return _row_to_dict(row) if row else None


def list_all_consultations() -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM consultations ORDER BY created_at DESC"
        ).fetchall()
    return [_row_to_dict(r) for r in rows]


def update_consultation_response(
    consultation_id: str,
    doctor_language: str,
    doctor_response_original: str,
    doctor_response_translated: str,
    doctor_approved: bool,
    responded_at: str,
) -> Optional[dict]:
    status = "responded" if doctor_approved else "draft"
    with _connect() as conn:
        cur = conn.execute(
            """
            UPDATE consultations
            SET doctor_language = ?,
                doctor_response_original = ?,
                doctor_response_translated = ?,
                doctor_approved = ?,
                status = ?,
                responded_at = ?
            WHERE id = ?
            """,
            (
                doctor_language,
                doctor_response_original,
                doctor_response_translated,
                1 if doctor_approved else 0,
                status,
                responded_at,
                consultation_id,
            ),
        )
        conn.commit()
        if cur.rowcount == 0:
            return None
    return get_consultation_by_id(consultation_id)


def delete_consultation_by_id(consultation_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM consultations WHERE id = ?",
            (consultation_id,),
        )
        conn.commit()
        return cur.rowcount > 0


def delete_consultations(status: Optional[str] = None) -> int:
    with _connect() as conn:
        if status:
            cur = conn.execute(
                "DELETE FROM consultations WHERE status = ?",
                (status,),
            )
        else:
            cur = conn.execute("DELETE FROM consultations")
        conn.commit()
        return cur.rowcount

"""
SwasthyaSetu AI – FastAPI Backend
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import health, languages, transcribe, translate, tts, consultation
from app.core.config import settings

app = FastAPI(
    title="SwasthyaSetu AI API",
    description=(
        "Voice-first multilingual healthcare communication platform for rural India. "
        "This is a communication assistant, NOT a diagnostic tool. "
        "It never generates diagnoses or recommends medicines."
    ),
    version="1.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

origins = [o.strip() for o in settings.allowed_origins.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://swasthya-setu-ai-fawn.vercel.app",
        "http://localhost:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router,       prefix="/api", tags=["Health"])
app.include_router(languages.router,    prefix="/api", tags=["Languages"])
app.include_router(transcribe.router,   prefix="/api", tags=["Transcription"])
app.include_router(translate.router,    prefix="/api", tags=["Translation"])
app.include_router(tts.router,          prefix="/api", tags=["Text-to-Speech"])
app.include_router(consultation.router, prefix="/api", tags=["Consultation"])


@app.get("/", tags=["Root"])
async def root():
    return {
        "service": "SwasthyaSetu AI",
        "status": "running",
        "docs": "/docs",
        "disclaimer": (
            "This service is a communication assistant only. "
            "It does not provide medical diagnoses or treatment recommendations."
        ),
    }

"""Health check endpoint."""
from datetime import datetime, timezone
from fastapi import APIRouter
from app.core.config import settings

router = APIRouter()


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "SwasthyaSetu AI Backend",
        "provider": settings.ai_provider,
        "provider_configured": bool((settings.sarvam_api_key or "").strip()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

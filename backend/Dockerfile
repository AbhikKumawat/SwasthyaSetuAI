# ── SwasthyaSetu AI – Backend Dockerfile ────────────────────────────────────
FROM python:3.12-slim

LABEL maintainer="SwasthyaSetu AI Team"
LABEL description="FastAPI backend for SwasthyaSetu AI multilingual healthcare platform"

RUN apt-get update && apt-get install -y --no-install-recommends \
        curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first for layer caching
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source
COPY . .

# Create persistent SQLite data directory owned by non-root user
RUN mkdir -p /app/data \
    && useradd -m -u 1001 appuser \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8000/api/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

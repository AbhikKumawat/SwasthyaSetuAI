# ── SwasthyaSetu AI – Frontend Dockerfile ───────────────────────────────────
FROM node:22-alpine AS base

LABEL maintainer="SwasthyaSetu AI Team"
LABEL description="React/Vite frontend for SwasthyaSetu AI"

WORKDIR /app

# Install dependencies first for layer caching
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

# Copy source
COPY . .

EXPOSE 5173

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD wget -qO- http://localhost:5173/ || exit 1

CMD ["npm", "run", "dev"]

# SwasthyaSetu AI — स्वास्थ्यसेतु

> **Voice-first multilingual healthcare communication platform for rural India**  
> Built for Scaler Build for Bharat — Round 2

---

## Quick Start

```bash
cp .env.example .env
# Add your Sarvam AI Model API subscription key to .env
docker compose up --build
```

No separate Node.js, Python, `npm install`, or `pip install` steps are required on the evaluator machine.

| Service | URL | Description |
|---|---|---|
| Frontend UI | http://localhost:5173 | React + Vite patient, doctor & language capability portal |
| Backend API | http://localhost:8000 | FastAPI REST service |
| Swagger Docs | http://localhost:8000/docs | OpenAPI interactive documentation |
| ReDoc | http://localhost:8000/redoc | ReDoc API documentation |

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (with `docker compose`)
- A **Sarvam AI Model API subscription key** from [dashboard.sarvam.ai](https://dashboard.sarvam.ai/)

---

## Setup Instructions

### 1. Clone and configure environment
```bash
git clone <repo-url>
cd SSAI
cp .env.example .env
```

Edit `.env` and set your Sarvam AI API subscription key:
```env
AI_PROVIDER=sarvam
SARVAM_API_KEY=your_sarvam_api_subscription_key
```

### 2. Build and launch
```bash
docker compose up --build
```

### 3. Stop services
```bash
docker compose down
```
Persistent SQLite consultation history is preserved in the `backend_data` Docker volume (`/app/data/consultations.db`).

---

## Core Workflows

### Patient Portal (`/`)
1. **New Consultation**:
   - Select Patient & Doctor languages (with real-time capability checks for STT, Translation, TTS, Auto-Detect, and Code-Mix).
   - Optionally enable **Automatic Language Detection** (`saaras:v4`) or **Mixed-Language Speech** (`mode="codemix"`).
   - Record audio via microphone (Web MediaRecorder API), play back to verify, and transcribe via `/api/transcribe` — or enter symptoms manually when STT is unsupported.
   - Review/edit the transcribed text and translate into the doctor's language via `/api/translate`.
   - Confirm and submit the consultation.
2. **Doctor's Reply**:
   - Look up any submitted Consultation ID.
   - View the doctor's approved translation and listen via `/api/tts` (**Sarvam Bulbul v4 Flash**), or read directly when TTS is unavailable for a language.

### Doctor Console (`/doctor`)
1. Browse and filter (`All`, `Pending`, `Responded`) submitted patient consultations.
2. Inspect both original patient text and translated text.
3. Compose instructions (with medication/dosage preservation checks) and translate to the patient's language.
4. Preview patient audio (TTS) where supported.
5. Check the mandatory verification/approval checkbox and send the response.

### Language Capability Matrix (`/languages`)
Displays verified per-language capability flags across **all 22 Scheduled Indian Languages + English + 8 Regional Dialects** (31 total):
- **STT, Auto-Detect & Code-Mix (`saaras:v4`)**: 22 Scheduled Languages + English (`23` supported; `8` dialects unsupported -> manual fallback)
- **Translation (`sarvam-translate:v1`)**: 22 Scheduled Languages + English (`23` supported; `8` dialects unsupported -> manual fallback)
- **Text-to-Speech (`bulbul:v4-flash`)**: Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu (`11` supported; remaining `12` scheduled languages and `8` dialects clearly marked unsupported)

The application never silently substitutes Hindi or another language when a capability is unavailable.

---

## Healthcare Safety Guardrails

- **Communication aid only**: Never generates diagnoses or recommends treatments/medications.
- **Dosage preservation check**: Validates that numeric quantities, units (`mg`, `ml`, `mcg`, etc.), and dosing schedules (`1-0-1`, `BD`, `TID`, etc.) remain intact across translation.
- **Mandatory clinician approval**: `POST /api/consultation/{id}/respond` rejects unapproved responses (`doctor_approved=true` required).

---

## Running Automated Tests

```bash
cd backend
pip install -r requirements.txt -r tests/requirements-test.txt
pytest tests/test_all.py -v
```

---

## Architecture

```
SSAI/
├── backend/
│   ├── app/
│   │   ├── api/            # health, languages, transcribe, translate, tts, consultation
│   │   ├── core/           # config, languages registry, safety checks, SQLite storage
│   │   ├── providers/      # modular provider interface + Sarvam AI implementation
│   │   └── main.py
│   ├── tests/              # pytest test suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Alert, CapabilityBadge, LanguageSelector
│   │   ├── pages/          # PatientDashboard, DoctorDashboard, LanguageMatrix
│   │   ├── services/       # Axios API client
│   │   └── styles/         # Clinical design system CSS
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
├── .env.example
└── README.md
```

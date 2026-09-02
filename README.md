# 🌿 FRA Atlas — AI-powered Document Intelligence & WebGIS Decision Support System

> **Turning Forest Rights Act claim documents into validated insights for government decision-making**
> States: Madhya Pradesh · Odisha · Tripura · Telangana

FRA Atlas is a full-stack document-intelligence and WebGIS decision-support platform designed to help government officials monitor and evaluate Forest Rights Act (FRA) implementation. It processes claim documents through an end-to-end pipeline — secure PDF ingestion → OCR → Claude-based structured extraction → Pydantic validation → database storage — and turns the resulting data into searchable claims, approval workflows, geospatial maps, monitoring dashboards, and auditable decision-support tools.

---

## 📸 Features

| Feature | Description |
|---|---|
| 🗺️ **Live WebGIS Map** | Leaflet.js map with colour-coded claim markers, satellite/terrain/OSM tile layers, state-level filtering |
| 📋 **Claim Approval Queue** | Admin approve/reject workflow with real-time status updates |
| 📤 **Secure Upload Pipeline** | PDF validation → SHA-256 hashing → OCR (PyMuPDF + Tesseract) → Claude AI extraction → Pydantic validation → Supabase |
| 📊 **Forest Monitoring** | State-wise approval rates, claim type distribution, area statistics |
| 🔍 **Audit Log** | Immutable append-only log (UPDATE/DELETE revoked at DB level) |
| 🔒 **Security Dashboard** | Live JWT payload display, TLS/cipher status, all cryptographic controls |

---

## 🔐 Security Architecture

This project implements every layer of the CIA + Non-repudiation model:

| Layer | Mechanism |
|---|---|
| **Transport** | TLS 1.3 with ECDHE (forward secrecy) |
| **Authentication** | Google OAuth 2.0 / OIDC → JWT HS256 |
| **Authorisation** | RBAC (admin / officer) at API + DB (Supabase RLS) |
| **Integrity** | SHA-256 fingerprint on every uploaded PDF |
| **Injection prevention** | Filename sanitization, MIME check, Pydantic schema on AI output |
| **Non-repudiation** | Append-only audit log (DB-level DELETE revoked) |
| **XSS prevention** | JWT stored in JS module scope — never localStorage |
| **CSRF prevention** | Custom `Authorization` header (browsers block cross-origin headers) |

---

## 🗂️ Project Structure

```
fra-atlas/
├── backend/
│   ├── backend_server.py          # FastAPI app — all routes + security middleware
│   ├── ocr_service/
│   │   └── ocr_agent.py           # PyMuPDF + Tesseract OCR pipeline
│   ├── metadata_extractor/
│   │   └── metadata.py            # Claude AI form parser + Pydantic validation
│   ├── database/
│   │   ├── claims.py              # Supabase claims + audit log operations
│   │   └── points.py              # GeoJSON feature collection builder
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api.js                 # Axios instance — in-memory JWT injection
│   │   ├── context/AuthContext.jsx
│   │   ├── components/
│   │   │   ├── Sidebar.jsx
│   │   │   ├── TopBar.jsx
│   │   │   └── MapView.jsx        # Leaflet WebGIS
│   │   ├── pages/
│   │   │   ├── Auth.jsx           # Google OAuth + email login
│   │   │   ├── LiveMap.jsx
│   │   │   ├── Claims.jsx
│   │   │   ├── Upload.jsx
│   │   │   ├── Monitoring.jsx
│   │   │   ├── AuditLog.jsx
│   │   │   └── Security.jsx
│   │   └── index.css              # Full design system (CSS variables)
│   ├── package.json
│   └── .env.example
└── docs/
    └── schema.sql                 # Supabase PostgreSQL schema with RLS policies
```

---

## 🚀 Quick Start

### Prerequisites

- Python 3.12+
- Node.js 18+
- [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) installed at OS level
- A [Supabase](https://supabase.com) project (free tier works)
- An [Anthropic API key](https://console.anthropic.com)
- A [Google Cloud](https://console.cloud.google.com) project with OAuth 2.0 credentials

---

### 1. Database Setup

Open your Supabase project → **SQL Editor** → paste the contents of `docs/schema.sql` and run it.

---

### 2. Backend

```bash
cd backend

# Copy and fill in your secrets
cp .env.example .env
# Edit .env with your SUPABASE_URL, SUPABASE_KEY, ANTHROPIC_API_KEY,
# JWT_SECRET, GOOGLE_CLIENT_ID, ADMIN_EMAILS

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Install Tesseract (OS-level)
# Ubuntu/Debian:  sudo apt install tesseract-ocr
# macOS:          brew install tesseract
# Windows:        https://github.com/tesseract-ocr/tesseract/releases

# Run the server
uvicorn backend_server:app --reload --port 8000
```

API docs are auto-generated at **http://localhost:8000/docs**

---

### 3. Frontend

```bash
cd frontend

# Copy and fill in your values
cp .env.example .env
# Set VITE_API_URL=http://localhost:8000
# Set VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com

npm install
npm run dev
```

Open **http://localhost:5173**

---

## 🌐 Google OAuth Setup

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project → Enable **Google Identity** API
3. Credentials → Create → **OAuth 2.0 Client ID** (Web application)
4. Authorised JavaScript origins: `http://localhost:5173` (+ your production domain)
5. Authorised redirect URIs: `http://localhost:5173` (GSI handles the redirect internally)
6. Copy the Client ID into `frontend/.env` and `backend/.env`

---

## 🚢 Deployment

### Backend → Render

1. Push to GitHub
2. New Web Service → connect repo → set root to `backend/`
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn backend_server:app --host 0.0.0.0 --port $PORT`
5. Add all `.env` variables in the Render dashboard

### Frontend → Netlify / Vercel

1. Set root to `frontend/`
2. Build command: `npm run build`
3. Output directory: `dist`
4. Add environment variables: `VITE_API_URL` (your Render backend URL), `VITE_GOOGLE_CLIENT_ID`

> After deployment, update `FRONTEND_URL` in your backend `.env` to your Netlify URL, and add the production domain to your Google OAuth authorised origins.

---

## 🔌 API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/google` | Public | Exchange Google ID token for JWT |
| `GET` | `/auth/me` | JWT | Current user info |
| `POST` | `/upload` | JWT | Upload PDF → OCR → AI → DB |
| `GET` | `/pending` | JWT | Pending claims (RBAC-filtered) |
| `GET` | `/mapping` | JWT | GeoJSON FeatureCollection for map |
| `POST` | `/update_claim` | Admin JWT | Approve or reject a claim |
| `GET` | `/audit` | Admin JWT | Audit log |
| `GET` | `/health` | Public | Health check |

---

## 🧪 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 · React Router · Leaflet.js |
| Styling | Pure CSS (design system in `index.css`) |
| Auth | Google OAuth 2.0 / OIDC · JWT HS256 |
| Backend | FastAPI · Uvicorn · Python 3.12 |
| OCR | PyMuPDF + Tesseract |
| AI | Anthropic Claude API (claude-opus-4-6) |
| Validation | Pydantic v2 |
| Database | Supabase (PostgreSQL) |
| Hosting | Render (backend) · Netlify (frontend) |

---

## 📄 License

MIT — see [LICENSE](LICENSE)


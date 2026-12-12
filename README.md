# Nexora AI — Enterprise RAG Platform

**Nexora AI** is a multi-user Enterprise Retrieval-Augmented Generation (RAG) web application and installable Progressive Web App (PWA). Teams can upload PDF, DOCX, and Excel files, enforce document-level access permissions, and ask natural-language questions powered by Google Gemini with verifiable page and sheet source citations.

## Key Features
- **Multi-Format Document Ingestion:** Upload and parse `.pdf`, `.docx`, and `.xlsx` files with file-signature/MIME validation, storage isolation, and live processing status.
- **Hybrid RAG Pipeline:** Combines `pgvector` HNSW semantic similarity search with PostgreSQL GIN full-text search via Reciprocal Rank Fusion (RRF), conversational query rewriting, reranking, and retrieval evaluation.
- **Verifiable Source Citations & Guardrails:** AI answers include inline `[S1]`/`[S2]` citations mapped to exact document filenames, page numbers, or Excel sheet names, and transparently refuse out-of-context queries.
- **Multi-User Security & Admin RBAC:** Argon2id password hashing, HttpOnly JWT cookie sessions, document-level sharing (`viewer`/`editor`), and an Admin Panel for user role/status auditing.
- **Workspace Dashboard & Analytics:** Track document indexing metrics, daily usage trends, citation rates, and response latency with Light/Dark themes.
- **Installable PWA & Mobile Support:** Custom Web App Manifest, Service Worker offline fallback (`/offline`), and responsive mobile navigation.

## Tech Stack
- **Frontend:** Next.js 16 (App Router, Standalone Build, PWA), React 19, TypeScript, Tailwind CSS, Lucide Icons
- **Backend:** Python 3.12, FastAPI, SQLAlchemy, Argon2id + HttpOnly JWT Auth
- **Database:** PostgreSQL 16 + `pgvector` (HNSW Vector Index + PostgreSQL Full-Text GIN Index)
- **AI / RAG:** Google Gemini (`gemini-embedding-001` & `gemini-3.5-flash-lite`), LangChain Text Splitters
- **DevOps:** Docker (`Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`)

## Project Structure
```text
Nexora_AI/
├── frontend/               # Next.js TypeScript frontend + PWA + Dockerfile
├── backend/                # FastAPI Python backend + pytest suite + Dockerfile
├── infra/postgres/         # PostgreSQL + pgvector init SQL
├── docker-compose.yml      # Local development PostgreSQL + pgvector container
├── docker-compose.prod.yml # Full-stack production Docker Compose (DB + API + Web)
├── DEPLOYMENT.md           # Production deployment & security checklist
└── .env.example            # Root environment variable template
```

## Quick Start (Local Development)

### 1. Configure Environment Variables
- Copy `backend/.env.example` to `backend/.env` and set your `GEMINI_API_KEY` and a strong `JWT_SECRET_KEY`.
- Copy `frontend/.env.example` to `frontend/.env.local`.

### 2. Start PostgreSQL + pgvector (Docker)
```powershell
docker compose up -d
```

### 3. Start Backend API (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run_server.py
```

### 4. Start Frontend App (Next.js)
```powershell
cd frontend
npm install
npm run build
npm run start
```
Open `http://localhost:3000` in your browser (or `http://localhost:8000/docs` for API Swagger docs in development mode).

## Testing
```powershell
# Backend security, RAG, and functional test suite
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend lint and production build check
cd ..\frontend
npm run lint
npm run build
```

## Production Docker & Deployment
For full-stack containerized deployment (`postgres` + `backend` + `frontend`) and cloud hosting instructions, see [DEPLOYMENT.md](./DEPLOYMENT.md):
```powershell
docker compose -f docker-compose.prod.yml up -d --build
```

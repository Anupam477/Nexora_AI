# Nexora AI — Enterprise RAG Platform

**Nexora AI** ek multi-user Enterprise Retrieval-Augmented Generation (RAG) Web Application + installable PWA hai. Users PDF, DOCX aur Excel files upload kar sakte hain, document-level access permissions manage kar sakte hain, aur Gemini AI se verifiable page-level source citations ke saath accurate Q&A kar sakte hain.

## Tech Stack
- **Frontend:** Next.js 16 (App Router, Standalone Build, PWA), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons
- **Backend:** Python 3.12, FastAPI, SQLAlchemy, Argon2id + HttpOnly JWT Auth
- **Database:** PostgreSQL 16 + `pgvector` (HNSW Vector Index + PostgreSQL Full-Text GIN Index)
- **AI / RAG:** Google Gemini (`gemini-embedding-001` & `gemini-2.5-flash`), Hybrid Search (RRF), Query Rewriting, Reranking & Retrieval Evaluation
- **DevOps:** Docker (`Dockerfile` + `docker-compose.yml` & `docker-compose.prod.yml`)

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

### 1. Start PostgreSQL + pgvector (Docker)
```powershell
docker compose up -d
```

### 2. Backend Setup (FastAPI)
```powershell
cd backend
.\.venv\Scripts\python.exe run_server.py
```

### 3. Frontend Setup (Next.js)
```powershell
cd frontend
npm run build
npm run start
```

## Production Docker & Deployment
Full production stack run karne ya cloud par deploy karne ke liye [DEPLOYMENT.md](./DEPLOYMENT.md) follow karein:
```powershell
docker compose -f docker-compose.prod.yml up -d --build
```

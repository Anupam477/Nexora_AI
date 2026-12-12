# Nexora AI — Production Deployment & Security Guide

This guide provides exact instructions for running **Nexora AI** securely with **Docker** or deploying it to cloud hosting providers.

---

## 1. Pre-Deployment Security Checklist

Verify these five items before launching in production:

1. **Strong `JWT_SECRET_KEY` (Required):**
   When `ENVIRONMENT=production`, the backend automatically blocks weak or default secrets at startup. Generate a strong key with:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
2. **HTTPS & Cookies (`AUTH_COOKIE_SECURE`):**
   - Keep `AUTH_COOKIE_SECURE=false` when testing locally over `http://localhost:3000`.
   - Set `AUTH_COOKIE_SECURE=true` when deployed behind HTTPS (`https://...`).
   - **Important:** Service Workers (PWA installation) and `Secure` cookies require HTTPS in production.
3. **Strict `CORS_ORIGINS`:**
   Avoid wildcard (`*`) origins — specify only your live frontend origin (e.g., `https://app.yourdomain.com`).
4. **API Key Isolation:**
   Keep `GEMINI_API_KEY` and `JWT_SECRET_KEY` strictly in backend environment variables; only `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL` are exposed to the frontend.
5. **Upload Persistence:**
   Mount the `nexora_uploads` volume (or connect S3-compatible object storage) so uploaded PDF, DOCX, and Excel files persist across container restarts.

---

## 2. Option A: Full-Stack Docker Deployment (Single Machine / VPS / AWS EC2)

Runs all 3 services together:
- `postgres` (`pgvector/pgvector:pg16`)
- `backend` (`FastAPI + Uvicorn` on port `8000`)
- `frontend` (`Next.js Standalone` on port `3000`)

### Step 1: Create root `.env`
```powershell
Copy-Item .env.example .env
```
Edit `.env` and set a strong `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, and your `GEMINI_API_KEY`.

### Step 2: Stop local dev PostgreSQL (if running)
```powershell
docker compose down
```

### Step 3: Build and start the full production stack
```powershell
docker compose -f docker-compose.prod.yml up -d --build
```

### Step 4: Verify status and health check
```powershell
docker compose -f docker-compose.prod.yml ps
curl http://localhost:8000/api/v1/health
```
Once `"status": "ok"` and `"pgvector_enabled": true` appear, the stack is live:
- Frontend PWA: `http://localhost:3000`
- Backend API: `http://localhost:8000`

*(In production with `ENVIRONMENT=production` and `DEBUG=false`, Swagger UI `/docs` is automatically disabled for security.)*

### Step 5: Logs and stop commands
```powershell
# View live container logs
docker compose -f docker-compose.prod.yml logs -f

# Stop stack cleanly (persistent volumes remain intact)
docker compose -f docker-compose.prod.yml down
```

---

## 3. Option B: Free / Low-Cost Cloud Hosting

For managed cloud hosting:

1. **PostgreSQL + pgvector Database:** Create a PostgreSQL instance on **Neon** or **Supabase** (Free tier) and run in its SQL editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
2. **Backend (`backend/Dockerfile`):** Deploy the `backend/` directory as a Docker Web Service on **Render**, **Railway**, or **Fly.io**, set all backend environment variables, and attach a persistent disk at `/app/uploads`.
3. **Frontend (`frontend/`):** Deploy `frontend/` on **Vercel** with:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`
   - `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
   - **Cookie Tip:** Use subdomains under the same parent domain (e.g., `app.yourdomain.com` and `api.yourdomain.com`) so browser `SameSite=Lax` cookies work seamlessly across frontend and backend.

---

## 4. Automated Test & Verification Commands

Run these checks before every deployment:

```powershell
# 1. Backend Functional, RAG & Security Tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# 2. Frontend Lint & Standalone Production Build
cd ..\frontend
npm run lint
npm run build
```

# Nexora AI — Production Deployment & Security Guide

Is guide mein **Nexora AI** ko safely **Docker** par run karne aur **Cloud (Free/Low-Budget ya VPS)** par deploy karne ke exact steps diye gaye hain.

---

## 1. Pre-Deployment Security Checklist

Production server start karne se pehle ye 5 cheezein zaroor verify karein:

1. **Strong `JWT_SECRET_KEY` (Required):**
   `ENVIRONMENT=production` hone par backend automatically default/weak secrets ko block karta hai. Strong random key generate karne ke liye:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
2. **HTTPS & Cookies (`AUTH_COOKIE_SECURE`):**
   - Localhost (`http://localhost:3000`) par test karte waqt `AUTH_COOKIE_SECURE=false` rakhein.
   - Real HTTPS domain (`https://...`) par deploy karte waqt `AUTH_COOKIE_SECURE=true` set karein.
   - **Important:** Service Workers (PWA install) aur Secure cookies HTTPS par best kaam karte hain.
3. **Strict `CORS_ORIGINS`:**
   Wildcard (`*`) mat rakhein — sirf apna frontend origin set karein (e.g., `https://app.yourdomain.com`).
4. **API Keys Isolation:**
   `GEMINI_API_KEY` aur `JWT_SECRET_KEY` sirf backend environment variables mein rakhein; frontend mein sirf `NEXT_PUBLIC_API_URL` aur `NEXT_PUBLIC_SITE_URL` jaate hain.
5. **Uploads Persistence:**
   Production container restart par uploaded PDF/DOCX/Excel files delete na hon, isliye `nexora_uploads` volume (ya S3-compatible bucket) mount rakhein.

---

## 2. Option A: Full-Stack Docker Deployment (Single Machine / VPS / AWS EC2)

Ismein 3 containers ek saath chalte hain:
- `postgres` (`pgvector/pgvector:pg16`)
- `backend` (`FastAPI + Uvicorn` on port `8000`)
- `frontend` (`Next.js Standalone` on port `3000`)

### Step 1: Root `.env` file banayein
```powershell
Copy-Item .env.example .env
```
Ab `.env` edit karke strong `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, aur apna `GEMINI_API_KEY` set karein.

### Step 2: Agar local dev `nexora_postgres` container chal raha hai toh pehle band karein
```powershell
docker compose down
```

### Step 3: Full Production Stack build aur start karein
```powershell
docker compose -f docker-compose.prod.yml up -d --build
```

### Step 4: Status & Health Check verify karein
```powershell
docker compose -f docker-compose.prod.yml ps
curl http://localhost:8000/api/v1/health
```
Agar response `"status": "ok"` aur `"pgvector_enabled": true` aaye, toh full stack ready hai:
- Frontend PWA: `http://localhost:3000`
- Backend API: `http://localhost:8000`

*(Production mode mein `ENVIRONMENT=production` aur `DEBUG=false` hone par `/docs` Swagger UI automatically security ke liye disable rehta hai.)*

### Step 5: Stop / Logs Commands
```powershell
# Logs dekhne ke liye
docker compose -f docker-compose.prod.yml logs -f

# Stack stop karne ke liye (data volume safe rahega)
docker compose -f docker-compose.prod.yml down
```

---

## 3. Option B: Free / Low-Budget Cloud Hosting

Agar aap zero-DevOps cloud hosting chahte hain:

1. **PostgreSQL + pgvector Database:** **Neon** ya **Supabase** (Free tier) par PostgreSQL database banayein aur SQL editor mein run karein:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
2. **Backend (`backend/Dockerfile`):** **Render** / **Railway** / **Fly.io** par `backend/` folder ko Docker Web Service ke roop mein deploy karein, saare backend env vars set karein, aur persistent disk `/app/uploads` par attach karein.
3. **Frontend (`frontend/`):** **Vercel** (Next.js native) par `frontend/` deploy karein aur env var set karein:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`
   - `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
   - **Cookie Tip:** Cross-domain cookies block na hon isliye custom domain par same parent domain use karein (e.g., `app.yourdomain.com` + `api.yourdomain.com`).

---

## 4. Automated Test & Verification Commands

Deployment se pehle hamesha teeno checks run karein:

```powershell
# 1. Backend Functional, RAG & Security Tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# 2. Frontend Lint & Standalone Production Build
cd ..\frontend
npm run lint
npm run build
```

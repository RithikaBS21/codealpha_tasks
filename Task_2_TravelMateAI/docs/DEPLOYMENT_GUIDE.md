# TravelMate AI — Deployment Guide

## 1. Local Windows PowerShell Execution

### Backend (FastAPI + NLTK + SQLite)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env and set strong ADMIN_USERNAME, ADMIN_PASSWORD, and AUTH_SECRET_KEY
python scripts/setup_nltk.py
python -m uvicorn app.main:app --reload
```
- Backend API: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`

### Frontend (React + Vite + Tailwind CSS)
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```
- Frontend UI: `http://localhost:5173`

### Windows Troubleshooting Notes
- **PowerShell Execution Policy:** If `Activate.ps1` is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or invoke `.venv\Scripts\python.exe` directly.
- **Windows Smart App Control / Application Control:** On Windows 11 machines with Smart App Control enabled, newly downloaded unsigned `.node` binaries (`rollup`, `esbuild`) or `.pyd` extensions inside newly created folders can be blocked. `frontend/package.json` includes WASM overrides (`@rollup/wasm-node` and `esbuild-wasm`) and pure-JS Tailwind CSS v3 so Vite builds without native `.node` addons. On Python, `app/utils/nltk_compat.py` registers `backend/nltk_data` locally and safely falls back to Python's stdlib `re` if the optional `regex` C-extension cannot load.
- **Port Conflicts:** If port `8000` or `5173` is occupied, start Uvicorn on `--port 8001` (and update `VITE_API_BASE_URL` in `frontend/.env.local`) or Vite on `--port 5174`.

---

## 2. Backend Deployment on Render

1. Create a new **Web Service** on Render connected to the repository with **Root Directory** set to `Task_2_TravelMateAI/backend` (or `backend` in standalone repo).
2. **Build Command:**
   ```bash
   pip install -r requirements.txt && python scripts/setup_nltk.py
   ```
3. **Start Command:**
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```
4. **Health Check Path:** `/health`
5. **Environment Variables on Render:**
   - `APP_ENV=production`
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `ADMIN_USERNAME=<your-admin-username>`
   - `ADMIN_PASSWORD=<strong-unique-password>`
   - `AUTH_SECRET_KEY=<at-least-32-char-random-secret>`
   - `DATABASE_URL=sqlite:////var/data/travelmate.db` (if a persistent disk is mounted at `/var/data`)

### Important SQLite Persistence Limitation on Render
On ephemeral container filesystems (including standard free web services without a mounted persistent disk), any edits made to SQLite at runtime (new FAQs, feedback, analytics) are **lost whenever the container restarts or redeploys**, and the database resets to the `data/faqs.json` seed.
- **Production Persistence Options:** Either attach a Render Persistent Disk and point `DATABASE_URL` to that mount path, or switch `DATABASE_URL` to a managed PostgreSQL instance (`postgresql+psycopg://...`, installing `psycopg[binary]`) since SQLAlchemy models in `app/models/entities.py` already use standard SQLAlchemy ORM types.
- Hosting tiers and free-tier availability vary over time; verify current Render and Vercel plan terms before deploying.

---

## 3. Frontend Deployment on Vercel

1. Import the repository into Vercel and set **Root Directory** to `Task_2_TravelMateAI/frontend`.
2. **Framework Preset:** Vite (`Build Command`: `npm run build`, `Output Directory`: `dist`).
3. **SPA Routing:** Included in `frontend/vercel.json` (`/(.*) -> /index.html`).
4. **Environment Variable:**
   - `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com`
5. Update `CORS_ORIGINS` on Render to include your exact Vercel production URL (and preview URLs if needed), then redeploy.

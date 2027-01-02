# TRUSTFLOW X

**AI-Powered Project Reliability Intelligence Platform**  
*"Every Project Has a Breaking Point. We Find It Before You Do."*

## Architecture Overview
- **Frontend (`frontend/`)**: Next.js 16 (App Router, TypeScript, Tailwind CSS, Recharts, Framer Motion, Lucide).
- **Backend (`backend/`)**: Python FastAPI REST API with modular intelligence services (`ProjectEventService`, `ProjectDNAService`, `ProjectRiskEngine`, `RecoveryOrchestrator`, `ProjectBlackBoxService`, `ProjectRescueService`, `DualTrustService`, `FinancialIntelligenceService`, `DigitalTwinService`, `IntelligenceOrchestrator`).
- **Database & Auth (`supabase/migrations/`)**: PostgreSQL + Supabase Auth + Row-Level Security (migrations `001` through `011`).

## Local Development Setup

### 1. Environment Variables
- **Frontend** (`frontend/.env.local` from `frontend/.env.example`):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_API_URL` (default: `http://localhost:8000/api/v1`)
- **Backend** (`backend/.env` from `backend/.env.example`):
  - `ENVIRONMENT`
  - `DATABASE_URL`
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `CORS_ORIGINS`

### 2. Database Migrations (Supabase SQL Editor)
Run in order:
1. `001_profiles_and_roles.sql`
2. `002_projects_milestones_events.sql`
3. `003_event_intelligence.sql`
4. `004_project_dna.sql`
5. `005_predictive_failure_radar.sql`
6. `006_autonomous_recovery.sql`
7. `007_project_blackbox.sql`
8. `008_project_rescue_center.sql`
9. `009_dual_trust_analytics.sql`
10. `010_financial_protection.sql`
11. `011_notifications_and_orchestration.sql`

### 3. Run Locally
- **Frontend**:
  ```powershell
  cd frontend
  npm.cmd install
  npm.cmd run dev
  ```
  Open `http://localhost:3000`.
- **Backend**:
  ```powershell
  cd backend
  pip install -r requirements.txt
  uvicorn app.main:app --reload
  ```
  API Docs: `http://localhost:8000/docs` | Health: `http://localhost:8000/health`

### 4. Run Tests & Production Build
- **Backend Unit Tests**:
  ```powershell
  python -m unittest discover -s backend/tests -v
  ```
- **Frontend Production Build**:
  ```powershell
  cd frontend
  npm.cmd run build
  ```

## Production Deployment

There is **no root-level `vercel.json`** on purpose: the repository is deployed as **two separate Vercel projects** (Vercel's supported monorepo pattern via *Root Directory* settings). A multi-service `services` config is not used.

### Option A — Both services on Vercel (recommended)

1. **Frontend project**: import the repo, set **Root Directory = `frontend`**. Next.js 16 is auto-detected (no `vercel.json` needed). Environment variables:
   - `NEXT_PUBLIC_API_URL=/api/v1`
   - `BACKEND_ORIGIN=https://<your-api-project>.vercel.app` (server-side; enables the same-origin `/api/v1` proxy in `next.config.ts` — no CORS needed)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. **API project**: import the repo again (or add a second project), set **Root Directory = `backend`**. FastAPI is auto-detected (`requirements.txt` + `app/main.py`). Environment variables:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DATABASE_URL`
   - `CORS_ORIGINS` (only needed if you skip the `BACKEND_ORIGIN` proxy and call the API cross-origin; JSON list, e.g. `["https://<your-frontend-project>.vercel.app"]`)
3. Run the Supabase migrations from `supabase/migrations/` in order (SQL Editor).

Health checks: API project `https://<api-project>.vercel.app/health`.

### Option B — Backend on Render

Deploy `render.yaml` (backend) and keep only the frontend project on Vercel with `BACKEND_ORIGIN=https://<render-service>.onrender.com`. Health check `/health`.

### Local development

Copy `frontend/.env.example` to `frontend/.env.local` and `backend/.env.example` to `backend/.env`. With `NEXT_PUBLIC_API_URL=/api/v1` and `BACKEND_ORIGIN=http://127.0.0.1:8000`, the Next.js dev server proxies `/api/v1/*` to uvicorn on the same origin.

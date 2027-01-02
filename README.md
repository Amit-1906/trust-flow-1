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

The root-level `vercel.json` uses Vercel's official **Services** (multi-service) configuration: one Vercel project, two services.

| Service | Root | Framework | Public route |
|---|---|---|---|
| `trustflow-x-api` | `backend` | `fastapi` (entrypoint `app.main:app`) | `/api/*` |
| `frontend` | `frontend` | `nextjs` | everything else |

- Rewrites preserve the path, so every endpoint stays at its exact public path (`/api/v1/...`).
- The backend stays private except `/api/*` (`/health`, `/docs` are not publicly routed).
- Browser API calls use `NEXT_PUBLIC_API_URL=/api/v1` — same-origin `/api/*` requests are routed to the backend, so no CORS setup is needed.
- No service bindings are configured (no server-side cross-service calls today). If server-side code later needs the backend directly, declare a binding on `frontend` (`type: service`, `format: url`) instead of hardcoding URLs.

### Environment variables (Vercel dashboard)

- **frontend**: `NEXT_PUBLIC_API_URL=/api/v1`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **trustflow-x-api**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DATABASE_URL`, `ENVIRONMENT=production` (`CORS_ORIGINS` only needed for direct cross-origin calls)

### Database migrations

Run the SQL files from `supabase/migrations/` in order (Supabase SQL Editor) to enable auth and dashboard data.

### Alternative — Backend on Render

Deploy `render.yaml` (backend) and host only the frontend on Vercel, setting `NEXT_PUBLIC_API_URL=https://<render-service>.onrender.com/api/v1` and a matching `CORS_ORIGINS` on Render.

### Local development

Copy `frontend/.env.example` to `frontend/.env.local` and `backend/.env.example` to `backend/.env`. Locally the browser talks to uvicorn directly via the default `NEXT_PUBLIC_API_URL` fallback (`http://localhost:8000/api/v1`).

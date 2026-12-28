-- ============================================================================
-- TRUSTFLOW X — PART 9: PROJECT RESCUE CENTER & HANDOVER PACKAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.project_rescue_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  initiated_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rescue_reason TEXT NOT NULL,
  case_status TEXT NOT NULL DEFAULT 'Initiated' CHECK (
    case_status IN ('Initiated', 'Reconstructed', 'Handover Generated', 'Approved', 'Shared', 'Resolved')
  ),
  reconstructed_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  readiness_score DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rescue_cases_project_id ON public.project_rescue_cases(project_id);

CREATE TABLE IF NOT EXISTS public.project_rescue_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rescue_case_id UUID NOT NULL REFERENCES public.project_rescue_cases(id) ON DELETE CASCADE,
  evidence_file_id UUID REFERENCES public.project_evidence_files(id) ON DELETE SET NULL,
  asset_type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'Unverified',
  included_in_handover BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_handover_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rescue_case_id UUID NOT NULL REFERENCES public.project_rescue_cases(id) ON DELETE CASCADE,
  package_version INTEGER NOT NULL DEFAULT 1,
  package_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  completeness_status TEXT NOT NULL DEFAULT 'Partial',
  generated_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_handover_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id UUID NOT NULL REFERENCES public.project_handover_packages(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('Approved', 'Rejected')),
  comments TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_rescue_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id UUID NOT NULL REFERENCES public.project_handover_packages(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  access_scope TEXT[] NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_rescue_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rescue_case_id UUID NOT NULL REFERENCES public.project_rescue_cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  task_status TEXT NOT NULL DEFAULT 'Pending',
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_rescue_cases_updated_at ON public.project_rescue_cases;
CREATE TRIGGER trg_rescue_cases_updated_at
  BEFORE UPDATE ON public.project_rescue_cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.project_rescue_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_rescue_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_handover_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_handover_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_rescue_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_rescue_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view rescue cases"
  ON public.project_rescue_cases FOR SELECT
  USING (public.is_project_member(project_id));

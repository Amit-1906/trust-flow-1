-- ============================================================================
-- TRUSTFLOW X — PART 7: AUTONOMOUS RECOVERY AGENT SYSTEM
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.recovery_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  trigger_id UUID REFERENCES public.project_risk_warnings(id) ON DELETE SET NULL,
  risk_category TEXT NOT NULL,
  case_status TEXT NOT NULL DEFAULT 'Open' CHECK (
    case_status IN ('Open', 'Investigating', 'Plan Proposed', 'Approved', 'Executing', 'Resolved', 'Closed')
  ),
  investigation_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_cases_project_id ON public.recovery_cases(project_id);

CREATE TABLE IF NOT EXISTS public.recovery_agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_case_id UUID NOT NULL REFERENCES public.recovery_cases(id) ON DELETE CASCADE,
  agent_name TEXT NOT NULL,
  execution_status TEXT NOT NULL DEFAULT 'completed' CHECK (
    execution_status IN ('pending', 'running', 'completed', 'failed')
  ),
  input_reference JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_recovery_agent_runs_case_id ON public.recovery_agent_runs(recovery_case_id);

CREATE TABLE IF NOT EXISTS public.recovery_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_case_id UUID NOT NULL REFERENCES public.recovery_cases(id) ON DELETE CASCADE,
  proposed_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  plan_status TEXT NOT NULL DEFAULT 'Pending Approval' CHECK (
    plan_status IN ('Pending Approval', 'Approved', 'Rejected', 'Changes Requested', 'Executed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_plans_case_id ON public.recovery_plans(recovery_case_id);

CREATE TABLE IF NOT EXISTS public.recovery_action_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_plan_id UUID NOT NULL REFERENCES public.recovery_plans(id) ON DELETE CASCADE,
  action_id TEXT NOT NULL,
  approver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('Approved', 'Rejected', 'Changes Requested')),
  reason TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (recovery_plan_id, action_id, approver_id)
);

CREATE TABLE IF NOT EXISTS public.recovery_action_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_plan_id UUID NOT NULL REFERENCES public.recovery_plans(id) ON DELETE CASCADE,
  action_id TEXT NOT NULL,
  execution_status TEXT NOT NULL DEFAULT 'completed' CHECK (
    execution_status IN ('pending', 'completed', 'failed')
  ),
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (recovery_plan_id, action_id)
);

CREATE TABLE IF NOT EXISTS public.recovery_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_case_id UUID NOT NULL REFERENCES public.recovery_cases(id) ON DELETE CASCADE,
  outcome_status TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_recovery_cases_updated_at ON public.recovery_cases;
CREATE TRIGGER trg_recovery_cases_updated_at
  BEFORE UPDATE ON public.recovery_cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_recovery_plans_updated_at ON public.recovery_plans;
CREATE TRIGGER trg_recovery_plans_updated_at
  BEFORE UPDATE ON public.recovery_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.recovery_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_action_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_action_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view recovery cases"
  ON public.recovery_cases FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view recovery plans"
  ON public.recovery_plans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.recovery_cases rc
      WHERE rc.id = recovery_case_id AND public.is_project_member(rc.project_id)
    )
  );

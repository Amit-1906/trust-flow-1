-- ============================================================================
-- TRUSTFLOW X — PART 6: PREDICTIVE FAILURE RADAR & ML MODEL REGISTRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.project_risk_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  risk_category TEXT NOT NULL CHECK (
    risk_category IN (
      'freelancer_abandonment',
      'deadline_failure',
      'client_payment_delay',
      'project_dispute'
    )
  ),
  risk_score DOUBLE PRECISION NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MODERATE', 'HIGH', 'CRITICAL')),
  prediction_status TEXT NOT NULL DEFAULT 'PROVISIONAL' CHECK (
    prediction_status IN ('PROVISIONAL', 'VALIDATED')
  ),
  model_version TEXT NOT NULL DEFAULT 'provisional-v1.0',
  feature_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation JSONB NOT NULL DEFAULT '{}'::jsonb,
  predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risk_predictions_project_id
  ON public.project_risk_predictions(project_id);
CREATE INDEX IF NOT EXISTS idx_risk_predictions_predicted_at
  ON public.project_risk_predictions(predicted_at DESC);

CREATE TABLE IF NOT EXISTS public.project_risk_warnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  prediction_id UUID REFERENCES public.project_risk_predictions(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MODERATE', 'HIGH', 'CRITICAL')),
  evidence TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Acknowledged', 'Resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risk_warnings_project_id
  ON public.project_risk_warnings(project_id);

CREATE TABLE IF NOT EXISTS public.ml_model_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name TEXT NOT NULL,
  model_version TEXT NOT NULL,
  model_type TEXT NOT NULL,
  training_dataset_reference TEXT,
  performance_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  training_status TEXT NOT NULL DEFAULT 'Not Trained',
  trained_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ml_model_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID NOT NULL REFERENCES public.ml_model_registry(id) ON DELETE CASCADE,
  evaluation_type TEXT NOT NULL,
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.project_risk_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_risk_warnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view project risk predictions"
  ON public.project_risk_predictions FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view project risk warnings"
  ON public.project_risk_warnings FOR SELECT
  USING (public.is_project_member(project_id));

-- ============================================================================
-- TRUSTFLOW X — PART 5: PROJECT DNA BEHAVIORAL FINGERPRINT ENGINE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.project_dna_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
  baseline_version TEXT NOT NULL DEFAULT 'dna-v1.0',
  dna_status TEXT NOT NULL DEFAULT 'Building Project DNA' CHECK (
    dna_status IN ('Building Project DNA', 'Active Baseline', 'Recalculating')
  ),
  events_analyzed INTEGER NOT NULL DEFAULT 0,
  coverage_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  baseline_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_calculated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dna_profiles_project_id
  ON public.project_dna_profiles(project_id);

CREATE TABLE IF NOT EXISTS public.project_dna_anomalies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.project_dna_profiles(id) ON DELETE CASCADE,
  dimension TEXT NOT NULL CHECK (
    dimension IN ('Communication', 'Delivery', 'Collaboration', 'Scope Stability', 'Financial Behavior')
  ),
  affected_role TEXT NOT NULL CHECK (affected_role IN ('CLIENT', 'FREELANCER', 'SHARED')),
  expected_value DOUBLE PRECISION,
  observed_value DOUBLE PRECISION,
  deviation DOUBLE PRECISION,
  anomaly_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  severity TEXT NOT NULL CHECK (
    severity IN ('INFORMATIONAL', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
  ),
  explanation TEXT NOT NULL,
  evidence_event_ids TEXT[] NOT NULL DEFAULT '{}',
  detection_method TEXT NOT NULL DEFAULT 'rolling_mad',
  model_version TEXT NOT NULL DEFAULT 'dna-v1.0',
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Acknowledged', 'Resolved'))
);

CREATE INDEX IF NOT EXISTS idx_dna_anomalies_project_id
  ON public.project_dna_anomalies(project_id);
CREATE INDEX IF NOT EXISTS idx_dna_anomalies_severity
  ON public.project_dna_anomalies(severity);

DROP TRIGGER IF EXISTS trg_dna_profiles_updated_at ON public.project_dna_profiles;
CREATE TRIGGER trg_dna_profiles_updated_at
  BEFORE UPDATE ON public.project_dna_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.project_dna_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_dna_anomalies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view project DNA profiles"
  ON public.project_dna_profiles FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view project DNA anomalies"
  ON public.project_dna_anomalies FOR SELECT
  USING (public.is_project_member(project_id));

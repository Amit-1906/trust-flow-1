-- ============================================================================
-- TRUSTFLOW X — PART 10: DUAL TRUST ANALYTICS & FAIRNESS CORRECTION CENTER
-- ============================================================================

-- 1. Trust Profiles
CREATE TABLE IF NOT EXISTS public.trust_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  profile_status TEXT NOT NULL DEFAULT 'BUILDING TRUST PROFILE' CHECK (
    profile_status IN (
      'BUILDING TRUST PROFILE',
      'LIMITED EVIDENCE',
      'SUFFICIENT EVIDENCE',
      'UNDER REVIEW'
    )
  ),
  dimension_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence_coverage DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (evidence_coverage >= 0 AND evidence_coverage <= 1),
  calculation_version TEXT NOT NULL DEFAULT 'trust-v1.0',
  last_calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_trust_profiles_user_id ON public.trust_profiles(user_id);

-- 2. Trust Dimension Evidence
CREATE TABLE IF NOT EXISTS public.trust_dimension_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.trust_profiles(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  dimension TEXT NOT NULL,
  event_reference UUID REFERENCES public.project_events(id) ON DELETE SET NULL,
  measured_value DOUBLE PRECISION,
  evidence_type TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trust_evidence_profile_id ON public.trust_dimension_evidence(profile_id);
CREATE INDEX IF NOT EXISTS idx_trust_evidence_project_id ON public.trust_dimension_evidence(project_id);

-- 3. Project Collaboration Health
CREATE TABLE IF NOT EXISTS public.project_collaboration_health (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
  health_status TEXT NOT NULL DEFAULT 'BUILDING' CHECK (
    health_status IN ('HEALTHY', 'ATTENTION_NEEDED', 'AT_RISK', 'BUILDING')
  ),
  dimension_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence_coverage DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collab_health_project_id ON public.project_collaboration_health(project_id);

-- 4. Fairness & Correction Requests
CREATE TABLE IF NOT EXISTS public.trust_correction_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  target_event_id UUID REFERENCES public.project_events(id) ON DELETE SET NULL,
  correction_type TEXT NOT NULL CHECK (
    correction_type IN (
      'INACCURATE_EVENT',
      'RECORD_CORRECTION',
      'DISPUTED_INTERPRETATION',
      'INDICATOR_REVIEW'
    )
  ),
  description TEXT NOT NULL,
  supporting_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_notes TEXT,
  review_status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
    review_status IN (
      'SUBMITTED',
      'UNDER REVIEW',
      'MORE INFORMATION REQUIRED',
      'ACCEPTED',
      'REJECTED',
      'RESOLVED'
    )
  ),
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_trust_corrections_project_id ON public.trust_correction_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_trust_corrections_requester_id ON public.trust_correction_requests(requester_id);

-- 5. Trust Score History
CREATE TABLE IF NOT EXISTS public.trust_score_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.trust_profiles(id) ON DELETE CASCADE,
  score_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence_coverage DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trust_history_profile_id ON public.trust_score_history(profile_id);

-- Updated_at trigger for trust_profiles
DROP TRIGGER IF EXISTS trg_trust_profiles_updated_at ON public.trust_profiles;
CREATE TRIGGER trg_trust_profiles_updated_at
  BEFORE UPDATE ON public.trust_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row-Level Security
ALTER TABLE public.trust_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_dimension_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_collaboration_health ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_correction_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_score_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own trust profile"
  ON public.trust_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = trust_profiles.user_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Members can view project trust evidence"
  ON public.trust_dimension_evidence FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view collaboration health"
  ON public.project_collaboration_health FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view correction requests"
  ON public.trust_correction_requests FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can submit correction requests"
  ON public.trust_correction_requests FOR INSERT
  WITH CHECK (
    public.is_project_member(project_id)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = requester_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view own trust history"
  ON public.trust_score_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trust_profiles tp
      JOIN public.profiles p ON p.id = tp.user_id
      WHERE tp.id = trust_score_history.profile_id AND p.auth_user_id = auth.uid()
    )
  );

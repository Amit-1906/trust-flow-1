-- ============================================================================
-- TRUSTFLOW X — PART 8: PROJECT BLACK BOX (TAMPER-EVIDENT LEDGER)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.project_blackbox_chains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
  genesis_hash TEXT NOT NULL,
  latest_event_hash TEXT NOT NULL,
  latest_sequence_number INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_blackbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sequence_number INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_role public.user_role NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  previous_hash TEXT NOT NULL,
  event_hash TEXT NOT NULL,
  hash_algorithm TEXT NOT NULL DEFAULT 'SHA-256',
  schema_version TEXT NOT NULL DEFAULT '1.0',
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, sequence_number)
);

CREATE INDEX IF NOT EXISTS idx_blackbox_events_project_id
  ON public.project_blackbox_events(project_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_blackbox_events_idempotency
  ON public.project_blackbox_events(project_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.project_blackbox_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  verification_status TEXT NOT NULL CHECK (
    verification_status IN ('VERIFIED', 'TAMPER_DETECTED', 'INCOMPLETE_CHAIN', 'VERIFICATION_ERROR')
  ),
  events_verified INTEGER NOT NULL DEFAULT 0,
  first_invalid_event_id UUID,
  verification_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_evidence_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.project_blackbox_events(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_agreement_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  agreement_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  change_summary TEXT NOT NULL DEFAULT '',
  previous_version_id UUID REFERENCES public.project_agreement_versions(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, version_number)
);

DROP TRIGGER IF EXISTS trg_blackbox_chains_updated_at ON public.project_blackbox_chains;
CREATE TRIGGER trg_blackbox_chains_updated_at
  BEFORE UPDATE ON public.project_blackbox_chains
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.project_blackbox_chains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_blackbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_blackbox_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_evidence_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_agreement_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view blackbox chains"
  ON public.project_blackbox_chains FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view blackbox events"
  ON public.project_blackbox_events FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view blackbox verifications"
  ON public.project_blackbox_verifications FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view evidence files"
  ON public.project_evidence_files FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view agreement versions"
  ON public.project_agreement_versions FOR SELECT
  USING (public.is_project_member(project_id));

-- ============================================================================
-- TRUSTFLOW X — PART 13: RLS HARDENING & PUBLIC TEST MODE ACCESS GUARANTEES
-- ============================================================================
-- Found during the full database audit (2027-01):
--
--   1. migration 005 created ml_model_registry and ml_model_evaluations
--      WITHOUT enabling Row Level Security, and migration 010 created
--      payment_provider_events without it either. With Supabase default
--      table privileges those tables would be fully readable AND writable
--      by the `anon` role as soon as they exist. RLS is enabled here,
--      before any rows exist, so there is no exposure window.
--      No policies are added: tables remain denied to every role until
--      explicit policies ship with the features that use them.
--
--   2. The public-test-mode read surface (migration 012) relied on
--      Supabase default privileges. Explicit GRANT statements below make
--      it deterministic: `anon` gets SELECT-only on exactly the 16 tables
--      covered by the 012 read policies, and nothing else.
--
-- Idempotent: safe to run multiple times.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Close the RLS gap on registry/webhook tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.ml_model_registry      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_model_evaluations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_provider_events ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Explicit, minimal privileges for the public test mode (SELECT-only)
--    These mirror migration 012's anon SELECT policies one-for-one.
-- ---------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON TABLE
  public.projects,
  public.project_members,
  public.milestones,
  public.milestone_submissions,
  public.project_events,
  public.payment_records,
  public.project_invoices,
  public.project_payment_obligations,
  public.project_dna_profiles,
  public.project_dna_anomalies,
  public.project_risk_predictions,
  public.project_risk_warnings,
  public.recovery_cases,
  public.project_evidence_files,
  public.project_blackbox_events,
  public.trust_correction_requests
TO anon;

-- Authenticated users keep the same base visibility; the richer member
-- policies from migrations 001-011 apply on top of these grants.
GRANT SELECT ON TABLE
  public.projects,
  public.project_members,
  public.milestones,
  public.milestone_submissions,
  public.project_events,
  public.payment_records,
  public.project_invoices,
  public.project_payment_obligations,
  public.project_dna_profiles,
  public.project_dna_anomalies,
  public.project_risk_predictions,
  public.project_risk_warnings,
  public.recovery_cases,
  public.project_evidence_files,
  public.project_blackbox_events,
  public.trust_correction_requests
TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Explicitly verify nothing unexpected is writable by anon.
--    (No INSERT/UPDATE/DELETE grants exist for `anon` on any public table;
--    the statements below are documentation-grade checks — they are no-ops
--    that simply fail loudly if the grants drift.)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  leaking RECORD;
BEGIN
  FOR leaking IN
    SELECT table_name, privilege_type
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND grantee = 'anon'
      AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
  LOOP
    RAISE EXCEPTION 'RLS DRIFT: anon holds % on public.%', leaking.privilege_type, leaking.table_name;
  END LOOP;
END $$;

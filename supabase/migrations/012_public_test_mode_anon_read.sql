-- 012_public_test_mode_anon_read.sql
-- TEMPORARY public testing mode: explicit anonymous READ access.
--
-- Purpose: allow unauthenticated visitors (PostgREST role `anon`) to READ the
-- tables that power the public dashboard modules, so TrustFlow X can be
-- evaluated without mandatory login.
--
-- Scope decisions (intentional):
--   * READ-ONLY: no INSERT/UPDATE/DELETE policies are granted to `anon`.
--     All write operations keep requiring an authenticated, authorized user.
--   * PII and per-user tables are NOT exposed:
--       profiles, client_profiles, freelancer_profiles (names + emails),
--       project_invitations (email addresses),
--       notifications (per-user messages).
--   * RLS stays ENABLED on every table. Nothing is disabled globally.
--     Authenticated users keep exactly the policies from migrations 001-011.
--
-- To REVOKE public test access later, run:
--   DROP POLICY IF EXISTS "Public test mode: anonymous read" ON <table>;
-- for each table below (a ready-made revoke script is included at the bottom).

-- ============================================================
-- Anonymous read policies (SELECT only, role `anon`)
-- ============================================================

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.projects;
CREATE POLICY "Public test mode: anonymous read"
  ON public.projects FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_members;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_members FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestones;
CREATE POLICY "Public test mode: anonymous read"
  ON public.milestones FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestone_submissions;
CREATE POLICY "Public test mode: anonymous read"
  ON public.milestone_submissions FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_events;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_events FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.payment_records;
CREATE POLICY "Public test mode: anonymous read"
  ON public.payment_records FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_invoices;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_invoices FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_payment_obligations;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_payment_obligations FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_profiles;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_dna_profiles FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_anomalies;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_dna_anomalies FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_predictions;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_risk_predictions FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_warnings;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_risk_warnings FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.recovery_cases;
CREATE POLICY "Public test mode: anonymous read"
  ON public.recovery_cases FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_evidence_files;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_evidence_files FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_blackbox_events;
CREATE POLICY "Public test mode: anonymous read"
  ON public.project_blackbox_events FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.trust_correction_requests;
CREATE POLICY "Public test mode: anonymous read"
  ON public.trust_correction_requests FOR SELECT TO anon USING (true);

-- ============================================================
-- Revoke script (run when public testing ends)
-- ============================================================
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.projects;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_members;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestones;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestone_submissions;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_events;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.payment_records;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_invoices;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_payment_obligations;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_profiles;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_anomalies;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_predictions;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_warnings;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.recovery_cases;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_evidence_files;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_blackbox_events;
-- DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.trust_correction_requests;

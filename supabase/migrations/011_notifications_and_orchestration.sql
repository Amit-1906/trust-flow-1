-- ============================================================================
-- TRUSTFLOW X — PART 12: UNIFIED NOTIFICATIONS & ORCHESTRATION LOGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (
    category IN (
      'project_updates',
      'milestone_submissions',
      'approval_requests',
      'deadline_warnings',
      'dna_anomalies',
      'risk_predictions',
      'recovery_recommendations',
      'financial_reminders',
      'trust_corrections',
      'rescue_updates'
    )
  ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'ATTENTION', 'CRITICAL')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  dedup_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, dedup_key)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS public.orchestration_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  trigger_event_type TEXT NOT NULL,
  stages_executed TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'partial', 'failed')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orchestration_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = notifications.user_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = notifications.user_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Members can view orchestration logs"
  ON public.orchestration_logs FOR SELECT
  USING (public.is_project_member(project_id));

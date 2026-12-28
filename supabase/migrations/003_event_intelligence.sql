-- ============================================================================
-- TRUSTFLOW X — PART 4: PROJECT EVENT INTELLIGENCE & BEHAVIORAL DATA ENGINE
-- ============================================================================

-- 1. Extend project_events with standard event schema fields
ALTER TABLE public.project_events
  ADD COLUMN IF NOT EXISTS entity_type TEXT NOT NULL DEFAULT 'project',
  ADD COLUMN IF NOT EXISTS entity_id TEXT,
  ADD COLUMN IF NOT EXISTS event_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'web_application',
  ADD COLUMN IF NOT EXISTS correlation_id TEXT;

CREATE INDEX IF NOT EXISTS idx_project_events_actor_id ON public.project_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_project_events_event_timestamp ON public.project_events(event_timestamp DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_project_events_correlation_id
  ON public.project_events(project_id, correlation_id)
  WHERE correlation_id IS NOT NULL;

-- 2. Project Behavior Features Table
CREATE TABLE IF NOT EXISTS public.project_behavior_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  feature_name TEXT NOT NULL,
  feature_value DOUBLE PRECISION,
  feature_window TEXT NOT NULL DEFAULT 'all_time',
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, feature_name, feature_window)
);

CREATE INDEX IF NOT EXISTS idx_behavior_features_project_id
  ON public.project_behavior_features(project_id);

-- 3. Project Activity Summaries Table
CREATE TABLE IF NOT EXISTS public.project_activity_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  total_events INTEGER NOT NULL DEFAULT 0,
  client_events INTEGER NOT NULL DEFAULT 0,
  freelancer_events INTEGER NOT NULL DEFAULT 0,
  latest_event_at TIMESTAMPTZ,
  summary_period TEXT NOT NULL DEFAULT 'all_time',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, summary_period)
);

CREATE INDEX IF NOT EXISTS idx_activity_summaries_project_id
  ON public.project_activity_summaries(project_id);

-- 4. Event Processing Jobs Table
CREATE TABLE IF NOT EXISTS public.event_processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_event_jobs_project_id
  ON public.event_processing_jobs(project_id);

-- 5. Row-Level Security (Immutable historical events)
ALTER TABLE public.project_behavior_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activity_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_processing_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view behavior features"
  ON public.project_behavior_features FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view activity summaries"
  ON public.project_activity_summaries FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view event processing jobs"
  ON public.event_processing_jobs FOR SELECT
  USING (public.is_project_member(project_id));

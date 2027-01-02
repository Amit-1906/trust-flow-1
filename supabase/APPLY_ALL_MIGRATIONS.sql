-- ============================================================================
-- TRUSTFLOW X — CONSOLIDATED DATABASE MIGRATIONS (001 → 013)
-- ============================================================================
-- HOW TO APPLY (Supabase Dashboard → SQL Editor → New query):
--   1. Paste this ENTIRE file into the SQL Editor and click RUN.
--   2. Re-running it is safe: every statement is idempotent
--      (IF NOT EXISTS tables, OR REPLACE functions, DROP+CREATE triggers,
--      and policy creation wrapped in duplicate-tolerant DO blocks).
--   3. It is strictly additive: no table is dropped and no row is
--      deleted or overwritten at any point.
--
-- After running, verify with the queries at the bottom of this file
-- (search for 'VERIFICATION QUERIES').
-- ============================================================================

-- ============================================================================
-- >>> BEGIN 001_profiles_and_roles.sql
-- ============================================================================

-- ============================================================================
-- TRUSTFLOW X — PART 2: PROFILES, ROLE-BASED TABLES & ROW-LEVEL SECURITY
-- ============================================================================

-- 1. Role Enum
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('CLIENT', 'FREELANCER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Core Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  role public.user_role NOT NULL,
  avatar_url TEXT,
  country TEXT,
  timezone TEXT,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id ON public.profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 3. Client Profiles Table
CREATE TABLE IF NOT EXISTS public.client_profiles (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT,
  industry TEXT,
  professional_role TEXT,
  budget_range TEXT,
  preferred_categories TEXT[] NOT NULL DEFAULT '{}',
  communication_preference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Freelancer Profiles Table
CREATE TABLE IF NOT EXISTS public.freelancer_profiles (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  professional_title TEXT,
  skills TEXT[] NOT NULL DEFAULT '{}',
  experience_level TEXT,
  portfolio_url TEXT,
  availability TEXT,
  preferred_categories TEXT[] NOT NULL DEFAULT '{}',
  budget_range TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Updated_at Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_client_profiles_updated_at ON public.client_profiles;
CREATE TRIGGER trg_client_profiles_updated_at
  BEFORE UPDATE ON public.client_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_freelancer_profiles_updated_at ON public.freelancer_profiles;
CREATE TRIGGER trg_freelancer_profiles_updated_at
  BEFORE UPDATE ON public.freelancer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Prevent Role Escalation / Unrestricted Role Mutation
CREATE OR REPLACE FUNCTION public.prevent_role_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Account role cannot be modified directly.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_role_change ON public.profiles;
CREATE TRIGGER trg_prevent_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_change();

-- 7. Auto-create Profile on Auth Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  assigned_role public.user_role;
  new_profile_id UUID;
BEGIN
  IF UPPER(COALESCE(NEW.raw_user_meta_data->>'role', '')) = 'FREELANCER' THEN
    assigned_role := 'FREELANCER';
  ELSE
    assigned_role := 'CLIENT';
  END IF;

  INSERT INTO public.profiles (auth_user_id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    assigned_role
  )
  RETURNING id INTO new_profile_id;

  IF assigned_role = 'CLIENT' THEN
    INSERT INTO public.client_profiles (profile_id) VALUES (new_profile_id);
  ELSE
    INSERT INTO public.freelancer_profiles (profile_id) VALUES (new_profile_id);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 8. Row-Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.freelancer_profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DO $$ BEGIN
  CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = auth_user_id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Client profiles policies
DO $$ BEGIN
  CREATE POLICY "Clients can view own client_profile"
  ON public.client_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_profiles.profile_id
        AND p.auth_user_id = auth.uid()
        AND p.role = 'CLIENT'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Clients can update own client_profile"
  ON public.client_profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_profiles.profile_id
        AND p.auth_user_id = auth.uid()
        AND p.role = 'CLIENT'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Freelancer profiles policies
DO $$ BEGIN
  CREATE POLICY "Freelancers can view own freelancer_profile"
  ON public.freelancer_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = freelancer_profiles.profile_id
        AND p.auth_user_id = auth.uid()
        AND p.role = 'FREELANCER'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Freelancers can update own freelancer_profile"
  ON public.freelancer_profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = freelancer_profiles.profile_id
        AND p.auth_user_id = auth.uid()
        AND p.role = 'FREELANCER'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 002_projects_milestones_events.sql
-- ============================================================================

-- ============================================================================
-- TRUSTFLOW X — PART 3: PROJECTS, INVITATIONS, MILESTONES, EVENTS & PAYMENTS
-- ============================================================================

-- 1. Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'Fixed Scope',
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'Private',
  scope JSONB NOT NULL DEFAULT '{}'::jsonb,
  budget NUMERIC(12, 2) NOT NULL CHECK (budget >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_structure TEXT NOT NULL DEFAULT 'Milestone-based',
  start_date DATE NOT NULL,
  expected_end_date DATE NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Active', 'Completed', 'Paused', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_project_dates CHECK (expected_end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_projects_client_id ON public.projects(client_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);

-- 2. Project Members Table
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  membership_status TEXT NOT NULL DEFAULT 'Active' CHECK (membership_status IN ('Active', 'Removed', 'Left')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON public.project_members(user_id);

-- 3. Project Invitations Table
CREATE TABLE IF NOT EXISTS public.project_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitation_message TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected', 'Cancelled', 'Expired')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_invitations_project_id ON public.project_invitations(project_id);
CREATE INDEX IF NOT EXISTS idx_project_invitations_recipient_id ON public.project_invitations(recipient_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_invitation
  ON public.project_invitations(project_id, recipient_id)
  WHERE status = 'Pending';

-- 4. Milestones Table
CREATE TABLE IF NOT EXISTS public.milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  deliverables TEXT NOT NULL DEFAULT '',
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  deadline DATE NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
  status TEXT NOT NULL DEFAULT 'Not Started' CHECK (
    status IN ('Not Started', 'In Progress', 'Submitted', 'Under Review', 'Revision Requested', 'Approved', 'Overdue')
  ),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_milestones_project_id ON public.milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_milestones_status ON public.milestones(status);

-- 5. Milestone Submissions Table
CREATE TABLE IF NOT EXISTS public.milestone_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  milestone_id UUID NOT NULL REFERENCES public.milestones(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  evidence_urls TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Revision Requested', 'Approved')),
  feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_milestone_submissions_milestone_id ON public.milestone_submissions(milestone_id);

-- 6. Project Events Table (Project DNA Foundation)
CREATE TABLE IF NOT EXISTS public.project_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_role public.user_role NOT NULL,
  event_type TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_events_project_id ON public.project_events(project_id);
CREATE INDEX IF NOT EXISTS idx_project_events_event_type ON public.project_events(event_type);
CREATE INDEX IF NOT EXISTS idx_project_events_created_at ON public.project_events(created_at DESC);

-- 7. Payment Records Table (Prototype Ledger)
CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_status TEXT NOT NULL DEFAULT 'Unpaid' CHECK (
    payment_status IN ('Unpaid', 'Payment Pending', 'Payment Recorded', 'Refunded', 'Disputed')
  ),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_records_project_id ON public.payment_records(project_id);

-- 8. Updated_at Triggers
DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_milestones_updated_at ON public.milestones;
CREATE TRIGGER trg_milestones_updated_at
  BEFORE UPDATE ON public.milestones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Row-Level Security (RLS)
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;

-- Helper: check if current auth user is a member of project
CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.project_members pm
    JOIN public.profiles p ON p.id = pm.user_id
    WHERE pm.project_id = p_project_id
      AND p.auth_user_id = auth.uid()
      AND pm.membership_status = 'Active'
  ) OR EXISTS (
    SELECT 1
    FROM public.projects pr
    JOIN public.profiles p ON p.id = pr.client_id
    WHERE pr.id = p_project_id
      AND p.auth_user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Projects RLS
DO $$ BEGIN
  CREATE POLICY "Members can view authorized projects"
  ON public.projects FOR SELECT
  USING (public.is_project_member(id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Clients can create projects"
  ON public.projects FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_id AND p.auth_user_id = auth.uid() AND p.role = 'CLIENT'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Client owners can update projects"
  ON public.projects FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_id AND p.auth_user_id = auth.uid() AND p.role = 'CLIENT'
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Project Members RLS
DO $$ BEGIN
  CREATE POLICY "Members can view project members"
  ON public.project_members FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Project Invitations RLS
DO $$ BEGIN
  CREATE POLICY "Sender or recipient can view invitations"
  ON public.project_invitations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid()
        AND (p.id = sender_id OR p.id = recipient_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Milestones RLS
DO $$ BEGIN
  CREATE POLICY "Members can view milestones"
  ON public.milestones FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can update milestones"
  ON public.milestones FOR UPDATE
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Clients can create milestones"
  ON public.milestones FOR INSERT
  WITH CHECK (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Submissions RLS
DO $$ BEGIN
  CREATE POLICY "Members can view submissions"
  ON public.milestone_submissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.milestones m
      WHERE m.id = milestone_id AND public.is_project_member(m.project_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can create submissions"
  ON public.milestone_submissions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.milestones m
      WHERE m.id = milestone_id AND public.is_project_member(m.project_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Events RLS
DO $$ BEGIN
  CREATE POLICY "Members can view project events"
  ON public.project_events FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can insert project events"
  ON public.project_events FOR INSERT
  WITH CHECK (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Payment Records RLS
DO $$ BEGIN
  CREATE POLICY "Members can view payment records"
  ON public.payment_records FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 003_event_intelligence.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view behavior features"
  ON public.project_behavior_features FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view activity summaries"
  ON public.project_activity_summaries FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view event processing jobs"
  ON public.event_processing_jobs FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 004_project_dna.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view project DNA profiles"
  ON public.project_dna_profiles FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view project DNA anomalies"
  ON public.project_dna_anomalies FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 005_predictive_failure_radar.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view project risk predictions"
  ON public.project_risk_predictions FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view project risk warnings"
  ON public.project_risk_warnings FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 006_autonomous_recovery.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view recovery cases"
  ON public.recovery_cases FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view recovery plans"
  ON public.recovery_plans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.recovery_cases rc
      WHERE rc.id = recovery_case_id AND public.is_project_member(rc.project_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 007_project_blackbox.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view blackbox chains"
  ON public.project_blackbox_chains FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view blackbox events"
  ON public.project_blackbox_events FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view blackbox verifications"
  ON public.project_blackbox_verifications FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view evidence files"
  ON public.project_evidence_files FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view agreement versions"
  ON public.project_agreement_versions FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 008_project_rescue_center.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Members can view rescue cases"
  ON public.project_rescue_cases FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 009_dual_trust_analytics.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Users can view own trust profile"
  ON public.trust_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = trust_profiles.user_id AND p.auth_user_id = auth.uid()
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view project trust evidence"
  ON public.trust_dimension_evidence FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view collaboration health"
  ON public.project_collaboration_health FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view correction requests"
  ON public.trust_correction_requests FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can submit correction requests"
  ON public.trust_correction_requests FOR INSERT
  WITH CHECK (
    public.is_project_member(project_id)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = requester_id AND p.auth_user_id = auth.uid()
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Users can view own trust history"
  ON public.trust_score_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trust_profiles tp
      JOIN public.profiles p ON p.id = tp.user_id
      WHERE tp.id = trust_score_history.profile_id AND p.auth_user_id = auth.uid()
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 010_financial_protection.sql
-- ============================================================================

-- ============================================================================
-- TRUSTFLOW X — PART 11: FINANCIAL PROTECTION INTELLIGENCE
-- ============================================================================

-- 1. Project Invoices
CREATE TABLE IF NOT EXISTS public.project_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  issuer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  tax_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN ('DRAFT', 'ISSUED', 'PAID', 'OVERDUE', 'CANCELLED', 'DISPUTED')
  ),
  document_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_project_invoices_project_id ON public.project_invoices(project_id);

-- 2. Project Payment Obligations
CREATE TABLE IF NOT EXISTS public.project_payment_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
  invoice_id UUID REFERENCES public.project_invoices(id) ON DELETE SET NULL,
  payer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN (
      'DRAFT',
      'PENDING',
      'DUE',
      'OVERDUE',
      'PAYMENT_REPORTED',
      'PAYMENT_CONFIRMED',
      'DISPUTED',
      'CANCELLED',
      'REFUNDED'
    )
  ),
  agreement_version_id UUID REFERENCES public.project_agreement_versions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_obligations_project_id ON public.project_payment_obligations(project_id);
CREATE INDEX IF NOT EXISTS idx_payment_obligations_status ON public.project_payment_obligations(status);

-- 3. Project Payment Evidence
CREATE TABLE IF NOT EXISTS public.project_payment_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_record_id UUID NOT NULL REFERENCES public.project_payment_obligations(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL,
  file_reference TEXT,
  file_hash TEXT,
  transaction_reference TEXT,
  verification_status TEXT NOT NULL DEFAULT 'USER_REPORTED' CHECK (
    verification_status IN ('USER_REPORTED', 'EVIDENCE_UPLOADED', 'PROVIDER_CONFIRMED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_evidence_record_id ON public.project_payment_evidence(payment_record_id);

-- 4. Project Payment Disputes
CREATE TABLE IF NOT EXISTS public.project_payment_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_record_id UUID NOT NULL REFERENCES public.project_payment_obligations(id) ON DELETE CASCADE,
  raised_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dispute_reason TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolution_status TEXT NOT NULL DEFAULT 'OPEN' CHECK (
    resolution_status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED')
  ),
  response TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_disputes_record_id ON public.project_payment_disputes(payment_record_id);

-- 5. Optional Payment Provider Events (Idempotent Webhook Log)
CREATE TABLE IF NOT EXISTS public.payment_provider_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  payment_reference TEXT,
  event_type TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_event_id)
);

DROP TRIGGER IF EXISTS trg_payment_obligations_updated_at ON public.project_payment_obligations;
CREATE TRIGGER trg_payment_obligations_updated_at
  BEFORE UPDATE ON public.project_payment_obligations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.project_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_payment_obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_payment_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_payment_disputes ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Members can view project invoices"
  ON public.project_invoices FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can create project invoices"
  ON public.project_invoices FOR INSERT
  WITH CHECK (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view payment obligations"
  ON public.project_payment_obligations FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view payment evidence"
  ON public.project_payment_evidence FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.project_payment_obligations po
      WHERE po.id = payment_record_id AND public.is_project_member(po.project_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view payment disputes"
  ON public.project_payment_disputes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.project_payment_obligations po
      WHERE po.id = payment_record_id AND public.is_project_member(po.project_id)
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 011_notifications_and_orchestration.sql
-- ============================================================================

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

DO $$ BEGIN
  CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = notifications.user_id AND p.auth_user_id = auth.uid()
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = notifications.user_id AND p.auth_user_id = auth.uid()
    )
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Members can view orchestration logs"
  ON public.orchestration_logs FOR SELECT
  USING (public.is_project_member(project_id));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- >>> BEGIN 012_public_test_mode_anon_read.sql
-- ============================================================================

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
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.projects FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_members;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_members FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestones;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.milestones FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.milestone_submissions;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.milestone_submissions FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_events;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_events FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.payment_records;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.payment_records FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_invoices;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_invoices FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_payment_obligations;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_payment_obligations FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_profiles;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_dna_profiles FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_dna_anomalies;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_dna_anomalies FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_predictions;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_risk_predictions FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_risk_warnings;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_risk_warnings FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.recovery_cases;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.recovery_cases FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_evidence_files;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_evidence_files FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.project_blackbox_events;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.project_blackbox_events FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Public test mode: anonymous read" ON public.trust_correction_requests;
DO $$ BEGIN
  CREATE POLICY "Public test mode: anonymous read"
  ON public.trust_correction_requests FOR SELECT TO anon USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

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

-- ============================================================================
-- >>> BEGIN 013_rls_hardening_and_public_test_support.sql
-- ============================================================================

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

-- ============================================================================
-- VERIFICATION QUERIES — run these in the SQL Editor after applying
-- ============================================================================
-- Expected: 48 tables in public schema, all with RLS enabled
-- except NONE (every table must have RLS on).
--
-- SELECT relname AS table_name,
--        relrowsecurity AS rls_enabled
-- FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public' AND c.relkind = 'r'
-- ORDER BY relname;
--
-- Expected: 16 'Public test mode: anonymous read' policies, all TO anon, SELECT
--
-- SELECT tablename, policyname, cmd, roles
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
--
-- Expected: exactly 0 rows (anon must hold no write privileges anywhere)
--
-- SELECT table_name, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public' AND grantee = 'anon'
--   AND privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE');
-- ============================================================================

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
CREATE POLICY "Members can view authorized projects"
  ON public.projects FOR SELECT
  USING (public.is_project_member(id));

CREATE POLICY "Clients can create projects"
  ON public.projects FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_id AND p.auth_user_id = auth.uid() AND p.role = 'CLIENT'
    )
  );

CREATE POLICY "Client owners can update projects"
  ON public.projects FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = client_id AND p.auth_user_id = auth.uid() AND p.role = 'CLIENT'
    )
  );

-- Project Members RLS
CREATE POLICY "Members can view project members"
  ON public.project_members FOR SELECT
  USING (public.is_project_member(project_id));

-- Project Invitations RLS
CREATE POLICY "Sender or recipient can view invitations"
  ON public.project_invitations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid()
        AND (p.id = sender_id OR p.id = recipient_id)
    )
  );

-- Milestones RLS
CREATE POLICY "Members can view milestones"
  ON public.milestones FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can update milestones"
  ON public.milestones FOR UPDATE
  USING (public.is_project_member(project_id));

CREATE POLICY "Clients can create milestones"
  ON public.milestones FOR INSERT
  WITH CHECK (public.is_project_member(project_id));

-- Submissions RLS
CREATE POLICY "Members can view submissions"
  ON public.milestone_submissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.milestones m
      WHERE m.id = milestone_id AND public.is_project_member(m.project_id)
    )
  );

CREATE POLICY "Members can create submissions"
  ON public.milestone_submissions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.milestones m
      WHERE m.id = milestone_id AND public.is_project_member(m.project_id)
    )
  );

-- Events RLS
CREATE POLICY "Members can view project events"
  ON public.project_events FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can insert project events"
  ON public.project_events FOR INSERT
  WITH CHECK (public.is_project_member(project_id));

-- Payment Records RLS
CREATE POLICY "Members can view payment records"
  ON public.payment_records FOR SELECT
  USING (public.is_project_member(project_id));

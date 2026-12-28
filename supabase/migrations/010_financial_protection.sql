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

CREATE POLICY "Members can view project invoices"
  ON public.project_invoices FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can create project invoices"
  ON public.project_invoices FOR INSERT
  WITH CHECK (public.is_project_member(project_id));

CREATE POLICY "Members can view payment obligations"
  ON public.project_payment_obligations FOR SELECT
  USING (public.is_project_member(project_id));

CREATE POLICY "Members can view payment evidence"
  ON public.project_payment_evidence FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.project_payment_obligations po
      WHERE po.id = payment_record_id AND public.is_project_member(po.project_id)
    )
  );

CREATE POLICY "Members can view payment disputes"
  ON public.project_payment_disputes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.project_payment_obligations po
      WHERE po.id = payment_record_id AND public.is_project_member(po.project_id)
    )
  );

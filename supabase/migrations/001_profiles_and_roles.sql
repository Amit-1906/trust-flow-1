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
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = auth_user_id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);

-- Client profiles policies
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

-- Freelancer profiles policies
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

-- ============================================================================
-- DSP Construction — Initial Database Schema, Triggers & Row Level Security
-- ============================================================================
-- Run this migration in the Supabase SQL Editor (or via Supabase CLI).
-- Authorized Owner Emails (automatically granted role = 'owner'):
--   - potdaryogeshm@gmail.com
--   - sumitkoulkar214@gmail.com
-- ============================================================================

-- Enable UUID generation extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

-- Labors table
CREATE TABLE IF NOT EXISTS public.labors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  salary_type text NOT NULL DEFAULT 'daily' CHECK (salary_type IN ('monthly', 'daily')),
  salary_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (salary_amount >= 0),
  ot_rate numeric(12, 2) NOT NULL DEFAULT 0 CHECK (ot_rate >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enforce unique 10-digit phone lookup for worker logins (ignoring NULL/empty)
CREATE UNIQUE INDEX IF NOT EXISTS labors_phone_unique_idx
  ON public.labors (phone)
  WHERE phone IS NOT NULL AND btrim(phone) <> '';

-- Profiles table linked to auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'worker' CHECK (role IN ('owner', 'worker')),
  labor_id uuid NULL REFERENCES public.labors(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Attendance table
CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  labor_id uuid NOT NULL REFERENCES public.labors(id) ON DELETE CASCADE,
  date date NOT NULL,
  status text NOT NULL CHECK (status IN ('P', 'A', '½', 'P+½', 'P+P', 'OT', 'Off', 'PL')),
  ot_hours numeric(6, 2) NOT NULL DEFAULT 0 CHECK (ot_hours >= 0),
  check_in time NULL,
  check_out time NULL,
  notes text,
  marked_by text NOT NULL DEFAULT 'owner' CHECK (marked_by IN ('owner', 'worker')),
  approval_status text NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_labor_date_unique UNIQUE (labor_id, date)
);

CREATE INDEX IF NOT EXISTS attendance_date_idx ON public.attendance (date);
CREATE INDEX IF NOT EXISTS attendance_pending_idx
  ON public.attendance (approval_status, date)
  WHERE approval_status = 'pending';

-- Advances table
CREATE TABLE IF NOT EXISTS public.advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  labor_id uuid NOT NULL REFERENCES public.labors(id) ON DELETE CASCADE,
  date date NOT NULL,
  amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS advances_labor_date_idx ON public.advances (labor_id, date);

-- Cashbook table
CREATE TABLE IF NOT EXISTS public.cashbook (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  category text NOT NULL DEFAULT 'General',
  note text,
  labor_advance_id uuid NULL REFERENCES public.advances(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cashbook_date_idx ON public.cashbook (date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS cashbook_labor_advance_unique_idx
  ON public.cashbook (labor_advance_id)
  WHERE labor_advance_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. SECURITY DEFINER HELPER FUNCTIONS (prevent RLS recursion)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_labor_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT labor_id
  FROM public.profiles
  WHERE id = auth.uid() AND role = 'worker'
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 3. OWNER AUTO-ROLE & WORKER LINKING TRIGGER ON auth.users
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_auth_user_upsert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_is_owner boolean;
  v_labor_id uuid := NULL;
  v_meta_labor_id text;
  v_phone text;
BEGIN
  v_email := lower(coalesce(NEW.email, ''));
  v_is_owner := v_email IN (
    'potdaryogeshm@gmail.com',
    'sumitkoulkar214@gmail.com'
  );

  IF v_is_owner THEN
    INSERT INTO public.profiles (id, role, labor_id)
    VALUES (NEW.id, 'owner', NULL)
    ON CONFLICT (id) DO UPDATE
      SET role = 'owner';
    RETURN NEW;
  END IF;

  -- Try extracting labor_id from raw_user_meta_data
  v_meta_labor_id := NEW.raw_user_meta_data ->> 'labor_id';
  IF v_meta_labor_id IS NOT NULL AND v_meta_labor_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT id INTO v_labor_id FROM public.labors WHERE id = v_meta_labor_id::uuid;
  END IF;

  -- Fallback: derive 10-digit phone from synthetic email (<phone>@dspconstruction.com)
  IF v_labor_id IS NULL AND v_email LIKE '%@dspconstruction.com' THEN
    v_phone := split_part(v_email, '@', 1);
    SELECT id INTO v_labor_id
    FROM public.labors
    WHERE regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(v_phone, '\D', '', 'g')
    LIMIT 1;
  END IF;

  INSERT INTO public.profiles (id, role, labor_id)
  VALUES (NEW.id, 'worker', v_labor_id)
  ON CONFLICT (id) DO UPDATE
    SET labor_id = COALESCE(public.profiles.labor_id, EXCLUDED.labor_id)
    WHERE public.profiles.role = 'worker';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_upsert();

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF email, raw_user_meta_data, last_sign_in_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_upsert();

-- Backfill existing users if migration runs after users already exist
INSERT INTO public.profiles (id, role, labor_id)
SELECT
  u.id,
  CASE
    WHEN lower(coalesce(u.email, '')) IN ('potdaryogeshm@gmail.com', 'sumitkoulkar214@gmail.com')
      THEN 'owner'
    ELSE 'worker'
  END,
  CASE
    WHEN lower(coalesce(u.email, '')) LIKE '%@dspconstruction.com' THEN (
      SELECT l.id FROM public.labors l
      WHERE regexp_replace(coalesce(l.phone, ''), '\D', '', 'g') =
            regexp_replace(split_part(lower(u.email), '@', 1), '\D', '', 'g')
      LIMIT 1
    )
    ELSE NULL
  END
FROM auth.users u
ON CONFLICT (id) DO UPDATE
  SET role = CASE
    WHEN EXCLUDED.role = 'owner' THEN 'owner'
    ELSE public.profiles.role
  END,
  labor_id = CASE
    WHEN EXCLUDED.role = 'owner' THEN NULL
    ELSE COALESCE(public.profiles.labor_id, EXCLUDED.labor_id)
  END;

-- ----------------------------------------------------------------------------
-- 4. AUTO-SYNC ADVANCES -> CASHBOOK TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_advance_to_cashbook()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_labor_name text;
  v_note text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.cashbook WHERE labor_advance_id = OLD.id;
    RETURN OLD;
  END IF;

  SELECT name INTO v_labor_name FROM public.labors WHERE id = NEW.labor_id;
  v_note := trim(coalesce(v_labor_name, 'Worker') || CASE WHEN coalesce(btrim(NEW.note), '') <> '' THEN ' - ' || NEW.note ELSE '' END);

  IF NEW.amount <= 0 THEN
    DELETE FROM public.cashbook WHERE labor_advance_id = NEW.id;
    RETURN NEW;
  END IF;

  INSERT INTO public.cashbook (date, type, amount, category, note, labor_advance_id)
  VALUES (NEW.date, 'expense', NEW.amount, 'Labor Advance', v_note, NEW.id)
  ON CONFLICT (labor_advance_id) WHERE labor_advance_id IS NOT NULL
  DO UPDATE SET
    date = EXCLUDED.date,
    amount = EXCLUDED.amount,
    note = EXCLUDED.note;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_advance_sync_cashbook ON public.advances;
CREATE TRIGGER on_advance_sync_cashbook
  AFTER INSERT OR UPDATE OR DELETE ON public.advances
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_advance_to_cashbook();

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashbook ENABLE ROW LEVEL SECURITY;

-- Drop existing policies safely so migration is re-runnable
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'labors', 'attendance', 'advances', 'cashbook')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END;
$$;

-- ---- PROFILES ----
CREATE POLICY "profiles_owner_all"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "profiles_worker_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- ---- LABORS ----
CREATE POLICY "labors_owner_all"
  ON public.labors FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "labors_worker_select_own"
  ON public.labors FOR SELECT
  TO authenticated
  USING (id = public.current_labor_id());

-- ---- ATTENDANCE ----
CREATE POLICY "attendance_owner_all"
  ON public.attendance FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "attendance_worker_select_own"
  ON public.attendance FOR SELECT
  TO authenticated
  USING (labor_id = public.current_labor_id());

CREATE POLICY "attendance_worker_insert_today_pending"
  ON public.attendance FOR INSERT
  TO authenticated
  WITH CHECK (
    labor_id = public.current_labor_id()
    AND date = CURRENT_DATE
    AND status IN ('P', 'A')
    AND ot_hours = 0
    AND marked_by = 'worker'
    AND approval_status = 'pending'
  );

CREATE POLICY "attendance_worker_update_today_pending"
  ON public.attendance FOR UPDATE
  TO authenticated
  USING (
    labor_id = public.current_labor_id()
    AND date = CURRENT_DATE
    AND approval_status = 'pending'
  )
  WITH CHECK (
    labor_id = public.current_labor_id()
    AND date = CURRENT_DATE
    AND status IN ('P', 'A')
    AND ot_hours = 0
    AND marked_by = 'worker'
    AND approval_status = 'pending'
  );

-- ---- ADVANCES ----
CREATE POLICY "advances_owner_all"
  ON public.advances FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "advances_worker_select_own"
  ON public.advances FOR SELECT
  TO authenticated
  USING (labor_id = public.current_labor_id());

-- ---- CASHBOOK ----
-- Strictly Owner only (workers have zero policies => default deny)
CREATE POLICY "cashbook_owner_all"
  ON public.cashbook FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

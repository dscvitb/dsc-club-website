-- ============================================================================
-- DSC VIT Bhopal — Complete Supabase PostgreSQL Schema, RLS & Seed Data
-- ============================================================================
-- How to run:
--   1. Open Supabase Dashboard -> SQL Editor -> New Query
--   2. Paste this entire file and click "Run"
--   3. At the bottom (Section 14), uncomment and run the INSERT for your
--      Super Admin email so you can log into /admin immediately.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TEAMS (Single Source of Truth across Members, Hiring, Events, RBAC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  short_code TEXT,
  description TEXT NOT NULL DEFAULT '',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_recruitable BOOLEAN NOT NULL DEFAULT true, -- false for Panel (leadership-only)
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  hiring_questions JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{id, label, type, placeholder, required}]
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. RBAC PANEL ACCESS (Controls who can sign into /admin and what they see)
-- ============================================================================
-- Roles:
--   'super_admin'         -> Panel (President, VP, GS, JS, Ops Manager): Full access
--   'faculty_coordinator' -> Read-only oversight across all modules
--   'team_lead'           -> Scoped ONLY to their assigned team_id (no Finance/RBAC/Settings)
--   'member'              -> No /admin access
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'faculty_coordinator', 'team_lead', 'member')),
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Club Member',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT team_lead_must_have_team CHECK (
    role <> 'team_lead' OR team_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_user_roles_email ON public.user_roles (lower(email));
CREATE INDEX IF NOT EXISTS idx_user_roles_team ON public.user_roles (team_id);

-- ============================================================================
-- 3. CLUB MEMBERS ROSTER (Replaces hardcoded TeamSection.tsx)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.club_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT,
  reg_number TEXT,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  position TEXT NOT NULL CHECK (
    position IN (
      'Faculty Coordinator',
      'Panel',
      'Lead',
      'Co-Lead',
      'Core Member',
      'Member'
    )
  ),
  title TEXT NOT NULL, -- e.g. 'President', 'Vice President', 'General Secretary', 'Lead', 'Co-Lead', 'Core Member'
  bio TEXT DEFAULT '',
  linkedin_url TEXT,
  github_url TEXT,
  avatar_url TEXT,
  tenure TEXT NOT NULL DEFAULT '2026-27',
  display_order INT NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT true,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_members_team ON public.club_members (team_id, display_order);
CREATE INDEX IF NOT EXISTS idx_club_members_active ON public.club_members (is_active);

-- ============================================================================
-- 4. EVENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  tagline TEXT,
  category TEXT NOT NULL DEFAULT 'WORKSHOP',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  time_display TEXT NOT NULL DEFAULT '',
  venue TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'In-Person' CHECK (mode IN ('In-Person', 'Online', 'Hybrid')),
  speaker TEXT,
  description TEXT NOT NULL DEFAULT '',
  long_bio TEXT NOT NULL DEFAULT '',
  max_capacity INT NOT NULL DEFAULT 100 CHECK (max_capacity >= 0),
  current_registrations INT NOT NULL DEFAULT 0 CHECK (current_registrations >= 0),
  registration_deadline TIMESTAMPTZ NOT NULL,
  is_registration_open BOOLEAN NOT NULL DEFAULT true,
  external_registration_url TEXT,
  poster_url TEXT,
  registration_fee INT NOT NULL DEFAULT 0 CHECK (registration_fee >= 0),
  created_by_email TEXT NOT NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_status ON public.events (status, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_team ON public.events (team_id);

-- ============================================================================
-- 5. EVENT REGISTRATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  registration_code TEXT NOT NULL UNIQUE,
  reg_type TEXT NOT NULL CHECK (reg_type IN ('individual', 'team')),
  full_name TEXT NOT NULL,
  reg_number TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  branch TEXT NOT NULL,
  year_semester TEXT NOT NULL,
  department TEXT DEFAULT '',
  residence_type TEXT NOT NULL CHECK (residence_type IN ('Hosteller', 'Day Scholar')),
  team_name TEXT,
  team_size INT DEFAULT 1,
  team_members JSONB DEFAULT '[]'::jsonb,
  payment_status TEXT NOT NULL DEFAULT 'free' CHECK (
    payment_status IN ('free', 'pending', 'pending_verification', 'paid', 'failed')
  ),
  payment_utr TEXT,
  payment_receipt_url TEXT,
  payment_amount INT NOT NULL DEFAULT 0,
  payment_currency TEXT DEFAULT 'INR',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  payment_method TEXT,
  paid_at TIMESTAMPTZ,
  registration_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (
    registration_status IN ('pending_payment', 'confirmed', 'waitlisted', 'cancelled')
  ),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_registrations_event ON public.registrations (event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_email ON public.registrations (lower(email));

-- Automatically increment events.current_registrations on new registration
CREATE OR REPLACE FUNCTION public.increment_event_registrations()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.events
  SET current_registrations = COALESCE(current_registrations, 0) + 1,
      updated_at = now()
  WHERE id = NEW.event_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_increment_event_registrations ON public.registrations;
CREATE TRIGGER trg_increment_event_registrations
  AFTER INSERT ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_event_registrations();

-- ============================================================================
-- 6. HIRING & RECRUITMENT APPLICATIONS (Coordinated with public.teams)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.hiring_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  registration_number TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  branch TEXT NOT NULL,
  year_of_study TEXT NOT NULL,
  primary_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  secondary_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  github_url TEXT,
  linkedin_url TEXT,
  portfolio_url TEXT,
  why_join TEXT NOT NULL,
  resume_file_url TEXT,
  domain_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'applied' CHECK (
    status IN ('applied', 'shortlisted', 'interview', 'selected', 'rejected')
  ),
  evaluation_score INT CHECK (evaluation_score BETWEEN 1 AND 10),
  reviewer_notes TEXT,
  interview_notes TEXT,
  promoted_member_id UUID REFERENCES public.club_members(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hiring_primary_team ON public.hiring_applications (primary_team_id);
CREATE INDEX IF NOT EXISTS idx_hiring_secondary_team ON public.hiring_applications (secondary_team_id);
CREATE INDEX IF NOT EXISTS idx_hiring_status ON public.hiring_applications (status);

-- ============================================================================
-- 7. FINANCE & TREASURY LEDGER (Super Admin write, Faculty read-only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  event_title TEXT NOT NULL DEFAULT 'General Club Fund',
  tx_type TEXT NOT NULL CHECK (tx_type IN ('inflow', 'expenditure')),
  category TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL DEFAULT '',
  party_name TEXT DEFAULT '',
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  receipt_url TEXT,
  recorded_by_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_event ON public.finance_transactions (event_id);

-- ============================================================================
-- 8. GALLERY ITEMS (Replaces hardcoded gallery.tsx)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'EVENT',
  image_url TEXT NOT NULL,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  grid_span TEXT NOT NULL DEFAULT 'col-span-1 md:col-span-1 md:row-span-1',
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 9. SYSTEM SETTINGS & AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.system_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  is_hiring_open BOOLEAN NOT NULL DEFAULT false,
  hiring_deadline TIMESTAMPTZ,
  announcement_active BOOLEAN NOT NULL DEFAULT false,
  announcement_text TEXT DEFAULT '',
  announcement_link TEXT DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs (created_at DESC);

-- ============================================================================
-- 10. RBAC HELPER FUNCTIONS (Used by Row-Level Security policies)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

CREATE OR REPLACE FUNCTION public.current_rbac_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (
      SELECT role
      FROM public.user_roles
      WHERE lower(email) = public.current_user_email()
        AND is_active = true
      LIMIT 1
    ),
    'member'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_team_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT team_id
  FROM public.user_roles
  WHERE lower(email) = public.current_user_email()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.current_rbac_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.is_faculty()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.current_rbac_role() = 'faculty_coordinator';
$$;

CREATE OR REPLACE FUNCTION public.is_team_lead()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.current_rbac_role() = 'team_lead';
$$;

-- ============================================================================
-- 11. SCHEMA GRANTS & ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hiring_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- TEAMS
CREATE POLICY "teams_public_read" ON public.teams
  FOR SELECT USING (is_active = true OR public.is_super_admin() OR public.is_faculty() OR public.is_team_lead());
CREATE POLICY "teams_super_admin_all" ON public.teams
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- USER_ROLES
CREATE POLICY "user_roles_read" ON public.user_roles
  FOR SELECT USING (
    lower(email) = public.current_user_email()
    OR public.is_super_admin()
    OR public.is_faculty()
  );
CREATE POLICY "user_roles_super_admin_write" ON public.user_roles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- CLUB_MEMBERS (Panel = all; Specific Team Lead = own team_id only)
CREATE POLICY "club_members_public_read" ON public.club_members
  FOR SELECT USING (
    is_active = true
    OR public.is_super_admin()
    OR public.is_faculty()
    OR (public.is_team_lead() AND team_id = public.current_user_team_id())
  );
CREATE POLICY "club_members_super_admin_all" ON public.club_members
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "club_members_team_lead_insert" ON public.club_members
  FOR INSERT WITH CHECK (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND position IN ('Co-Lead', 'Core Member', 'Member')
  );
CREATE POLICY "club_members_team_lead_update" ON public.club_members
  FOR UPDATE USING (
    public.is_team_lead() AND team_id = public.current_user_team_id()
  ) WITH CHECK (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND position IN ('Co-Lead', 'Core Member', 'Member')
  );
CREATE POLICY "club_members_team_lead_delete" ON public.club_members
  FOR DELETE USING (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND position IN ('Co-Lead', 'Core Member', 'Member')
  );
CREATE POLICY "club_members_self_update" ON public.club_members
  FOR UPDATE USING (
    lower(email) = public.current_user_email()
  ) WITH CHECK (
    lower(email) = public.current_user_email()
  );

-- EVENTS (Panel = all; Faculty = read-only; Team Lead = own team drafts only)
CREATE POLICY "events_read" ON public.events
  FOR SELECT USING (
    status IN ('published', 'archived')
    OR public.is_super_admin()
    OR public.is_faculty()
    OR (public.is_team_lead() AND team_id = public.current_user_team_id())
  );
CREATE POLICY "events_super_admin_all" ON public.events
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "events_team_lead_insert" ON public.events
  FOR INSERT WITH CHECK (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND status = 'draft'
  );
CREATE POLICY "events_team_lead_update" ON public.events
  FOR UPDATE USING (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND status = 'draft'
  ) WITH CHECK (
    public.is_team_lead()
    AND team_id = public.current_user_team_id()
    AND status = 'draft'
  );

-- REGISTRATIONS
CREATE POLICY "registrations_public_insert" ON public.registrations
  FOR INSERT WITH CHECK (
    payment_status IN ('free', 'pending', 'pending_verification')
    AND registration_status IN ('pending_payment', 'confirmed')
  );
CREATE POLICY "registrations_admin_read" ON public.registrations
  FOR SELECT USING (public.is_super_admin() OR public.is_faculty());
CREATE POLICY "registrations_super_admin_write" ON public.registrations
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "registrations_super_admin_delete" ON public.registrations
  FOR DELETE USING (public.is_super_admin());

-- HIRING_APPLICATIONS (Team Lead sees & evaluates ONLY their own team_id)
CREATE POLICY "hiring_public_insert" ON public.hiring_applications
  FOR INSERT WITH CHECK (
    status = 'applied'
    AND evaluation_score IS NULL
    AND reviewer_notes IS NULL
    AND interview_notes IS NULL
    AND promoted_member_id IS NULL
  );
CREATE POLICY "hiring_read" ON public.hiring_applications
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_faculty()
    OR (
      public.is_team_lead()
      AND (
        primary_team_id = public.current_user_team_id()
        OR secondary_team_id = public.current_user_team_id()
      )
    )
  );
CREATE POLICY "hiring_super_admin_update" ON public.hiring_applications
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "hiring_team_lead_update" ON public.hiring_applications
  FOR UPDATE USING (
    public.is_team_lead()
    AND (
      primary_team_id = public.current_user_team_id()
      OR secondary_team_id = public.current_user_team_id()
    )
  ) WITH CHECK (
    public.is_team_lead()
    AND status IN ('applied', 'shortlisted', 'interview')
  );
CREATE POLICY "hiring_super_admin_delete" ON public.hiring_applications
  FOR DELETE USING (public.is_super_admin());

-- FINANCE_TRANSACTIONS (Strictly Super Admin + Faculty read-only; Team Leads blocked)
CREATE POLICY "finance_read" ON public.finance_transactions
  FOR SELECT USING (public.is_super_admin() OR public.is_faculty());
CREATE POLICY "finance_super_admin_insert" ON public.finance_transactions
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY "finance_super_admin_delete" ON public.finance_transactions
  FOR DELETE USING (public.is_super_admin());

-- GALLERY_ITEMS (Panel super_admin + Photography Team Lead can manage)
CREATE POLICY "gallery_public_read" ON public.gallery_items
  FOR SELECT USING (is_active = true OR public.is_super_admin() OR public.is_faculty() OR public.is_team_lead());
CREATE POLICY "gallery_super_admin_all" ON public.gallery_items
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "gallery_photography_lead_all" ON public.gallery_items
  FOR ALL USING (
    public.is_team_lead()
    AND public.current_user_team_id() = (SELECT id FROM public.teams WHERE slug = 'photography-team' LIMIT 1)
  ) WITH CHECK (
    public.is_team_lead()
    AND public.current_user_team_id() = (SELECT id FROM public.teams WHERE slug = 'photography-team' LIMIT 1)
  );

-- SYSTEM_SETTINGS
CREATE POLICY "settings_public_read" ON public.system_settings
  FOR SELECT USING (true);
CREATE POLICY "settings_super_admin_write" ON public.system_settings
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ACTIVITY_LOGS
CREATE POLICY "logs_read" ON public.activity_logs
  FOR SELECT USING (public.is_super_admin() OR public.is_faculty());
CREATE POLICY "logs_insert" ON public.activity_logs
  FOR INSERT WITH CHECK (
    (public.is_super_admin() OR public.is_team_lead())
    AND lower(actor_email) = public.current_user_email()
    AND actor_role = public.current_rbac_role()
  );

-- ============================================================================
-- 12. SEED DATA — 10 OFFICIAL CLUB TEAMS + GLOBAL SETTINGS
-- ============================================================================
INSERT INTO public.teams (slug, name, short_code, description, is_recruitable, display_order, hiring_questions)
VALUES
  ('panel', 'Panel', 'PNL', 'Executive Board, Faculty Coordination & Club Leadership', false, 1, '[]'::jsonb),
  ('software-dev-team', 'Software Dev Team', 'SDE', 'Full-stack web platforms, club infrastructure, APIs, and developer tools', true, 2, '[{"id":"sde_q1","label":"Link to your best web/software project or GitHub repository","type":"url","placeholder":"https://github.com/...","required":true},{"id":"sde_q2","label":"Which frontend/backend stack are you most comfortable building with?","type":"textarea","placeholder":"React, TypeScript, Node.js, PostgreSQL...","required":true}]'::jsonb),
  ('technical-team', 'Technical Team', 'TECH', 'Machine learning, data science pipelines, workshops, and technical sessions', true, 3, '[{"id":"tech_q1","label":"Share a Kaggle notebook, ML project, or technical blog","type":"url","placeholder":"https://github.com/...","required":true},{"id":"tech_q2","label":"What AI/Data Science topic would you love to teach in a workshop?","type":"textarea","placeholder":"Transformers, CV, RAG...","required":true}]'::jsonb),
  ('event-management-team', 'Event Management Team', 'EVT', 'Campus hackathons, logistics, scheduling, and operations', true, 4, '[{"id":"evt_q1","label":"Describe an event or hackathon you have organized or volunteered for","type":"textarea","placeholder":"Role, scale, and logistics handled...","required":true}]'::jsonb),
  ('design-team', 'Design Team', 'DSN', 'UI/UX design systems, event posters, branding, and visual identity', true, 5, '[{"id":"dsn_q1","label":"Share your Behance, Dribbble, Figma, or Drive portfolio link","type":"url","placeholder":"https://behance.net/...","required":true}]'::jsonb),
  ('content-team', 'Content Team', 'CNT', 'Technical writing, editorial newsletters, documentation, and event copy', true, 6, '[{"id":"cnt_q1","label":"Write a 2-3 line promotional hook for a 36-hour AI Hackathon at VIT Bhopal","type":"textarea","placeholder":"Your hook...","required":true}]'::jsonb),
  ('pr-outreach-team', 'PR & Outreach Team', 'PR', 'Sponsorships, industry partnerships, speaker outreach, and public relations', true, 7, '[{"id":"pr_q1","label":"How would you pitch a tech company to sponsor our flagship hackathon?","type":"textarea","placeholder":"Your outreach strategy...","required":true}]'::jsonb),
  ('hr-team', 'HR Team', 'HR', 'Member onboarding, internal coordination, and club culture', true, 8, '[{"id":"hr_q1","label":"How do you keep a student team engaged and accountable?","type":"textarea","placeholder":"Your approach...","required":true}]'::jsonb),
  ('social-media-team', 'Social Media Team', 'SMM', 'Instagram, LinkedIn, X growth, reels, campaigns, and community buzz', true, 9, '[{"id":"smm_q1","label":"Pitch a 15-second reel idea to announce DSC VITB''s next bootcamp","type":"textarea","placeholder":"Hook, visuals, CTA...","required":true}]'::jsonb),
  ('photography-team', 'Photography Team', 'PHT', 'Event photography, videography, aftermovies, and campus media archive', true, 10, '[{"id":"pht_q1","label":"Share a Google Drive / Instagram link to your photography or video work","type":"url","placeholder":"https://drive.google.com/...","required":true}]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.system_settings (id, is_hiring_open, announcement_active, announcement_text)
VALUES ('global', false, false, '')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 13. SEED DATA — EXISTING CLUB MEMBERS ROSTER (from TeamSection.tsx)
-- ============================================================================
INSERT INTO public.club_members (full_name, team_id, position, title, display_order)
SELECT v.full_name, t.id, v.position, v.title, v.display_order
FROM (VALUES
  -- PANEL
  ('Divish Jain', 'panel', 'Panel', 'President', 1),
  ('Kritika Maurya', 'panel', 'Panel', 'Vice President', 2),
  ('Aman Panday', 'panel', 'Panel', 'General Secretary', 3),
  ('Somya Tiwari', 'panel', 'Panel', 'Joint Secretary', 4),
  ('Shriyash Sahu', 'panel', 'Panel', 'Ops Manager', 5),

  -- HR TEAM
  ('Aditya Saini', 'hr-team', 'Lead', 'Lead', 10),
  ('Vedant Patil', 'hr-team', 'Co-Lead', 'Co-Lead', 20),
  ('Gargi Singh', 'hr-team', 'Core Member', 'Core Member', 30),
  ('Swagatika Priyadarshini Sahoo', 'hr-team', 'Core Member', 'Core Member', 31),
  ('Tanisha Sethi', 'hr-team', 'Core Member', 'Core Member', 32),
  ('Mitali Pandey', 'hr-team', 'Core Member', 'Core Member', 33),
  ('Aryan Awasthi', 'hr-team', 'Core Member', 'Core Member', 34),
  ('Aryan Raj Mishra', 'hr-team', 'Core Member', 'Core Member', 35),

  -- EVENT MANAGEMENT TEAM
  ('Ayush Gupta', 'event-management-team', 'Lead', 'Lead', 10),
  ('Arunika Bag', 'event-management-team', 'Co-Lead', 'Co-Lead', 20),
  ('Ashutosh Shrivastava', 'event-management-team', 'Co-Lead', 'Co-Lead', 21),
  ('Divyansh Dhimole', 'event-management-team', 'Core Member', 'Core Member', 30),
  ('Akshat Mujmer', 'event-management-team', 'Core Member', 'Core Member', 31),
  ('Anshima', 'event-management-team', 'Core Member', 'Core Member', 32),
  ('Nilesh Ugale', 'event-management-team', 'Core Member', 'Core Member', 33),
  ('Ayush Ranjan', 'event-management-team', 'Core Member', 'Core Member', 34),
  ('Prashant Dubey', 'event-management-team', 'Core Member', 'Core Member', 35),
  ('Rakshit Yadav', 'event-management-team', 'Core Member', 'Core Member', 36),
  ('Anushka Dubey', 'event-management-team', 'Core Member', 'Core Member', 37),
  ('Bhawesh Kumar Gautam', 'event-management-team', 'Core Member', 'Core Member', 38),
  ('Sandeep Ganesh', 'event-management-team', 'Core Member', 'Core Member', 39),
  ('Anvesha Agrawal', 'event-management-team', 'Core Member', 'Core Member', 40),
  ('Satwik Singh', 'event-management-team', 'Core Member', 'Core Member', 41),
  ('Anushka Sahu', 'event-management-team', 'Core Member', 'Core Member', 42),
  ('Khushi Thakur', 'event-management-team', 'Core Member', 'Core Member', 43),
  ('Krishna Nishad', 'event-management-team', 'Core Member', 'Core Member', 44),
  ('Tejal Sharma', 'event-management-team', 'Core Member', 'Core Member', 45),
  ('Abhinav Gomra', 'event-management-team', 'Core Member', 'Core Member', 46),
  ('Siddhi Gupta', 'event-management-team', 'Core Member', 'Core Member', 47),
  ('Salam Khan', 'event-management-team', 'Core Member', 'Core Member', 48),

  -- PR & OUTREACH TEAM
  ('Shalini Pal', 'pr-outreach-team', 'Lead', 'Lead', 10),
  ('Soumya Chouhan', 'pr-outreach-team', 'Co-Lead', 'Co-Lead', 20),
  ('Sousthab Mitra', 'pr-outreach-team', 'Core Member', 'Core Member', 30),
  ('Pranjal Bhatnagar', 'pr-outreach-team', 'Core Member', 'Core Member', 31),
  ('Anandita Sharma', 'pr-outreach-team', 'Core Member', 'Core Member', 32),
  ('Karan Kumar Gupta', 'pr-outreach-team', 'Core Member', 'Core Member', 33),
  ('Sivi Shrivastav', 'pr-outreach-team', 'Core Member', 'Core Member', 34),
  ('Vijval Singh', 'pr-outreach-team', 'Core Member', 'Core Member', 35),

  -- CONTENT TEAM
  ('Jihi Mamtani', 'content-team', 'Lead', 'Lead', 10),
  ('Anusha Singh Rajput', 'content-team', 'Co-Lead', 'Co-Lead', 20),
  ('Shruti Mishra', 'content-team', 'Core Member', 'Core Member', 30),
  ('Akshat Singh', 'content-team', 'Core Member', 'Core Member', 31),
  ('Ananya Pandey', 'content-team', 'Core Member', 'Core Member', 32),
  ('Bhavesh Wadhwani', 'content-team', 'Core Member', 'Core Member', 33),
  ('Ashi Gupta', 'content-team', 'Core Member', 'Core Member', 34),

  -- TECHNICAL TEAM
  ('Sumit Tripathi', 'technical-team', 'Lead', 'Lead', 10),
  ('Abhishek Bochare', 'technical-team', 'Core Member', 'Core Member', 30),
  ('Sparsh Kapoor', 'technical-team', 'Core Member', 'Core Member', 31),
  ('Harshit Mohta', 'technical-team', 'Core Member', 'Core Member', 32),
  ('Divyanshi Adhikari', 'technical-team', 'Core Member', 'Core Member', 33),
  ('Monika Sahu', 'technical-team', 'Core Member', 'Core Member', 34),
  ('Parth Chopra', 'technical-team', 'Core Member', 'Core Member', 35),
  ('Anwesha Dhote', 'technical-team', 'Core Member', 'Core Member', 36),
  ('Mansi Kumari', 'technical-team', 'Core Member', 'Core Member', 37),
  ('Siddhi Dogne', 'technical-team', 'Core Member', 'Core Member', 38),
  ('Kuldeep', 'technical-team', 'Core Member', 'Core Member', 39),

  -- SOCIAL MEDIA TEAM
  ('Himesh Jham', 'social-media-team', 'Lead', 'Lead', 10),
  ('Shalvi Pandey', 'social-media-team', 'Co-Lead', 'Co-Lead', 20),
  ('Pari Pancholiya', 'social-media-team', 'Co-Lead', 'Co-Lead', 21),
  ('Ankit Kumar Yadav', 'social-media-team', 'Core Member', 'Core Member', 30),
  ('Rudra Pratap Singh', 'social-media-team', 'Core Member', 'Core Member', 31),
  ('Sanidhya Raj', 'social-media-team', 'Core Member', 'Core Member', 32),
  ('Aarushi Raizada', 'social-media-team', 'Core Member', 'Core Member', 33),
  ('Utkarsh Agrawal', 'social-media-team', 'Core Member', 'Core Member', 34),
  ('Shrashti Bansal', 'social-media-team', 'Core Member', 'Core Member', 35),
  ('Indrayudh Paul', 'social-media-team', 'Core Member', 'Core Member', 36),
  ('Riddhima Gupta', 'social-media-team', 'Core Member', 'Core Member', 37),
  ('Aastha Sharma', 'social-media-team', 'Core Member', 'Core Member', 38),
  ('Dhanraj Choudhary', 'social-media-team', 'Core Member', 'Core Member', 39),
  ('Muskan Bhatia', 'social-media-team', 'Core Member', 'Core Member', 40),
  ('Abhinav Sharma', 'social-media-team', 'Core Member', 'Core Member', 41),
  ('Sohini Dutta', 'social-media-team', 'Core Member', 'Core Member', 42),
  ('Aashish', 'social-media-team', 'Core Member', 'Core Member', 43),
  ('N Nishchay Reddy', 'social-media-team', 'Core Member', 'Core Member', 44),

  -- DESIGN TEAM
  ('Pranjal Tiwari', 'design-team', 'Lead', 'Lead', 10),
  ('Aditya Pandey', 'design-team', 'Co-Lead', 'Co-Lead', 20),
  ('Ishani Sahay', 'design-team', 'Co-Lead', 'Co-Lead', 21),
  ('Saumya Dayal', 'design-team', 'Core Member', 'Core Member', 30),
  ('Vaibhav Santosh Tiwari', 'design-team', 'Core Member', 'Core Member', 31),
  ('Abhishek', 'design-team', 'Core Member', 'Core Member', 32),
  ('Drishti Singh', 'design-team', 'Core Member', 'Core Member', 33),
  ('Prisha Sharma', 'design-team', 'Core Member', 'Core Member', 34),

  -- PHOTOGRAPHY TEAM
  ('Prabhav Sharma', 'photography-team', 'Lead', 'Lead', 10),
  ('Neha A', 'photography-team', 'Core Member', 'Core Member', 30),
  ('Vaishnavi Gupta', 'photography-team', 'Core Member', 'Core Member', 31),
  ('Prince Gupta', 'photography-team', 'Core Member', 'Core Member', 32),
  ('Parimal Vinod Swami', 'photography-team', 'Core Member', 'Core Member', 33),

  -- SOFTWARE DEV TEAM
  ('Neel Pandey', 'software-dev-team', 'Lead', 'Lead', 10),
  ('Aarush Rahul Patel', 'software-dev-team', 'Co-Lead', 'Co-Lead', 20),
  ('Sanskar', 'software-dev-team', 'Co-Lead', 'Co-Lead', 21),
  ('Nikhil Kumar Tiwari', 'software-dev-team', 'Core Member', 'Core Member', 30),
  ('Shresth Bhargava', 'software-dev-team', 'Core Member', 'Core Member', 31),
  ('Tanishka', 'software-dev-team', 'Core Member', 'Core Member', 32),
  ('Ritik', 'software-dev-team', 'Core Member', 'Core Member', 33),
  ('Varun Saini', 'software-dev-team', 'Core Member', 'Core Member', 34),
  ('Rajnarayan', 'software-dev-team', 'Core Member', 'Core Member', 35),
  ('Anish', 'software-dev-team', 'Core Member', 'Core Member', 36),
  ('Ananya', 'software-dev-team', 'Core Member', 'Core Member', 37)
) AS v(full_name, team_slug, position, title, display_order)
JOIN public.teams t ON t.slug = v.team_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.club_members m
  WHERE m.full_name = v.full_name AND m.team_id = t.id
);

-- ============================================================================
-- 14. BOOTSTRAP YOUR FIRST SUPER ADMIN (Uncomment & replace with your email)
-- ============================================================================
-- INSERT INTO public.user_roles (email, full_name, role, team_id, title)
-- VALUES (
--   'your-email@vitbhopal.ac.in',
--   'Your Full Name',
--   'super_admin',
--   (SELECT id FROM public.teams WHERE slug = 'panel'),
--   'President'
-- )
-- ON CONFLICT (email) DO UPDATE SET role = 'super_admin', is_active = true;

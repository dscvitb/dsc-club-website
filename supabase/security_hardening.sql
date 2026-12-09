-- ============================================================================
-- DSC VIT Bhopal — Supabase Security Hardening (Idempotent Migration)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- ============================================================================

-- 1. Prevent privilege escalation via club_members_self_update
CREATE OR REPLACE FUNCTION public.guard_club_members_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_team_lead() AND OLD.team_id = public.current_user_team_id() THEN
    IF NEW.team_id IS DISTINCT FROM OLD.team_id THEN
      RAISE EXCEPTION 'Team leads cannot move members across teams.';
    END IF;
    IF NEW.position NOT IN ('Co-Lead', 'Core Member', 'Member') THEN
      RAISE EXCEPTION 'Team leads cannot assign Panel or Lead positions.';
    END IF;
    RETURN NEW;
  END IF;

  -- Regular self-update: only profile fields may change
  IF lower(OLD.email) = public.current_user_email() THEN
    NEW.full_name := OLD.full_name;
    NEW.email := OLD.email;
    NEW.reg_number := OLD.reg_number;
    NEW.team_id := OLD.team_id;
    NEW.position := OLD.position;
    NEW.title := OLD.title;
    NEW.display_order := OLD.display_order;
    NEW.is_active := OLD.is_active;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized update to club_members.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_club_members_update ON public.club_members;
CREATE TRIGGER trg_guard_club_members_update
  BEFORE UPDATE ON public.club_members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_club_members_update();

-- 2. Server-side enforcement of registration capacity, deadline, and fee
CREATE OR REPLACE FUNCTION public.guard_registration_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_evt RECORD;
  v_participants INT;
  v_expected_fee INT;
BEGIN
  SELECT id, status, max_capacity, current_registrations, registration_deadline, is_registration_open, registration_fee
  INTO v_evt
  FROM public.events
  WHERE id = NEW.event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  IF v_evt.status <> 'published' OR NOT v_evt.is_registration_open THEN
    RAISE EXCEPTION 'Registration for this event is closed.';
  END IF;

  IF v_evt.registration_deadline IS NOT NULL AND now() > v_evt.registration_deadline THEN
    RAISE EXCEPTION 'Registration deadline has passed.';
  END IF;

  IF COALESCE(v_evt.current_registrations, 0) >= v_evt.max_capacity THEN
    RAISE EXCEPTION 'Maximum registration capacity reached.';
  END IF;

  v_participants := CASE WHEN NEW.reg_type = 'team' THEN GREATEST(2, COALESCE(NEW.team_size, 2)) ELSE 1 END;
  v_expected_fee := COALESCE(v_evt.registration_fee, 0) * v_participants;

  NEW.payment_amount := v_expected_fee;

  IF NOT public.is_super_admin() THEN
    IF v_expected_fee > 0 THEN
      NEW.payment_status := 'pending_verification';
      NEW.registration_status := 'pending_payment';
      NEW.confirmed_at := NULL;
      NEW.paid_at := NULL;
    ELSE
      NEW.payment_status := 'free';
      NEW.registration_status := 'confirmed';
      NEW.confirmed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_registration_insert ON public.registrations;
CREATE TRIGGER trg_guard_registration_insert
  BEFORE INSERT ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_registration_insert();

DROP POLICY IF EXISTS "registrations_public_insert" ON public.registrations;
CREATE POLICY "registrations_public_insert" ON public.registrations
  FOR INSERT WITH CHECK (
    payment_status IN ('free', 'pending', 'pending_verification')
    AND registration_status IN ('pending_payment', 'confirmed')
  );

-- 3. Prevent Team Leads from altering applicant identity/team fields on hiring_applications
CREATE OR REPLACE FUNCTION public.guard_hiring_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_team_lead() THEN
    NEW.full_name := OLD.full_name;
    NEW.registration_number := OLD.registration_number;
    NEW.email := OLD.email;
    NEW.phone := OLD.phone;
    NEW.primary_team_id := OLD.primary_team_id;
    NEW.secondary_team_id := OLD.secondary_team_id;
    NEW.submitted_at := OLD.submitted_at;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized update to hiring_applications.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_hiring_update ON public.hiring_applications;
CREATE TRIGGER trg_guard_hiring_update
  BEFORE UPDATE ON public.hiring_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_hiring_update();

-- 4. Prevent audit log actor spoofing
DROP POLICY IF EXISTS "logs_insert" ON public.activity_logs;
CREATE POLICY "logs_insert" ON public.activity_logs
  FOR INSERT WITH CHECK (
    (public.is_super_admin() OR public.is_team_lead())
    AND lower(actor_email) = public.current_user_email()
    AND actor_role = public.current_rbac_role()
  );

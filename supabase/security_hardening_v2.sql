-- ============================================================================
-- DSC VIT Bhopal — Supabase Security Hardening v2 (Idempotent Migration)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- ============================================================================

-- 1. Block reviewer_notes / interview_notes / promoted_member_id injection on public hiring inserts
DROP POLICY IF EXISTS "hiring_public_insert" ON public.hiring_applications;
CREATE POLICY "hiring_public_insert" ON public.hiring_applications
  FOR INSERT WITH CHECK (
    status = 'applied'
    AND evaluation_score IS NULL
    AND reviewer_notes IS NULL
    AND interview_notes IS NULL
    AND promoted_member_id IS NULL
  );

-- 2. Prevent duplicate registrations per email per event & prevent UPI UTR replay
CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_unique_email_per_event
  ON public.registrations (event_id, lower(email))
  WHERE registration_status <> 'cancelled';

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_unique_utr_per_event
  ON public.registrations (event_id, upper(payment_utr))
  WHERE payment_utr IS NOT NULL AND btrim(payment_utr) <> '';

-- 3. Lock system-managed columns on draft event updates by Team Leads
CREATE OR REPLACE FUNCTION public.guard_events_update()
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
    NEW.team_id := OLD.team_id;
    NEW.current_registrations := OLD.current_registrations;
    NEW.published_at := OLD.published_at;
    NEW.archived_at := OLD.archived_at;
    NEW.created_by_email := OLD.created_by_email;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized update to events.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_events_update ON public.events;
CREATE TRIGGER trg_guard_events_update
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_events_update();

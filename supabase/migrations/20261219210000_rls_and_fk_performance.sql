-- Performance: RLS initplan fix + covering indexes for foreign keys.
-- Behaviour is unchanged: every policy keeps the same roles, command and logic.
--
-- 1. Wrap auth.uid() / auth.role() in a sub-select so Postgres evaluates them
--    once per query instead of once per row (Supabase lint 0003 auth_rls_initplan).
DO $$
DECLARE
  p record;
  new_qual text;
  new_check text;
  stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (qual ~ 'auth\.(uid|role)\(\)' OR with_check ~ 'auth\.(uid|role)\(\)')
  LOOP
    new_qual := p.qual;
    new_check := p.with_check;
    -- Skip any expression that is already wrapped.
    IF new_qual IS NOT NULL AND new_qual !~ 'SELECT auth\.(uid|role)\(\)' THEN
      new_qual := regexp_replace(new_qual, 'auth\.(uid|role)\(\)', '(SELECT auth.\1())', 'g');
    END IF;
    IF new_check IS NOT NULL AND new_check !~ 'SELECT auth\.(uid|role)\(\)' THEN
      new_check := regexp_replace(new_check, 'auth\.(uid|role)\(\)', '(SELECT auth.\1())', 'g');
    END IF;

    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    IF new_qual IS NOT NULL THEN
      stmt := stmt || format(' USING (%s)', new_qual);
    END IF;
    IF new_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK (%s)', new_check);
    END IF;
    EXECUTE stmt;
  END LOOP;
END
$$;

-- 2. Covering indexes for foreign keys (Supabase lint 0001 unindexed_foreign_keys).
CREATE INDEX IF NOT EXISTS boat_checkins_user_id_idx ON public.boat_checkins (user_id);
CREATE INDEX IF NOT EXISTS boat_invites_boat_id_idx ON public.boat_invites (boat_id);
CREATE INDEX IF NOT EXISTS boat_invites_created_by_idx ON public.boat_invites (created_by);
CREATE INDEX IF NOT EXISTS boat_invites_used_by_idx ON public.boat_invites (used_by);
CREATE INDEX IF NOT EXISTS boat_members_invited_by_idx ON public.boat_members (invited_by);
CREATE INDEX IF NOT EXISTS boat_members_user_id_idx ON public.boat_members (user_id);
CREATE INDEX IF NOT EXISTS chat_errors_boat_id_idx ON public.chat_errors (boat_id);
CREATE INDEX IF NOT EXISTS chat_errors_user_id_idx ON public.chat_errors (user_id);
CREATE INDEX IF NOT EXISTS component_overdue_notifications_component_id_idx ON public.component_overdue_notifications (component_id);
CREATE INDEX IF NOT EXISTS inventory_purchase_drafts_boat_id_idx ON public.inventory_purchase_drafts (boat_id);
CREATE INDEX IF NOT EXISTS inventory_purchase_drafts_user_id_idx ON public.inventory_purchase_drafts (user_id);
CREATE INDEX IF NOT EXISTS maintenance_drafts_boat_id_idx ON public.maintenance_drafts (boat_id);
CREATE INDEX IF NOT EXISTS maintenance_drafts_user_id_idx ON public.maintenance_drafts (user_id);
CREATE INDEX IF NOT EXISTS maintenance_events_system_id_idx ON public.maintenance_events (system_id);
CREATE INDEX IF NOT EXISTS maintenance_watch_items_boat_id_idx ON public.maintenance_watch_items (boat_id);
CREATE INDEX IF NOT EXISTS maintenance_watch_items_component_id_idx ON public.maintenance_watch_items (component_id);
CREATE INDEX IF NOT EXISTS maintenance_watch_items_resolved_event_idx ON public.maintenance_watch_items (resolved_maintenance_event_id);
CREATE INDEX IF NOT EXISTS maintenance_watch_items_user_id_idx ON public.maintenance_watch_items (user_id);
CREATE INDEX IF NOT EXISTS trip_drafts_boat_id_idx ON public.trip_drafts (boat_id);
CREATE INDEX IF NOT EXISTS trip_drafts_user_id_idx ON public.trip_drafts (user_id);
CREATE INDEX IF NOT EXISTS watch_item_drafts_boat_id_idx ON public.watch_item_drafts (boat_id);
CREATE INDEX IF NOT EXISTS watch_item_drafts_user_id_idx ON public.watch_item_drafts (user_id);

-- Security fixes from the December 2026 security check.

-- 1. delete_boat_cascade: trust auth.uid(), not the passed-in user id.
CREATE OR REPLACE FUNCTION public.delete_boat_cascade(p_boat_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.boats WHERE id = p_boat_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Boat not found or permission denied';
  END IF;

  DELETE FROM public.maintenance_events WHERE boat_id = p_boat_id;
  DELETE FROM public.components        WHERE boat_id = p_boat_id;
  DELETE FROM public.systems           WHERE boat_id = p_boat_id;
  DELETE FROM public.trips             WHERE boat_id = p_boat_id;
  DELETE FROM public.inventory_items   WHERE boat_id = p_boat_id;
  DELETE FROM public.boats             WHERE id = p_boat_id AND user_id = v_uid;
END;
$function$;

-- 5. adjust_inventory_stock: caller must own or be a member of the item's boat.
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(p_inventory_item_id uuid, p_transaction_type text, p_quantity_delta numeric, p_notes text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_stored_delta numeric;
  v_boat_id uuid;
  v_user_id uuid;
BEGIN
  SELECT boat_id, user_id INTO v_boat_id, v_user_id
    FROM public.inventory_items WHERE id = p_inventory_item_id;

  IF v_boat_id IS NULL OR auth.uid() IS NULL OR NOT public.can_access_boat(v_boat_id) THEN
    RAISE EXCEPTION 'Item not found or permission denied';
  END IF;

  IF p_transaction_type = 'consume' THEN
    v_stored_delta := -abs(p_quantity_delta);
    UPDATE public.inventory_items
      SET quantity = GREATEST(0, quantity + v_stored_delta)
      WHERE id = p_inventory_item_id;
  ELSIF p_transaction_type = 'add' THEN
    v_stored_delta := abs(p_quantity_delta);
    UPDATE public.inventory_items
      SET quantity = quantity + v_stored_delta
      WHERE id = p_inventory_item_id;
  ELSIF p_transaction_type IN ('correct', 'adjust') THEN
    v_stored_delta := p_quantity_delta;
    UPDATE public.inventory_items
      SET quantity = quantity + v_stored_delta
      WHERE id = p_inventory_item_id;
  ELSE
    RAISE EXCEPTION 'Invalid transaction_type: %', p_transaction_type;
  END IF;

  INSERT INTO public.inventory_transactions
    (inventory_item_id, transaction_type, quantity_delta, notes, boat_id, user_id)
  VALUES
    (p_inventory_item_id, p_transaction_type, v_stored_delta, p_notes, v_boat_id, v_user_id);
END;
$function$;

-- Fixed search_path on the remaining flagged functions.
ALTER FUNCTION public.can_access_boat(uuid) SET search_path = public;
ALTER FUNCTION public.is_boat_member(uuid) SET search_path = public;
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname IN ('get_activity_feed', 'update_subscriptions_updated_at')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', r.sig);
  END LOOP;
END $$;

-- 3 + revokes: no SECURITY DEFINER function in public is callable without signing in.
-- Internal-only functions are not callable by signed-in users either.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    IF r.proname IN ('trigger_notifications', 'rls_auto_enable', 'handle_new_user_subscription') THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', r.sig);
    END IF;
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

-- 4. Invites: owner-only read and update; lookup by exact code through a function.
DROP POLICY IF EXISTS boat_invites_select_by_code ON public.boat_invites;
DROP POLICY IF EXISTS boat_invites_update ON public.boat_invites;
CREATE POLICY boat_invites_update ON public.boat_invites FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.boats b WHERE b.id = boat_invites.boat_id AND b.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.boats b WHERE b.id = boat_invites.boat_id AND b.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.get_invite_by_code(p_code text)
RETURNS TABLE (id uuid, boat_id uuid, boat_name text, used_at timestamptz, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT i.id, i.boat_id, b.name, i.used_at, i.expires_at
  FROM public.boat_invites i
  JOIN public.boats b ON b.id = i.boat_id
  WHERE auth.uid() IS NOT NULL AND i.code = p_code
  LIMIT 1;
$function$;
REVOKE EXECUTE ON FUNCTION public.get_invite_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_invite_by_code(text) TO authenticated, service_role;

-- 7. Rows can only be written into boats the user owns or is a member of.
DROP POLICY IF EXISTS "Users access own trips" ON public.trips;

DROP POLICY IF EXISTS trips_insert_own ON public.trips;
CREATE POLICY trips_insert_own ON public.trips FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS trips_update_own ON public.trips;
CREATE POLICY trips_update_own ON public.trips FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS components_insert_own ON public.components;
CREATE POLICY components_insert_own ON public.components FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS components_update_own ON public.components;
CREATE POLICY components_update_own ON public.components FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS systems_insert_own ON public.systems;
CREATE POLICY systems_insert_own ON public.systems FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS systems_update_own ON public.systems;
CREATE POLICY systems_update_own ON public.systems FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS "inventory insert own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory update own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory select own" ON public.inventory_items;
DROP POLICY IF EXISTS "inventory delete own" ON public.inventory_items;
DROP POLICY IF EXISTS inventory_items_insert_own ON public.inventory_items;
CREATE POLICY inventory_items_insert_own ON public.inventory_items FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS inventory_items_update_own ON public.inventory_items;
CREATE POLICY inventory_items_update_own ON public.inventory_items FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS me_insert_own ON public.maintenance_events;
CREATE POLICY me_insert_own ON public.maintenance_events FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS "Users can update own maintenance events" ON public.maintenance_events;
CREATE POLICY "Users can update own maintenance events" ON public.maintenance_events FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS "Users can delete their own maintenance events" ON public.maintenance_events;

-- 2. Public buckets serve files by URL without these; they only allowed listing.
DROP POLICY IF EXISTS "Boat images are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Maintenance photos are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Public read inventory photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read maintenance photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read watch item photos" ON storage.objects;
DROP POLICY IF EXISTS "Trip photos are publicly readable" ON storage.objects;

-- Owners can still read (and so upsert) their own files.
CREATE POLICY "Users can read own boat images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'boat-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users can read own trip photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'trip-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

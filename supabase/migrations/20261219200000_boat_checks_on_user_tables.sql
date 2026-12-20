-- Re-check 19 Dec 2026: rows that name a boat must name one the user can access.

DROP POLICY IF EXISTS "Users manage own watch items" ON public.maintenance_watch_items;
CREATE POLICY "Users manage own watch items" ON public.maintenance_watch_items FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS "users own their checkins" ON public.boat_checkins;
CREATE POLICY "users own their checkins" ON public.boat_checkins FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS inventory_transactions_insert_own ON public.inventory_transactions;
CREATE POLICY inventory_transactions_insert_own ON public.inventory_transactions FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));
DROP POLICY IF EXISTS inventory_transactions_update_own ON public.inventory_transactions;
CREATE POLICY inventory_transactions_update_own ON public.inventory_transactions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.can_access_boat(boat_id));

DROP POLICY IF EXISTS "Users can insert own drafts" ON public.maintenance_drafts;
CREATE POLICY "Users can insert own drafts" ON public.maintenance_drafts FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (boat_id IS NULL OR public.can_access_boat(boat_id)));
DROP POLICY IF EXISTS "Users can update own drafts" ON public.maintenance_drafts;
CREATE POLICY "Users can update own drafts" ON public.maintenance_drafts FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND (boat_id IS NULL OR public.can_access_boat(boat_id)));

DROP POLICY IF EXISTS "Users can insert own trip drafts" ON public.trip_drafts;
CREATE POLICY "Users can insert own trip drafts" ON public.trip_drafts FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (boat_id IS NULL OR public.can_access_boat(boat_id)));
DROP POLICY IF EXISTS "Users can update own trip drafts" ON public.trip_drafts;
CREATE POLICY "Users can update own trip drafts" ON public.trip_drafts FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND (boat_id IS NULL OR public.can_access_boat(boat_id)));

DROP POLICY IF EXISTS "Users can update own purchase drafts" ON public.inventory_purchase_drafts;
CREATE POLICY "Users can update own purchase drafts" ON public.inventory_purchase_drafts FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND (boat_id IS NULL OR public.can_access_boat(boat_id)));

DROP POLICY IF EXISTS "Users can manage their own watch item drafts" ON public.watch_item_drafts;
CREATE POLICY "Users can manage their own watch item drafts" ON public.watch_item_drafts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND (boat_id IS NULL OR public.can_access_boat(boat_id)));

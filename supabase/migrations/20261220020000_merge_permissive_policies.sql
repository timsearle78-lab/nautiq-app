-- Merge overlapping access rules (Supabase lint 0006 multiple_permissive_policies).
-- Each table/action had an "own" rule and a "members" rule; Postgres ran both on
-- every row. They are replaced by one rule that is exactly "members OR own", so
-- who can see or change what is unchanged:
--   * owner and crew (boat members) can read, add, edit and delete components,
--     systems, trips and inventory, and read/add maintenance records
--   * a row's creator keeps the same rights to their own rows as before
--   * boats: only the owner or crew can see a boat (rename/delete stay owner-only,
--     their policies are untouched)
begin;

drop policy if exists boats_select_members on public.boats;
drop policy if exists boats_select_own on public.boats;
create policy boats_select on public.boats for select to public
  using (is_boat_member(id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists components_select_members on public.components;
drop policy if exists components_select_own on public.components;
create policy components_select on public.components for select to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists components_insert_members on public.components;
drop policy if exists components_insert_own on public.components;
create policy components_insert on public.components for insert to public
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists components_update_members on public.components;
drop policy if exists components_update_own on public.components;
create policy components_update on public.components for update to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id))
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists components_delete_members on public.components;
drop policy if exists components_delete_own on public.components;
create policy components_delete on public.components for delete to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists inventory_items_select_members on public.inventory_items;
drop policy if exists inventory_items_select_own on public.inventory_items;
create policy inventory_items_select on public.inventory_items for select to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists inventory_items_insert_members on public.inventory_items;
drop policy if exists inventory_items_insert_own on public.inventory_items;
create policy inventory_items_insert on public.inventory_items for insert to public
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists inventory_items_update_members on public.inventory_items;
drop policy if exists inventory_items_update_own on public.inventory_items;
create policy inventory_items_update on public.inventory_items for update to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id))
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists inventory_items_delete_members on public.inventory_items;
drop policy if exists inventory_items_delete_own on public.inventory_items;
create policy inventory_items_delete on public.inventory_items for delete to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists systems_select_members on public.systems;
drop policy if exists systems_select_own on public.systems;
create policy systems_select on public.systems for select to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists systems_insert_members on public.systems;
drop policy if exists systems_insert_own on public.systems;
create policy systems_insert on public.systems for insert to public
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists systems_update_members on public.systems;
drop policy if exists systems_update_own on public.systems;
create policy systems_update on public.systems for update to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id))
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists systems_delete_members on public.systems;
drop policy if exists systems_delete_own on public.systems;
create policy systems_delete on public.systems for delete to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists trips_select_members on public.trips;
drop policy if exists trips_select_own on public.trips;
create policy trips_select on public.trips for select to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists trips_insert_members on public.trips;
drop policy if exists trips_insert_own on public.trips;
create policy trips_insert on public.trips for insert to public
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists trips_update_members on public.trips;
drop policy if exists trips_update_own on public.trips;
create policy trips_update on public.trips for update to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id))
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

drop policy if exists trips_delete_members on public.trips;
drop policy if exists trips_delete_own on public.trips;
create policy trips_delete on public.trips for delete to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists maintenance_events_select_members on public.maintenance_events;
drop policy if exists me_select_own on public.maintenance_events;
create policy maintenance_events_select on public.maintenance_events for select to public
  using (is_boat_member(boat_id) OR (( SELECT auth.uid() AS uid) = user_id));

drop policy if exists maintenance_events_insert_members on public.maintenance_events;
drop policy if exists me_insert_own on public.maintenance_events;
create policy maintenance_events_insert on public.maintenance_events for insert to public
  with check (is_boat_member(boat_id) OR ((( SELECT auth.uid() AS uid) = user_id) AND can_access_boat(boat_id)));

commit;

-- People on board (POB) count for each trip. Crew names already live in trips.crew.
alter table public.trips
  add column if not exists pob integer check (pob is null or (pob >= 0 and pob <= 999));

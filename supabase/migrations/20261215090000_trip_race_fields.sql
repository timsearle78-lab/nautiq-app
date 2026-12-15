-- Races sent from the NautIQ-Race app: who sailed, how far, the track and
-- the race result. All optional, so existing trips are unaffected.
alter table public.trips
  add column if not exists crew text[] not null default '{}'::text[],
  add column if not exists distance_nm numeric check (distance_nm is null or distance_nm >= 0),
  add column if not exists track jsonb,
  add column if not exists race jsonb;

comment on column public.trips.track is 'Simplified GPS track as [[lat, lon], ...] (from NautIQ-Race)';
comment on column public.trips.race is 'Race result from NautIQ-Race: club, course, division, elapsed/corrected seconds, legs';

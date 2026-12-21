-- Coming up timeline on Home can be turned off in Settings -> Appearance.
alter table public.user_settings
  add column if not exists hide_coming_up boolean not null default false;

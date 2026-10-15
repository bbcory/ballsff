create table public.nfl_ngs_season (
  player_id uuid not null,
  season int not null,
  position text,
  team text,
  targets int,
  avg_separation numeric,
  avg_cushion numeric,
  yac_over_expected numeric,
  rush_attempts int,
  ryoe_per_att numeric,
  pass_attempts int,
  time_to_throw numeric,
  aggressiveness numeric,
  cpoe numeric,
  updated_at timestamptz not null default now(),
  primary key (player_id, season)
);
alter table public.nfl_ngs_season enable row level security;
grant select on public.nfl_ngs_season to authenticated;
grant all on public.nfl_ngs_season to service_role;
create policy "Signed-in users read NGS" on public.nfl_ngs_season for select to authenticated using (true);
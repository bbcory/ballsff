alter table public.game_plays add column if not exists source text not null default 'espn';
create index if not exists game_plays_source_idx on public.game_plays (sport, external_game_id, source);
create table public.lab_teams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  provider text not null check (provider in ('sleeper','espn','manual','app')),
  external_id text not null default '',
  name text not null default 'My team',
  my_team_id text,
  settings jsonb not null default '{}'::jsonb,
  snapshot jsonb,
  refreshed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider, external_id)
);
grant select, insert, update, delete on public.lab_teams to authenticated;
grant all on public.lab_teams to service_role;
alter table public.lab_teams enable row level security;
create policy "own lab teams" on public.lab_teams for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.lab_saved_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  lab_team_key text not null default '',
  label text not null default '',
  give jsonb not null default '[]'::jsonb,
  get jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.lab_saved_trades to authenticated;
grant all on public.lab_saved_trades to service_role;
alter table public.lab_saved_trades enable row level security;
create policy "own lab trades" on public.lab_saved_trades for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.lab_polls (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  kind text not null check (kind in ('start','trade')),
  question text not null,
  options jsonb not null default '[]'::jsonb,
  closes_at timestamptz not null default (now() + interval '2 days'),
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.lab_polls to authenticated;
grant all on public.lab_polls to service_role;
alter table public.lab_polls enable row level security;
create policy "owner or friends read polls" on public.lab_polls for select to authenticated
  using (auth.uid() = owner_id or public.are_friends(auth.uid(), owner_id));
create policy "owner creates polls" on public.lab_polls for insert to authenticated
  with check (auth.uid() = owner_id);
create policy "owner deletes polls" on public.lab_polls for delete to authenticated
  using (auth.uid() = owner_id);

create table public.lab_poll_votes (
  poll_id uuid not null references public.lab_polls(id) on delete cascade,
  user_id uuid not null,
  option_index int not null check (option_index between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
grant select, insert, update, delete on public.lab_poll_votes to authenticated;
grant all on public.lab_poll_votes to service_role;
alter table public.lab_poll_votes enable row level security;
create policy "see votes on visible polls" on public.lab_poll_votes for select to authenticated
  using (exists (select 1 from public.lab_polls p where p.id = poll_id
    and (p.owner_id = auth.uid() or public.are_friends(auth.uid(), p.owner_id))));
create policy "friends vote on open polls" on public.lab_poll_votes for insert to authenticated
  with check (auth.uid() = user_id and exists (select 1 from public.lab_polls p where p.id = poll_id
    and p.closes_at > now() and public.are_friends(auth.uid(), p.owner_id)));
create policy "change own vote" on public.lab_poll_votes for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "remove own vote" on public.lab_poll_votes for delete to authenticated
  using (auth.uid() = user_id);

create table public.lab_trending (
  day date not null default current_date,
  kind text not null check (kind in ('player','trade','question')),
  key text not null,
  label text not null default '',
  hits int not null default 1,
  primary key (day, kind, key)
);
grant select on public.lab_trending to authenticated;
grant all on public.lab_trending to service_role;
alter table public.lab_trending enable row level security;
create policy "signed-in read trending" on public.lab_trending for select to authenticated using (true);

create or replace function public.lab_bump_trending(_kind text, _key text, _label text)
returns void language sql security definer set search_path = public as $$
  insert into public.lab_trending(day, kind, key, label, hits)
  values (current_date, _kind, left(_key, 120), left(_label, 160), 1)
  on conflict (day, kind, key) do update set hits = lab_trending.hits + 1, label = excluded.label;
$$;
revoke all on function public.lab_bump_trending(text,text,text) from public, anon;
grant execute on function public.lab_bump_trending(text,text,text) to service_role;
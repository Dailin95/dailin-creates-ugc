-- Los números de la cuenta (/centro/resultados): una fila por cada vez que Dailin trae sus estadísticas.
create table if not exists public.account_stats (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  platform text not null default 'Instagram',
  taken_on date not null,
  days integer not null default 30 check (days > 0),
  followers integer check (followers >= 0),
  new_followers integer,
  views integer check (views >= 0),
  viewers integer check (viewers >= 0),
  reels integer check (reels >= 0),
  posts integer check (posts >= 0),
  stories integer check (stories >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, platform, taken_on)
);
alter table public.account_stats enable row level security;
create policy account_stats_own on public.account_stats for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.account_stats from anon;
grant select, insert, update, delete on public.account_stats to authenticated;

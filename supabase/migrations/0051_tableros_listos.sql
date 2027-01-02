-- Tableros de tomas ya armados (con sus fotos) que esperan a que Dailin abra el Tablero.
-- La app los une con los suyos, sube las fotos a su espacio privado y borra la fila. Las fotos son solo de guía: nunca van al repositorio.
create table if not exists public.shot_drops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  boards jsonb not null,
  retire text[] not null default '{}',
  pics jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists shot_drops_owner on public.shot_drops(owner_id);
alter table public.shot_drops enable row level security;
create policy shot_drops_own on public.shot_drops for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.shot_drops from anon;
grant select, insert, update, delete on public.shot_drops to authenticated;

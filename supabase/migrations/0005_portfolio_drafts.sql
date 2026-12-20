-- Borrador privado del portafolio: solo la dueña lo ve. La versión pública vive en portfolio_settings.
create table if not exists public.portfolio_drafts (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_drafts enable row level security;

drop policy if exists portfolio_drafts_owner on public.portfolio_drafts;
create policy portfolio_drafts_owner on public.portfolio_drafts
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

alter table public.portfolio_settings add column if not exists published_at timestamptz;

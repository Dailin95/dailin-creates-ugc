-- Mi ADN visual (/centro/adn): la guía de estilo de Dailin, con sus fotos de referencia.
-- Las fotos son de otras personas y solo sirven de guía: viven aquí, privadas, nunca en el repositorio ni en el portafolio.
create table if not exists public.visual_dna (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  done text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.visual_dna enable row level security;
create policy visual_dna_own on public.visual_dna for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.visual_dna from anon;
grant select, insert, update, delete on public.visual_dna to authenticated;

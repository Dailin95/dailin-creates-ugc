-- Carruseles que prepara el agente semanal a partir de lo ya grabado. Dailin los abre con su estilo en la app.
create table if not exists public.carousel_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  piece_id uuid references public.studio_pieces (id) on delete set null,
  week date not null default current_date,
  title text not null,
  topic text,
  script text not null, -- un bloque por diapositiva, separados por una línea en blanco: portada, puntos, cierre
  caption text,
  sources text,
  status text not null default 'new' check (status in ('new', 'done', 'discarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists carousel_drafts_owner_status on public.carousel_drafts (owner_id, status, week desc);
create index if not exists carousel_drafts_piece on public.carousel_drafts (piece_id);

alter table public.carousel_drafts enable row level security;
drop policy if exists carousel_drafts_select on public.carousel_drafts;
drop policy if exists carousel_drafts_insert on public.carousel_drafts;
drop policy if exists carousel_drafts_update on public.carousel_drafts;
drop policy if exists carousel_drafts_delete on public.carousel_drafts;
create policy carousel_drafts_select on public.carousel_drafts for select to authenticated using (owner_id = (select auth.uid()));
create policy carousel_drafts_insert on public.carousel_drafts for insert to authenticated with check (owner_id = (select auth.uid()));
create policy carousel_drafts_update on public.carousel_drafts for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy carousel_drafts_delete on public.carousel_drafts for delete to authenticated using (owner_id = (select auth.uid()));

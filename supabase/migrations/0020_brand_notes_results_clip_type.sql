-- «Mi marca»: lo que las agentes leen antes de escribir. Solo lo que Dailin escribe.
create table if not exists public.brand_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  section text not null check (section in ('historia', 'meta', 'frase', 'gusto', 'limite')),
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists brand_notes_owner on public.brand_notes (owner_id, section, created_at);

-- «Resultados»: números reales de cada video publicado (a mano hasta conectar las redes).
create table if not exists public.video_results (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  url text,
  platform text not null default 'Instagram',
  posted_on date,
  views integer not null default 0 check (views >= 0),
  likes integer check (likes >= 0),
  comments integer check (comments >= 0),
  saves integer check (saves >= 0),
  shares integer check (shares >= 0),
  next_step text,          -- lo escribe el equipo en su turno
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_results_owner on public.video_results (owner_id, views desc);

-- Tipo de clip elegido a mano. Si está vacío, la app lo deduce (lib/cliptype.ts).
alter table public.media_assets add column if not exists clip_type text;
alter table public.media_assets drop constraint if exists media_assets_clip_type_check;
alter table public.media_assets add constraint media_assets_clip_type_check check (clip_type in ('hablando', 'broll', 'pantalla', 'producto', 'foto'));

alter table public.brand_notes enable row level security;
alter table public.video_results enable row level security;
do $$
declare t text;
begin
  foreach t in array array['brand_notes', 'video_results'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format('drop policy if exists %1$s_update on public.%1$s', t);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

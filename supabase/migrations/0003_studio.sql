-- Studio: series, piezas de contenido (con etapas) y escenas con imagen.
-- Ya aplicada en Supabase como "0003_studio". Incluye RLS y bucket privado "studio".
create table if not exists public.studio_series (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'ugc' check (kind in ('ugc','ai_series','social')),
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_pieces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  series_id uuid references public.studio_series(id) on delete set null,
  episode int,
  title text not null,
  hook text,
  script text,
  scenes text,
  resource text,
  format text,
  platform text,
  duration text,
  status text not null default 'idea' check (status in ('idea','script','shoot','edit','ready','published')),
  notes text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_scenes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  piece_id uuid not null references public.studio_pieces(id) on delete cascade,
  scene_key text not null,
  title text,
  sort_order int not null default 0,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, scene_key)
);

create index if not exists studio_pieces_series_idx on public.studio_pieces (owner_id, series_id, sort_order);
create index if not exists studio_scenes_piece_idx on public.studio_scenes (owner_id, piece_id, sort_order);

do $$ declare t text; begin
  foreach t in array array['studio_series','studio_pieces','studio_scenes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_owner', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t||'_owner', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public) values ('studio','studio', false) on conflict (id) do nothing;
drop policy if exists studio_files_owner on storage.objects;
create policy studio_files_owner on storage.objects for all to authenticated
  using (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text);

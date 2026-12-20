-- Biblioteca de material: los archivos pesados viven en Google Drive (cuenta UGC);
-- aquí solo guardamos metadatos. Un solo dueño, RLS igual que el resto.

alter table public.media_assets
  add column if not exists project_name text,
  add column if not exists title text,
  add column if not exists drive_web_link text,
  add column if not exists thumbnail text,           -- miniatura jpeg pequeña (data URL)
  add column if not exists transcript jsonb,         -- se llena en el paso de subtítulos
  add column if not exists notes text,
  add column if not exists shot_at timestamptz;      -- fecha real de grabación

create index if not exists media_assets_project_idx on public.media_assets (owner_id, project_name, shot_at desc);

create table if not exists public.drive_folders (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null,                                 -- 'root', 'material', 'material/<proyecto>'
  drive_id text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, key)
);

alter table public.drive_folders enable row level security;
drop policy if exists drive_folders_owner on public.drive_folders;
create policy drive_folders_owner on public.drive_folders
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

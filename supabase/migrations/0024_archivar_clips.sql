-- Archivar un proyecto de la Biblioteca: se guarda aparte, no se borra nada (ni aquí ni en Drive). Ya aplicada en Supabase.
alter table public.media_assets add column if not exists archived_at timestamptz;

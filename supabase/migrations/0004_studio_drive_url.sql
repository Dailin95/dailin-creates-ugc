-- Enlace a la carpeta de Drive de cada pieza (episodio).
-- Los enlaces reales se cargan en Supabase, no en el repo.
alter table public.studio_pieces add column if not exists drive_url text;

-- Muestras del portafolio: archivo en el bucket público `portfolio` (ruta <uid>/portfolio/<archivo>)
alter table public.portfolio_items
  add column if not exists media_path text,
  add column if not exists media_kind text check (media_kind in ('video','image'));

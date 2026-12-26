-- Media kit con enlace público (/media-kit). Nace oculto: solo se ve el que Dailin publica desde el Centro.
-- La tabla ya tiene RLS y la política de la dueña (0001); aquí solo se suma la lectura pública de lo publicado.
alter table public.media_kits add column if not exists is_published boolean not null default false;

drop policy if exists media_kits_public_read on public.media_kits;
create policy media_kits_public_read on public.media_kits
  for select to anon using (is_published = true);

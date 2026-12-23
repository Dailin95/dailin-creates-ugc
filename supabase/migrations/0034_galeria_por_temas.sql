-- Galería por temas: a qué tema pertenece cada clip (Naturaleza, Zoo, Viajes…). Vacío = por ordenar.
-- La tabla ya tiene RLS y políticas por dueña; la columna nueva queda cubierta por ellas.
alter table public.media_assets add column if not exists theme text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'media_assets_theme_len') then
    alter table public.media_assets add constraint media_assets_theme_len check (theme is null or char_length(theme) between 1 and 40);
  end if;
end $$;

-- Título en inglés de cada muestra del portafolio. Vacío = se muestra el título en español.
-- En fotos de colección guarda solo la toma («Colección — toma»). La tabla ya tiene RLS y sus políticas cubren la columna.
alter table public.portfolio_items add column if not exists title_en text;

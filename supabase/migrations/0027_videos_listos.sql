-- Videos terminados en Montaje: se guardan en Drive y quedan conectados a su pieza.
alter table public.media_assets add column if not exists is_final boolean not null default false;
alter table public.studio_pieces add column if not exists final_asset_id uuid references public.media_assets (id) on delete set null;
create index if not exists media_assets_final_idx on public.media_assets (owner_id, project_name) where is_final;
-- Ambas tablas ya tienen RLS por owner_id; las columnas nuevas quedan cubiertas por esas políticas.

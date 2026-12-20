-- Producción de escenas de Series IA con Higgsfield: texto de voz, prompts, estado y clip generado.
-- La tabla studio_scenes ya tiene RLS y políticas por owner_id; las columnas nuevas quedan cubiertas.
alter table public.studio_scenes
  add column if not exists vo text,
  add column if not exists lip_sync boolean not null default false,
  add column if not exists image_prompt text,
  add column if not exists video_prompt text,
  add column if not exists clip_path text,
  add column if not exists clip_ok boolean not null default false;
alter table public.studio_scenes enable row level security;

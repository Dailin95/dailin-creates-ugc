-- Token de renovación de Google Drive. Solo lo lee/escribe la Edge Function con service role.
-- RLS activo y SIN políticas: el navegador nunca puede leer este token.
create table if not exists public.drive_tokens (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
alter table public.drive_tokens enable row level security;
revoke all on public.drive_tokens from anon, authenticated;

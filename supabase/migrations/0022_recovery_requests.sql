-- Pedidos de código para recuperar la contraseña. Solo sirve para limitar cuántos correos salen.
-- La usa únicamente la Edge Function «recover» (service role): RLS activado y sin acceso para nadie más.
create table if not exists public.recovery_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.recovery_requests enable row level security;
revoke all on public.recovery_requests from anon, authenticated;

-- Llave interna para que el cron llame a la Edge Function "inquiry". Solo service role / postgres.
create table if not exists public.app_tokens (
  name text primary key,
  token text not null,
  created_at timestamptz not null default now()
);
alter table public.app_tokens enable row level security;
revoke all on public.app_tokens from anon, authenticated;
insert into public.app_tokens(name, token)
values ('cron', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

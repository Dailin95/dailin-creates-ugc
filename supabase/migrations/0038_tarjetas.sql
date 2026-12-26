-- Card Studio: precio de la tienda y pedidos. El público no toca estas tablas: entra por la Edge Function "tarjetas".
create table if not exists public.card_shop (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  price_cents integer not null default 799 check (price_cents between 100 and 99900),
  is_open boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.card_shop enable row level security;
drop policy if exists card_shop_owner on public.card_shop;
create policy card_shop_owner on public.card_shop for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create table if not exists public.card_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','off','erased')),
  occ text not null,
  title text not null default '',
  lang text not null default 'es',
  files text[] not null default '{}',
  email text,
  amount_cents integer not null default 0,
  currency text not null default 'USD',
  is_free boolean not null default false,
  session_id text unique,
  ip_hash text,
  paid_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists card_orders_owner_created on public.card_orders (owner_id, created_at desc);
create index if not exists card_orders_ip on public.card_orders (ip_hash, created_at) where ip_hash is not null;
alter table public.card_orders enable row level security;
-- Dailin solo lee; los cambios (pago, reenvío, apagar, borrar) los hace la función.
drop policy if exists card_orders_owner_select on public.card_orders;
create policy card_orders_owner_select on public.card_orders for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.card_shop, public.card_orders from anon;
revoke insert, update, delete, truncate on public.card_orders from authenticated;

-- La tienda empieza cerrada.
insert into public.card_shop (owner_id) select id from auth.users limit 1 on conflict do nothing;

-- Cada día se borran las tarjetas que nadie pagó (con sus fotos).
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('limpiar-tarjetas') where exists (select 1 from cron.job where jobname = 'limpiar-tarjetas');
    perform cron.schedule('limpiar-tarjetas', '20 9 * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/tarjetas',
      body := jsonb_build_object('action', 'purge', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )$job$);
  end if;
end $do$;

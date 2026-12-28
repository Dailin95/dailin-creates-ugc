-- «Mi Centro» para vender (/mi-centro/). Aquí vive solo la venta: pedidos, precio y correos.
-- Las compradoras NO tienen cuenta en esta base: usan otro proyecto con sus propios datos (carpeta `venta/`).
create table if not exists public.center_shop (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  price_cents integer not null default 2799 check (price_cents between 100 and 100000),
  is_open boolean not null default false,
  follow boolean not null default false,
  address text not null default '' check (char_length(address) <= 200),
  updated_at timestamptz not null default now()
);
create table if not exists public.center_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'off')),
  email text not null,
  name text not null default '',
  news boolean not null default false,
  is_free boolean not null default false,
  amount_cents integer not null default 0,
  currency text not null default 'USD',
  session_id text,
  ip_hash text,
  paid_at timestamptz,
  account_at timestamptz,
  emailed_at timestamptz,
  steps integer not null default 0 check (steps between 0 and 3),
  created_at timestamptz not null default now()
);
create index if not exists center_orders_owner on public.center_orders (owner_id, created_at desc);
create index if not exists center_orders_email on public.center_orders (email);
-- Pedidos de código para entrar: solo huellas, para poner un tope de correos.
create table if not exists public.center_asks (
  id bigint generated always as identity primary key,
  who text not null,
  ip text not null,
  created_at timestamptz not null default now()
);
alter table public.center_shop enable row level security;
alter table public.center_orders enable row level security;
alter table public.center_asks enable row level security;
revoke all on public.center_shop, public.center_orders, public.center_asks from anon, authenticated;
grant select on public.center_shop to authenticated;
grant update (price_cents, is_open, follow, address, updated_at) on public.center_shop to authenticated;
grant select (id, owner_id, status, email, name, news, is_free, amount_cents, currency, paid_at, account_at, emailed_at, steps, created_at) on public.center_orders to authenticated;
drop policy if exists center_shop_read on public.center_shop;
create policy center_shop_read on public.center_shop for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists center_shop_change on public.center_shop;
create policy center_shop_change on public.center_shop for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- Los cambios de un pedido (pago, reenvío, apagar) los hace la función `venta`.
drop policy if exists center_orders_read on public.center_orders;
create policy center_orders_read on public.center_orders for select to authenticated using (owner_id = (select auth.uid()));
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant all on public.center_shop, public.center_orders, public.center_asks to service_role;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at') then
    insert into public.center_shop (owner_id) select id from auth.users order by created_at limit 1 on conflict do nothing;
  end if;
end $$;

-- Una vez al día: termina pedidos a medias, manda el seguimiento a quien lo pidió y borra lo que nadie pagó.
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('venta-diaria') where exists (select 1 from cron.job where jobname = 'venta-diaria');
    perform cron.schedule('venta-diaria', '10 15 * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/venta',
      body := jsonb_build_object('action', 'daily', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )$job$);
  end if;
end $do$;

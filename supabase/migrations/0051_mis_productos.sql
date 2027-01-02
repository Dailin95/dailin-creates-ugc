-- Mis productos: todo lo que vende y regala en una pantalla, y correos con logo, foto y textos propios para cada producto.
-- «Mi Centro»: su aspecto y sus textos (los de seguimiento ya tenían interruptor y dirección).
alter table public.center_shop add column if not exists look jsonb not null default '{}' check (jsonb_typeof(look) = 'object' and pg_column_size(look) <= 4000);
alter table public.center_shop add column if not exists mails jsonb not null default '{}' check (jsonb_typeof(mails) = 'object' and pg_column_size(mails) <= 60000);
grant update (look, mails) on public.center_shop to authenticated;

-- Card Studio: seguimiento, solo para quien lo pide al comprar. Nace apagado y no se puede encender sin dirección postal.
alter table public.card_shop add column if not exists follow boolean not null default false;
alter table public.card_shop add column if not exists address text not null default '' check (char_length(address) <= 200);
alter table public.card_shop add column if not exists look jsonb not null default '{}' check (jsonb_typeof(look) = 'object' and pg_column_size(look) <= 4000);
alter table public.card_shop add column if not exists mails jsonb not null default '{}' check (jsonb_typeof(mails) = 'object' and pg_column_size(mails) <= 60000);
alter table public.card_shop drop constraint if exists card_shop_address;
alter table public.card_shop add constraint card_shop_address check (not follow or char_length(btrim(address)) >= 10);
alter table public.card_orders add column if not exists news boolean not null default false;
alter table public.card_orders add column if not exists steps smallint not null default 0 check (steps between 0 and 2);
create index if not exists card_orders_follow on public.card_orders (paid_at desc) where news and status = 'paid';

-- «Mi Centro» empieza con el logo y la foto que ya puso en el planner; las tarjetas, con la misma dirección postal.
update public.center_shop s set look = jsonb_strip_nulls(jsonb_build_object('logo', m.look -> 'logo', 'photo', m.look -> 'photo'))
  from public.planner_marketing m where m.owner_id = s.owner_id and s.look = '{}';
update public.card_shop s set address = m.address from public.planner_marketing m where m.owner_id = s.owner_id and s.address = '';

-- Lo que vende o regala fuera de este sitio. Solo nombre, precio y enlace: no guarda compras ni clientes.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('vendo', 'gratis')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  about text not null default '' check (char_length(about) <= 200),
  price text not null default '' check (char_length(price) <= 40),
  url text not null check (url ~ '^https://' and char_length(url) <= 500),
  mails text not null default '' check (char_length(mails) <= 300),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists products_owner on public.products (owner_id, position);
alter table public.products enable row level security;
drop policy if exists products_owner on public.products;
create policy products_owner on public.products for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.products from anon;
grant select, insert, update, delete on public.products to authenticated;

do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('tarjetas-correos') where exists (select 1 from cron.job where jobname = 'tarjetas-correos');
    perform cron.schedule('tarjetas-correos', '30 15 * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/tarjetas',
      body := jsonb_build_object('action', 'daily', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )$job$);
  end if;
end $do$;

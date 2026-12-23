-- Cuentas de redes: las de Dailin y las que piden las marcas. Nunca se guardan contraseñas.
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  platform text not null default 'tiktok' check (platform in ('tiktok', 'instagram', 'youtube', 'facebook', 'pinterest', 'otra')),
  handle text not null check (length(trim(handle)) between 1 and 60),
  display_name text,
  bio text,
  status text not null default 'planned' check (status in ('planned', 'warming', 'active', 'paused', 'closed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists social_accounts_one on public.social_accounts (owner_id, platform, lower(handle));
create index if not exists social_accounts_brand on public.social_accounts (brand_id);

alter table public.social_accounts enable row level security;
revoke all on public.social_accounts from anon;
drop policy if exists social_accounts_owner_all on public.social_accounts;
create policy social_accounts_owner_all on public.social_accounts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop trigger if exists social_accounts_set_updated_at on public.social_accounts;
create trigger social_accounts_set_updated_at before update on public.social_accounts
  for each row execute function public.set_updated_at();

-- Cada fecha puede decir en qué cuenta va. Sin cuenta = las cuentas propias de siempre.
alter table public.calendar_items add column if not exists account_id uuid references public.social_accounts(id) on delete set null;
create index if not exists calendar_items_account on public.calendar_items (account_id) where account_id is not null;

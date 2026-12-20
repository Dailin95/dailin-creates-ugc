-- Solicitudes del formulario del portafolio + notificaciones push.
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  brand text,
  website text,
  kind text,
  budget text,
  timeline text,
  message text not null,
  lang text,
  status text not null default 'nueva' check (status in ('nueva','vista','respondida','convertida','archivada')),
  opportunity_id uuid references public.opportunities(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inquiries_owner_created on public.inquiries(owner_id, created_at desc);
alter table public.inquiries enable row level security;
-- El público NO inserta directo: entra por la Edge Function "inquiry" (valida y limita).
drop policy if exists inquiries_owner_select on public.inquiries;
create policy inquiries_owner_select on public.inquiries for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists inquiries_owner_update on public.inquiries;
create policy inquiries_owner_update on public.inquiries for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists inquiries_owner_delete on public.inquiries;
create policy inquiries_owner_delete on public.inquiries for delete to authenticated using (owner_id = (select auth.uid()));

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_owner_all on public.push_subscriptions;
create policy push_owner_all on public.push_subscriptions for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Llaves VAPID: solo la Edge Function (service role) las lee. RLS activo sin políticas.
create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- Cotizaciones, facturas y contratos (PDF desde el centro).
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('quote','invoice','contract')),
  number text not null,
  status text not null default 'draft' check (status in ('draft','approved','sent','accepted','declined','signed','paid','void')),
  lang text not null default 'en' check (lang in ('es','en')),
  title text,
  brand_id uuid references public.brands(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  source_id uuid references public.documents(id) on delete set null,
  transaction_id uuid references public.transactions(id) on delete set null,
  currency text not null default 'USD',
  total numeric not null default 0,
  data jsonb not null default '{}'::jsonb,
  issued_on date not null default current_date,
  due_on date,
  paid_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, kind, number)
);
create index if not exists documents_owner_kind on public.documents(owner_id, kind, created_at desc);
alter table public.documents enable row level security;
drop policy if exists documents_owner_all on public.documents;
create policy documents_owner_all on public.documents for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Datos de facturación de la dueña (nombre legal, dirección, formas de pago). Solo ella los ve.
alter table public.settings add column if not exists business jsonb not null default '{}'::jsonb;

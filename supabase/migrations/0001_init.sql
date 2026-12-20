-- Dailin Creates UGC — esquema v1
-- Sin datos de ejemplo. RLS en todas las tablas. Un solo propietario (owner_id = auth.uid()).

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- CRM ----------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  website text,
  instagram text,
  tiktok text,
  category text,
  stage text not null default 'prospect'
    check (stage in ('prospect','contacted','negotiating','active','paused','closed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brand_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  full_name text not null,
  role text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','email','dm','call','meeting')),
  summary text not null,
  happened_at timestamptz not null default now(),
  follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  title text not null,
  source text,
  url text,
  status text not null default 'found'
    check (status in ('found','applied','replied','accepted','rejected','expired')),
  deadline date,
  offered_rate numeric(12,2),
  currency text not null default 'USD',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Campañas y entregables ----------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  title text not null,
  status text not null default 'planning'
    check (status in ('planning','in_production','review','delivered','paid','cancelled')),
  brief text,
  starts_on date,
  due_on date,
  fee numeric(12,2),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  title text not null,
  format text,
  status text not null default 'todo'
    check (status in ('todo','scripting','filming','editing','review','approved','delivered')),
  due_on date,
  usage_rights text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  title text not null,
  status text not null default 'draft' check (status in ('draft','sent','signed','expired')),
  signed_on date,
  usage_terms text,
  file_path text, -- ruta en bucket privado `assets`
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Creación ----------
create table public.content_ideas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  body text,
  pillar text,
  platform text,
  status text not null default 'idea' check (status in ('idea','scripted','filmed','edited','published','archived')),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.scripts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  idea_id uuid references public.content_ideas(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text not null,
  hook text,
  body text not null default '',
  cta text,
  language text not null default 'es' check (language in ('es','en')),
  teleprompter_wpm int not null default 140 check (teleprompter_wpm between 60 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calendar_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  kind text not null default 'post' check (kind in ('post','shoot','edit','deadline','follow_up','other')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  idea_id uuid references public.content_ideas(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  done boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Studio ----------
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('video','photo','audio','image','document','other')),
  bucket text not null check (bucket in ('raw-media','assets','deliverables','portfolio')),
  path text not null,
  filename text,
  mime_type text,
  size_bytes bigint,
  duration_seconds numeric,
  width int,
  height int,
  drive_file_id text,
  campaign_id uuid references public.campaigns(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, path)
);

create table public.video_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  script_id uuid references public.scripts(id) on delete set null,
  title text not null,
  kind text not null default 'edit' check (kind in ('edit','ai')),
  status text not null default 'draft' check (status in ('draft','editing','rendering','exported','archived')),
  timeline jsonb not null default '{}'::jsonb,   -- cortes, B-roll, textos, efectos
  subtitles jsonb not null default '[]'::jsonb,
  export_asset_id uuid references public.media_assets(id) on delete set null,
  skills_used text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.photo_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text not null,
  edits jsonb not null default '{}'::jsonb,
  source_asset_id uuid references public.media_assets(id) on delete set null,
  export_asset_id uuid references public.media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Portfolio / Media kit / Email ----------
create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  brand_name text,
  category text,
  asset_id uuid references public.media_assets(id) on delete set null,
  cover_asset_id uuid references public.media_assets(id) on delete set null,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolio_settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  display_name text,
  headline text,
  bio text,
  contact_email text,
  socials jsonb not null default '{}'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  language text not null default 'en' check (language in ('es','en')),
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  purpose text,
  language text not null default 'en' check (language in ('es','en')),
  subject text not null default '',
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  template_id uuid references public.email_templates(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  to_email text,
  subject text not null default '',
  body text not null default '',
  status text not null default 'draft' check (status in ('draft','ready','sent')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Finanzas ----------
create table public.rate_cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  inputs jsonb not null default '{}'::jsonb,
  base_rate numeric(12,2),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rate_quotes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rate_card_id uuid references public.rate_cards(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  inputs jsonb not null default '{}'::jsonb,
  total numeric(12,2) not null,
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('income','expense')),
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'USD',
  category text,
  description text,
  occurred_on date not null default current_date,
  campaign_id uuid references public.campaigns(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  status text not null default 'paid' check (status in ('pending','paid')),
  receipt_asset_id uuid references public.media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Biblioteca, automatizaciones, ajustes ----------
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  kind text not null default 'link' check (kind in ('link','file','note','template','music','font','lut')),
  url text,
  asset_id uuid references public.media_assets(id) on delete set null,
  body text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.resources_skills (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  content_md text not null,
  category text not null default 'video-editing',
  tools_required text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create table public.automations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  make_scenario_id text,
  webhook_path text,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  automation_id uuid not null references public.automations(id) on delete cascade,
  status text not null check (status in ('success','error','skipped')),
  payload jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  language text not null default 'es' check (language in ('es','en')),
  default_currency text not null default 'USD',
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- RLS, índices y triggers (automático para todas las tablas) ----------
do $$
declare t text;
begin
  for t in
    select unnest(array[
      'brands','brand_contacts','interactions','opportunities','campaigns','deliverables',
      'contracts','content_ideas','scripts','calendar_items','media_assets','video_projects',
      'photo_projects','portfolio_items','portfolio_settings','media_kits','email_templates',
      'email_drafts','rate_cards','rate_quotes','transactions','resources','resources_skills',
      'automations','automation_runs','settings'
    ])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (owner_id)', t || '_owner_idx', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))',
      t || '_owner_all', t);
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end $$;

-- Lectura pública SOLO de lo publicado (portfolio)
create policy portfolio_items_public_read on public.portfolio_items
  for select to anon using (is_published = true);
create policy portfolio_settings_public_read on public.portfolio_settings
  for select to anon using (is_published = true);

-- Índices de apoyo
create index calendar_items_starts_idx on public.calendar_items (owner_id, starts_at);
create index transactions_date_idx on public.transactions (owner_id, occurred_on desc);
create index opportunities_status_idx on public.opportunities (owner_id, status);
create index brands_stage_idx on public.brands (owner_id, stage);

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values
  ('raw-media', 'raw-media', false),
  ('assets', 'assets', false),
  ('deliverables', 'deliverables', false),
  ('portfolio', 'portfolio', true)
on conflict (id) do nothing;

-- Convención de ruta: <auth.uid()>/<carpeta>/<archivo>
create policy "owner rw private buckets" on storage.objects
  for all to authenticated
  using (bucket_id in ('raw-media','assets','deliverables','portfolio')
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('raw-media','assets','deliverables','portfolio')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- El bucket `portfolio` es público por URL; no se necesita política anon de listado.

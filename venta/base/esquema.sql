-- 0001_init.sql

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
  file_path text, 
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  timeline jsonb not null default '{}'::jsonb,   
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

create policy portfolio_items_public_read on public.portfolio_items
  for select to anon using (is_published = true);
create policy portfolio_settings_public_read on public.portfolio_settings
  for select to anon using (is_published = true);

create index calendar_items_starts_idx on public.calendar_items (owner_id, starts_at);
create index transactions_date_idx on public.transactions (owner_id, occurred_on desc);
create index opportunities_status_idx on public.opportunities (owner_id, status);
create index brands_stage_idx on public.brands (owner_id, stage);

insert into storage.buckets (id, name, public) values
  ('raw-media', 'raw-media', false),
  ('assets', 'assets', false),
  ('deliverables', 'deliverables', false),
  ('portfolio', 'portfolio', true)
on conflict (id) do nothing;

create policy "owner rw private buckets" on storage.objects
  for all to authenticated
  using (bucket_id in ('raw-media','assets','deliverables','portfolio')
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('raw-media','assets','deliverables','portfolio')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 0002_footage_library.sql

alter table public.media_assets
  add column if not exists project_name text,
  add column if not exists title text,
  add column if not exists drive_web_link text,
  add column if not exists thumbnail text,           
  add column if not exists transcript jsonb,         
  add column if not exists notes text,
  add column if not exists shot_at timestamptz;      

create index if not exists media_assets_project_idx on public.media_assets (owner_id, project_name, shot_at desc);

create table if not exists public.drive_folders (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null,                                 
  drive_id text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, key)
);

alter table public.drive_folders enable row level security;
drop policy if exists drive_folders_owner on public.drive_folders;
create policy drive_folders_owner on public.drive_folders
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- 0002_public_portfolio_media.sql

create policy media_assets_public_portfolio on public.media_assets
  for select to anon
  using (
    bucket = 'portfolio'
    and exists (
      select 1 from public.portfolio_items p
      where p.is_published = true
        and (p.cover_asset_id = media_assets.id or p.asset_id = media_assets.id)
    )
  );

-- 0003_portfolio_media.sql

alter table public.portfolio_items
  add column if not exists media_path text,
  add column if not exists media_kind text check (media_kind in ('video','image'));

-- 0003_studio.sql

create table if not exists public.studio_series (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'ugc' check (kind in ('ugc','ai_series','social')),
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_pieces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  series_id uuid references public.studio_series(id) on delete set null,
  episode int,
  title text not null,
  hook text,
  script text,
  scenes text,
  resource text,
  format text,
  platform text,
  duration text,
  status text not null default 'idea' check (status in ('idea','script','shoot','edit','ready','published')),
  notes text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_scenes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  piece_id uuid not null references public.studio_pieces(id) on delete cascade,
  scene_key text not null,
  title text,
  sort_order int not null default 0,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, scene_key)
);

create index if not exists studio_pieces_series_idx on public.studio_pieces (owner_id, series_id, sort_order);
create index if not exists studio_scenes_piece_idx on public.studio_scenes (owner_id, piece_id, sort_order);

do $$ declare t text; begin
  foreach t in array array['studio_series','studio_pieces','studio_scenes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_owner', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t||'_owner', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public) values ('studio','studio', false) on conflict (id) do nothing;
drop policy if exists studio_files_owner on storage.objects;
create policy studio_files_owner on storage.objects for all to authenticated
  using (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'studio' and (storage.foldername(name))[1] = auth.uid()::text);

-- 0004_email_studio.sql

alter table public.email_drafts
  add column if not exists brand_name text,
  add column if not exists contact_name text,
  add column if not exists from_name text default '',
  add column if not exists from_email text,
  add column if not exists reply_to text,
  add column if not exists preheader text default '',
  add column if not exists greeting text default '',
  add column if not exists cta_text text default '',
  add column if not exists cta_url text default '',
  add column if not exists signature text default '',
  add column if not exists language text default 'en',
  add column if not exists design jsonb not null default '{}'::jsonb,
  add column if not exists follow_up_on date,
  add column if not exists approved_at timestamptz,
  add column if not exists test_sent_at timestamptz,
  add column if not exists resend_id text,
  add column if not exists archived_at timestamptz;

alter table public.email_drafts drop constraint if exists email_drafts_status_check;
alter table public.email_drafts add constraint email_drafts_status_check check (status in
  ('draft','pending_review','approved','scheduled','sent','delivered','opened','replied','bounced','failed','archived'));

create table if not exists public.email_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  draft_id uuid not null references public.email_drafts(id) on delete cascade,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists email_versions_draft_idx on public.email_versions(draft_id, created_at desc);
alter table public.email_versions enable row level security;
drop policy if exists "owner all" on public.email_versions;
create policy "owner all" on public.email_versions for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- 0004_studio_drive_url.sql

alter table public.studio_pieces add column if not exists drive_url text;

-- 0005_portfolio_drafts.sql

create table if not exists public.portfolio_drafts (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_drafts enable row level security;

drop policy if exists portfolio_drafts_owner on public.portfolio_drafts;
create policy portfolio_drafts_owner on public.portfolio_drafts
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

alter table public.portfolio_settings add column if not exists published_at timestamptz;

-- 0006_pieces_cover_hooks_story.sql
alter table public.studio_pieces
  add column if not exists cover_text text,
  add column if not exists cover_note text,
  add column if not exists hooks_alt text,
  add column if not exists story text,
  add column if not exists cover_done boolean not null default false;

-- 0007_scene_production.sql

alter table public.studio_scenes
  add column if not exists vo text,
  add column if not exists lip_sync boolean not null default false,
  add column if not exists image_prompt text,
  add column if not exists video_prompt text,
  add column if not exists clip_path text,
  add column if not exists clip_ok boolean not null default false;
alter table public.studio_scenes enable row level security;

-- 0008_week_plan.sql

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  piece_id uuid references public.studio_pieces(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('grabar','aplicar')),
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plan_items_owner_day_idx on public.plan_items (owner_id, day);
alter table public.plan_items enable row level security;
drop policy if exists plan_items_select on public.plan_items;
drop policy if exists plan_items_insert on public.plan_items;
drop policy if exists plan_items_update on public.plan_items;
drop policy if exists plan_items_delete on public.plan_items;
create policy plan_items_select on public.plan_items for select to authenticated using (owner_id = auth.uid());
create policy plan_items_insert on public.plan_items for insert to authenticated with check (owner_id = auth.uid());
create policy plan_items_update on public.plan_items for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy plan_items_delete on public.plan_items for delete to authenticated using (owner_id = auth.uid());

-- 0009_drive_tokens.sql

create table if not exists public.drive_tokens (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
alter table public.drive_tokens enable row level security;
revoke all on public.drive_tokens from anon, authenticated;

-- 0010_inquiries_push.sql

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

create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- 0011_pg_net.sql

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

-- 0012_inquiries_realtime.sql

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='inquiries') then
    alter publication supabase_realtime add table public.inquiries;
  end if;
end $$;

-- 0013_automations.sql

alter table public.inquiries add column if not exists auto_reply_at timestamptz;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end $$;

-- 0014_cron_token.sql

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

-- 0016_carousel_drafts.sql

create table if not exists public.carousel_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  piece_id uuid references public.studio_pieces (id) on delete set null,
  week date not null default current_date,
  title text not null,
  topic text,
  script text not null, 
  caption text,
  sources text,
  status text not null default 'new' check (status in ('new', 'done', 'discarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists carousel_drafts_owner_status on public.carousel_drafts (owner_id, status, week desc);
create index if not exists carousel_drafts_piece on public.carousel_drafts (piece_id);

alter table public.carousel_drafts enable row level security;
drop policy if exists carousel_drafts_select on public.carousel_drafts;
drop policy if exists carousel_drafts_insert on public.carousel_drafts;
drop policy if exists carousel_drafts_update on public.carousel_drafts;
drop policy if exists carousel_drafts_delete on public.carousel_drafts;
create policy carousel_drafts_select on public.carousel_drafts for select to authenticated using (owner_id = (select auth.uid()));
create policy carousel_drafts_insert on public.carousel_drafts for insert to authenticated with check (owner_id = (select auth.uid()));
create policy carousel_drafts_update on public.carousel_drafts for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy carousel_drafts_delete on public.carousel_drafts for delete to authenticated using (owner_id = (select auth.uid()));

-- 0017_documents.sql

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

alter table public.settings add column if not exists business jsonb not null default '{}'::jsonb;

-- 0018_backup.sql

create or replace function public.backup_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select table_name::text from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
  order by table_name
$$;
revoke all on function public.backup_tables() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.backup_tables() from anon, authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.backup_tables() to service_role; end if;
end $$;

-- 0019_agent_team.sql

create table if not exists public.agent_packages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'content' check (kind in ('content', 'brand')),
  status text not null default 'review' check (status in ('requested', 'review', 'changes', 'approved', 'discarded')),
  title text not null,
  audience text check (audience in ('ugc-general', 'tech-ugc')),
  summary text,
  feedback text,          
  feedback_agent text check (feedback_agent in ('alma', 'maya', 'cleo', 'nova', 'vera')),
  version integer not null default 1,
  data jsonb not null default '{}'::jsonb, 
  piece_id uuid references public.studio_pieces (id) on delete set null,
  opportunity_id uuid references public.opportunities (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_packages_owner_status on public.agent_packages (owner_id, status, updated_at desc);
create index if not exists agent_packages_piece on public.agent_packages (piece_id);
create index if not exists agent_packages_opportunity on public.agent_packages (opportunity_id);

create table if not exists public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  package_id uuid not null references public.agent_packages (id) on delete cascade,
  agent text not null check (agent in ('alma', 'maya', 'cleo', 'nova', 'vera')),
  version integer not null default 1,
  content text not null,
  handoff text,
  created_at timestamptz not null default now(),
  unique (package_id, agent, version)
);
create index if not exists agent_steps_owner on public.agent_steps (owner_id, created_at desc);

alter table public.agent_packages enable row level security;
alter table public.agent_steps enable row level security;
do $$
declare t text;
begin
  foreach t in array array['agent_packages', 'agent_steps'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format('drop policy if exists %1$s_update on public.%1$s', t);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

create or replace function public.approve_agent_package(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.agent_packages;
  d jsonb;
  lang text;
  v_piece uuid;
  v_brand uuid;
  v_opp uuid;
begin
  select * into p from public.agent_packages where id = p_id for update;
  if not found then raise exception 'No encontré ese paquete.'; end if;
  if p.status = 'approved' then
    return jsonb_build_object('kind', p.kind, 'piece_id', p.piece_id, 'opportunity_id', p.opportunity_id, 'already', true);
  end if;
  if p.status <> 'review' then raise exception 'Este paquete todavía no está listo para aprobar.'; end if;
  d := p.data;
  lang := case when d->>'language' = 'en' then 'en' else 'es' end;

  if p.kind = 'content' then
    if coalesce(d->>'script', '') = '' then raise exception 'El paquete no tiene guion.'; end if;
    v_piece := p.piece_id;
    if v_piece is null then
      insert into public.studio_pieces (owner_id, title, hook, script, story, cover_text, hooks_alt, scenes, format, platform, duration, notes, status, sort_order)
      values (p.owner_id, p.title, d->>'hook', d->>'script', d->>'story', d->>'cover_text', d->>'hooks_alt', d->>'shot_list', d->>'format', d->>'platform', d->>'duration',
              'Hecho por el equipo de agentes', 'idea', (select coalesce(max(sort_order), 0) + 1 from public.studio_pieces where owner_id = p.owner_id))
      returning id into v_piece;
    else
      update public.studio_pieces set
        hook = coalesce(d->>'hook', hook), script = d->>'script', story = coalesce(d->>'story', story),
        cover_text = coalesce(d->>'cover_text', cover_text), hooks_alt = coalesce(d->>'hooks_alt', hooks_alt), scenes = coalesce(d->>'shot_list', scenes)
      where id = v_piece;
    end if;
    if not exists (select 1 from public.scripts where owner_id = p.owner_id and title = p.title) then
      insert into public.scripts (owner_id, title, hook, body, cta, language)
      values (p.owner_id, p.title, d->>'hook', d->>'script', d->>'cta', lang);
    end if;
    if coalesce(d->>'carousel', '') <> '' then
      insert into public.carousel_drafts (owner_id, piece_id, title, topic, script, caption, sources)
      values (p.owner_id, v_piece, p.title, p.summary, d->>'carousel', d->>'caption', d->>'sources');
    end if;
  else
    if coalesce(d->>'brand', '') = '' or coalesce(d->>'body', '') = '' then raise exception 'Falta la marca o el mensaje.'; end if;
    select id into v_brand from public.brands where owner_id = p.owner_id and lower(name) = lower(d->>'brand') limit 1;
    if v_brand is null then
      insert into public.brands (owner_id, name, website, category, stage, notes)
      values (p.owner_id, d->>'brand', d->>'website', d->>'category', 'prospect', p.summary)
      returning id into v_brand;
    end if;
    insert into public.opportunities (owner_id, brand_id, title, source, url, status, notes)
    values (p.owner_id, v_brand, p.title, 'Equipo de agentes (Vera)', d->>'url', 'found', p.summary)
    returning id into v_opp;
    insert into public.email_drafts (owner_id, brand_id, brand_name, to_email, subject, body, language, status)
    values (p.owner_id, v_brand, d->>'brand', nullif(d->>'to_email', ''), coalesce(d->>'subject', ''), d->>'body', case when d->>'language' = 'es' then 'es' else 'en' end, 'draft');
  end if;

  update public.agent_packages
    set status = 'approved', approved_at = now(), updated_at = now(), feedback = null, feedback_agent = null, piece_id = v_piece, opportunity_id = v_opp
    where id = p.id;
  return jsonb_build_object('kind', p.kind, 'piece_id', v_piece, 'opportunity_id', v_opp);
end $$;
revoke all on function public.approve_agent_package(uuid) from public, anon;
grant execute on function public.approve_agent_package(uuid) to authenticated;

-- 0020_brand_notes_results_clip_type.sql

create table if not exists public.brand_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  section text not null check (section in ('historia', 'meta', 'frase', 'gusto', 'limite')),
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists brand_notes_owner on public.brand_notes (owner_id, section, created_at);

create table if not exists public.video_results (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  url text,
  platform text not null default 'Instagram',
  posted_on date,
  views integer not null default 0 check (views >= 0),
  likes integer check (likes >= 0),
  comments integer check (comments >= 0),
  saves integer check (saves >= 0),
  shares integer check (shares >= 0),
  next_step text,          
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_results_owner on public.video_results (owner_id, views desc);

alter table public.media_assets add column if not exists clip_type text;
alter table public.media_assets drop constraint if exists media_assets_clip_type_check;
alter table public.media_assets add constraint media_assets_clip_type_check check (clip_type in ('hablando', 'broll', 'pantalla', 'producto', 'foto'));

alter table public.brand_notes enable row level security;
alter table public.video_results enable row level security;
do $$
declare t text;
begin
  foreach t in array array['brand_notes', 'video_results'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format('drop policy if exists %1$s_update on public.%1$s', t);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

-- 0021_portfolio_title_en.sql

alter table public.portfolio_items add column if not exists title_en text;

-- 0022_recovery_requests.sql

create table if not exists public.recovery_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.recovery_requests enable row level security;
revoke all on public.recovery_requests from anon, authenticated;

-- 0023_plan_unico.sql

alter table public.calendar_items add column if not exists piece_id uuid references public.studio_pieces(id) on delete cascade;
create unique index if not exists calendar_items_piece_kind on public.calendar_items (piece_id, kind) where piece_id is not null;

create table if not exists public.plan_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  shoot_dow smallint not null default 6 check (shoot_dow between 0 and 6),
  shoot_time time not null default '10:00',
  post_dows smallint[] not null default '{1,3,5}' check (cardinality(post_dows) between 1 and 7 and post_dows <@ '{0,1,2,3,4,5,6}'::smallint[]),
  post_time time not null default '12:00',
  updated_at timestamptz not null default now()
);
alter table public.plan_settings enable row level security;
revoke all on public.plan_settings from anon;
drop policy if exists plan_settings_owner on public.plan_settings;
create policy plan_settings_owner on public.plan_settings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create or replace function public.plan_recompute(p_piece uuid, p_status text) returns void
language sql set search_path = '' as $$
  update public.calendar_items c set done = x.d
  from (values ('shoot', p_status in ('edit','ready','published')), ('edit', p_status in ('ready','published')), ('post', p_status = 'published')) x(k, d)
  where c.piece_id = p_piece and c.kind = x.k and c.done is distinct from x.d;
$$;

create or replace function public.plan_from_piece() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform public.plan_recompute(new.id, new.status);
  return null;
end $$;
drop trigger if exists plan_from_piece on public.studio_pieces;
create trigger plan_from_piece after update of status on public.studio_pieces
  for each row when (old.status is distinct from new.status) execute function public.plan_from_piece();

create or replace function public.plan_from_calendar() returns trigger
language plpgsql set search_path = '' as $$
declare s text; n text;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  select status into s from public.studio_pieces where id = new.piece_id;
  if s is null then return null; end if;
  n := case
    when new.done and new.kind = 'shoot' and s in ('idea','script','shoot') then 'edit'
    when new.done and new.kind = 'edit' and s in ('idea','script','shoot','edit') then 'ready'
    when new.done and new.kind = 'post' then 'published'
    when not new.done and new.kind = 'shoot' and s = 'edit' then 'shoot'
    when not new.done and new.kind = 'edit' and s = 'ready' then 'edit'
    when not new.done and new.kind = 'post' and s = 'published' then 'ready'
    else s end;
  if n <> s then update public.studio_pieces set status = n where id = new.piece_id;
  else perform public.plan_recompute(new.piece_id, s); end if;
  return null;
end $$;
drop trigger if exists plan_from_calendar on public.calendar_items;
create trigger plan_from_calendar after update of done on public.calendar_items
  for each row when (new.piece_id is not null and old.done is distinct from new.done) execute function public.plan_from_calendar();

revoke execute on function public.plan_recompute(uuid, text), public.plan_from_piece(), public.plan_from_calendar() from public, anon;
grant execute on function public.plan_recompute(uuid, text) to authenticated;

-- 0024_archivar_clips.sql

alter table public.media_assets add column if not exists archived_at timestamptz;

-- 0025_pieza_proyecto.sql

alter table public.studio_pieces add column if not exists project_name text;
create index if not exists studio_pieces_project_idx on public.studio_pieces (owner_id, project_name);

-- 0026_cobros_stripe.sql

alter table public.documents add column if not exists stripe_link_id text;
alter table public.documents add column if not exists stripe_link_url text;
alter table public.documents add column if not exists stripe_fingerprint text;
alter table public.documents add column if not exists stripe_live boolean;
alter table public.documents add column if not exists emailed_at timestamptz;

-- 0027_videos_listos.sql

alter table public.media_assets add column if not exists is_final boolean not null default false;
alter table public.studio_pieces add column if not exists final_asset_id uuid references public.media_assets (id) on delete set null;
create index if not exists media_assets_final_idx on public.media_assets (owner_id, project_name) where is_final;

-- 0028_correos_cobro.sql

alter table public.settings add column if not exists pay_mails jsonb not null default '{}'::jsonb;
alter table public.documents add column if not exists thanks_at timestamptz;

-- 0029_contratos_firma.sql

alter table public.settings add column if not exists contract_templates jsonb not null default '{}'::jsonb;
alter table public.documents add column if not exists share_token text;
alter table public.documents add column if not exists snapshot jsonb;
alter table public.documents add column if not exists snapshot_hash text;
alter table public.documents add column if not exists signature jsonb;
create unique index if not exists documents_share_token on public.documents(share_token) where share_token is not null;

-- 0030_cerebro.sql

alter table public.brand_notes drop constraint if exists brand_notes_section_check;
alter table public.brand_notes add constraint brand_notes_section_check
  check (section in ('historia', 'meta', 'frase', 'gusto', 'limite', 'audiencia', 'estrategia', 'edicion'));

-- 0031_cuentas.sql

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

alter table public.calendar_items add column if not exists account_id uuid references public.social_accounts(id) on delete set null;
create index if not exists calendar_items_account on public.calendar_items (account_id) where account_id is not null;

-- 0032_aviso_a_la_hora.sql

alter table public.calendar_items add column if not exists reminded_for timestamptz;
create index if not exists calendar_items_por_avisar on public.calendar_items (starts_at) where not done;

create or replace function public.claim_reminders()
returns table (id uuid, owner_id uuid, title text, kind text)
language sql security invoker set search_path = '' as $$
  update public.calendar_items c set reminded_for = c.starts_at
  where not c.done and c.starts_at <= now() and c.starts_at > now() - interval '30 minutes'
    and c.reminded_for is distinct from c.starts_at
  returning c.id, c.owner_id, c.title, c.kind
$$;
revoke all on function public.claim_reminders() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.claim_reminders() to service_role;
  end if;
end $$;

-- 0033_post_y_carrusel.sql

create or replace function public.approve_agent_package(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.agent_packages;
  d jsonb;
  lang text;
  v_piece uuid;
  v_brand uuid;
  v_opp uuid;
  v_side text := '';
  v_added boolean := false;
begin
  select * into p from public.agent_packages where id = p_id for update;
  if not found then raise exception 'No encontré ese paquete.'; end if;
  if p.status = 'approved' then
    return jsonb_build_object('kind', p.kind, 'piece_id', p.piece_id, 'opportunity_id', p.opportunity_id, 'already', true);
  end if;
  if p.status <> 'review' then raise exception 'Este paquete todavía no está listo para aprobar.'; end if;
  d := p.data;
  lang := case when d->>'language' = 'en' then 'en' else 'es' end;

  if p.kind = 'content' then
    if coalesce(d->>'script', '') = '' then raise exception 'El paquete no tiene guion.'; end if;
    v_piece := p.piece_id;
    
    if coalesce(d->>'post', '') <> '' and coalesce(d->>'carousel', '') <> '' then
      v_side := E'\n\nPOST\n' || trim(d->>'post') || coalesce(E'\nCaption: ' || nullif(trim(d->>'post_caption'), ''), '')
        || E'\n\nCARRUSEL\n' || trim(d->>'carousel') || coalesce(E'\nCaption: ' || nullif(trim(d->>'carousel_caption'), ''), '');
    end if;
    if v_piece is null then
      insert into public.studio_pieces (owner_id, title, hook, script, story, cover_text, hooks_alt, scenes, format, platform, duration, notes, status, sort_order)
      values (p.owner_id, p.title, d->>'hook', d->>'script', d->>'story', d->>'cover_text', d->>'hooks_alt', d->>'shot_list', d->>'format', d->>'platform', d->>'duration',
              'Hecho por el equipo de agentes', 'idea', (select coalesce(max(sort_order), 0) + 1 from public.studio_pieces where owner_id = p.owner_id))
      returning id into v_piece;
    else
      update public.studio_pieces set
        hook = coalesce(d->>'hook', hook), script = d->>'script', story = coalesce(d->>'story', story),
        cover_text = coalesce(d->>'cover_text', cover_text), hooks_alt = coalesce(d->>'hooks_alt', hooks_alt), scenes = coalesce(d->>'shot_list', scenes)
      where id = v_piece;
    end if;
    if not exists (select 1 from public.scripts where owner_id = p.owner_id and title = p.title) then
      insert into public.scripts (owner_id, title, hook, body, cta, language)
      values (p.owner_id, p.title, d->>'hook',
        case when v_side = '' then d->>'script' else E'GUION\n' || (d->>'script') || v_side end, d->>'cta', lang);
      v_added := v_side <> '';
    end if;
    
    if not v_added and coalesce(d->>'carousel', '') <> '' then
      insert into public.carousel_drafts (owner_id, piece_id, title, topic, script, caption, sources)
      values (p.owner_id, v_piece, p.title, p.summary, d->>'carousel', coalesce(nullif(d->>'carousel_caption', ''), d->>'caption'), d->>'sources');
    end if;
  else
    if coalesce(d->>'brand', '') = '' or coalesce(d->>'body', '') = '' then raise exception 'Falta la marca o el mensaje.'; end if;
    select id into v_brand from public.brands where owner_id = p.owner_id and lower(name) = lower(d->>'brand') limit 1;
    if v_brand is null then
      insert into public.brands (owner_id, name, website, category, stage, notes)
      values (p.owner_id, d->>'brand', d->>'website', d->>'category', 'prospect', p.summary)
      returning id into v_brand;
    end if;
    insert into public.opportunities (owner_id, brand_id, title, source, url, status, notes)
    values (p.owner_id, v_brand, p.title, 'Equipo de agentes (Vera)', d->>'url', 'found', p.summary)
    returning id into v_opp;
    insert into public.email_drafts (owner_id, brand_id, brand_name, to_email, subject, body, language, status)
    values (p.owner_id, v_brand, d->>'brand', nullif(d->>'to_email', ''), coalesce(d->>'subject', ''), d->>'body', case when d->>'language' = 'es' then 'es' else 'en' end, 'draft');
  end if;

  update public.agent_packages
    set status = 'approved', approved_at = now(), updated_at = now(), feedback = null, feedback_agent = null, piece_id = v_piece, opportunity_id = v_opp
    where id = p.id;
  return jsonb_build_object('kind', p.kind, 'piece_id', v_piece, 'opportunity_id', v_opp);
end $$;

-- 0034_galeria_por_temas.sql

alter table public.media_assets add column if not exists theme text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'media_assets_theme_len') then
    alter table public.media_assets add constraint media_assets_theme_len check (theme is null or char_length(theme) between 1 and 40);
  end if;
end $$;

-- 0035_ofertas.sql

alter table public.opportunities add column if not exists offer jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'opportunities_offer_shape') then
    alter table public.opportunities add constraint opportunities_offer_shape check (jsonb_typeof(offer) = 'object' and pg_column_size(offer) < 200000);
  end if;
end $$;

-- 0036_visitas_portafolio.sql

create table if not exists public.portfolio_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  visit uuid not null,
  kind text not null check (kind in ('visita','seccion','video','foto','demo','cotizar','correo','red','solicitud')),
  label text check (char_length(label) <= 120),
  source text check (char_length(source) <= 60),
  device text check (device in ('telefono','tableta','computadora')),
  lang text check (lang in ('es','en')),
  created_at timestamptz not null default now()
);
create index if not exists portfolio_events_owner_at on public.portfolio_events (owner_id, created_at);
create index if not exists portfolio_events_visit on public.portfolio_events (visit);
alter table public.portfolio_events enable row level security;

revoke all on public.portfolio_events from anon, authenticated;
grant insert (visit, kind, label, source, device, lang) on public.portfolio_events to anon;
grant select, delete on public.portfolio_events to authenticated;

drop policy if exists portfolio_events_public_insert on public.portfolio_events;
create policy portfolio_events_public_insert on public.portfolio_events for insert to anon with check (owner_id is not null);
drop policy if exists portfolio_events_owner_read on public.portfolio_events;
create policy portfolio_events_owner_read on public.portfolio_events for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists portfolio_events_owner_delete on public.portfolio_events;
create policy portfolio_events_owner_delete on public.portfolio_events for delete to authenticated using (owner_id = (select auth.uid()));

create or replace function public.portfolio_events_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select s.owner_id into new.owner_id from public.portfolio_settings s where s.is_published limit 1;
  if new.owner_id is null then return null; end if;
  new.created_at := now();
  if (select count(*) from public.portfolio_events e where e.visit = new.visit) >= 80 then return null; end if;
  if (select count(*) from public.portfolio_events e where e.owner_id = new.owner_id and e.created_at > now() - interval '1 hour') >= 3000 then return null; end if;
  return new;
end $$;
revoke all on function public.portfolio_events_guard() from public, anon, authenticated;
drop trigger if exists portfolio_events_guard on public.portfolio_events;
create trigger portfolio_events_guard before insert on public.portfolio_events for each row execute function public.portfolio_events_guard();

create or replace function public.portfolio_stats(p_days int default 30)
returns table (total int, previous int, today int, contacted int, since timestamptz, days jsonb, sources jsonb, devices jsonb, langs jsonb, sections jsonb, opened jsonb, contacts jsonb)
language sql stable security invoker set search_path = '' as $$
  with cfg as (
    select least(greatest(coalesce(p_days, 30), 1), 365) as n, (now() at time zone 'America/New_York')::date as hoy
  ), e as (
    select ev.*, (ev.created_at at time zone 'America/New_York')::date as d from public.portfolio_events ev
  ), r as (select e.* from e, cfg where e.d > cfg.hoy - cfg.n),
  v as (select * from r where kind = 'visita')
  select
    (select count(distinct visit)::int from v),
    (select count(distinct visit)::int from e, cfg where kind = 'visita' and d > cfg.hoy - 2 * cfg.n and d <= cfg.hoy - cfg.n),
    (select count(distinct visit)::int from e, cfg where kind = 'visita' and d = cfg.hoy),
    (select count(distinct visit)::int from r where kind in ('cotizar','correo','solicitud')),
    (select min(created_at) from e),
    (select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', (select count(distinct visit) from v where v.d = g.d::date)) order by g.d)
       from cfg, generate_series(cfg.hoy - cfg.n + 1, cfg.hoy, interval '1 day') as g(d)),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select coalesce(source, 'Directo') k, count(distinct visit) n from v group by 1 order by 2 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select device k, count(distinct visit) n from v where device is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select lang k, count(distinct visit) n from v where lang is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select label k, count(distinct visit) n from r where kind = 'seccion' and label is not null group by 1 order by 2 desc limit 12) x),
    (select coalesce(jsonb_agg(jsonb_build_object('t', t, 'k', k, 'n', n) order by n desc, k), '[]') from (select kind t, label k, count(distinct visit) n from r where kind in ('video','foto','demo') and label is not null group by 1, 2 order by 3 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('t', t, 'k', k, 'n', n) order by n desc, k), '[]') from (select kind t, label k, count(distinct visit) n from r where kind in ('cotizar','correo','red','solicitud') group by 1, 2 order by 3 desc limit 10) x)
$$;
revoke all on function public.portfolio_stats(int) from public, anon;
grant execute on function public.portfolio_stats(int) to authenticated;

do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule('limpiar-visitas') where exists (select 1 from cron.job where jobname = 'limpiar-visitas');
    perform cron.schedule('limpiar-visitas', '30 8 1 * *', $job$delete from public.portfolio_events where created_at < now() - interval '13 months'$job$);
  end if;
end $$;

-- 0037_archivo_piezas.sql

alter table public.calendar_items add column if not exists cover_path text, add column if not exists video_url text, add column if not exists caption text;
alter table public.studio_pieces add column if not exists archived_at timestamptz;
alter table public.studio_pieces add column if not exists archived_dates jsonb not null default '[]'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'studio_pieces_archived_dates_shape') then
    alter table public.studio_pieces add constraint studio_pieces_archived_dates_shape check (jsonb_typeof(archived_dates) = 'array');
  end if;
end $$;

create or replace function public.archive_piece(p_piece uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.studio_pieces p set archived_at = now(),
    archived_dates = coalesce((select jsonb_agg(to_jsonb(c) order by c.starts_at) from public.calendar_items c where not c.done and (c.piece_id = p.id or (c.piece_id is null and c.owner_id = p.owner_id and c.title in ('Publicar: Post · ' || p.title, 'Publicar: Carrusel · ' || p.title)))), '[]'::jsonb)
  where p.id = p_piece and p.archived_at is null;
  if not found then raise exception 'pieza no encontrada'; end if;
  delete from public.calendar_items c using public.studio_pieces p, jsonb_array_elements(p.archived_dates) x
  where p.id = p_piece and c.id = (x ->> 'id')::uuid;
end $$;

create or replace function public.archive_event(p_event uuid) returns void
language plpgsql set search_path = '' as $$
declare e public.calendar_items;
begin
  select * into e from public.calendar_items where id = p_event;
  if e.id is null then raise exception 'fecha no encontrada'; end if;
  if e.piece_id is not null then perform public.archive_piece(e.piece_id); return; end if;
  if e.kind <> 'post' or e.done or e.campaign_id is not null then raise exception 'esta fecha no se archiva'; end if;
  insert into public.studio_pieces (owner_id, title, format, status, archived_at, archived_dates)
  values (e.owner_id, regexp_replace(e.title, '^Publicar:\s*', ''), case when e.title ~* 'carrusel' then 'Carrusel' else 'Single post 1080 × 1350' end, 'ready', now(), jsonb_build_array(to_jsonb(e)));
  delete from public.calendar_items where id = e.id;
end $$;

create or replace function public.restore_piece(p_piece uuid) returns timestamptz
language plpgsql set search_path = '' as $$
declare d jsonb; first timestamptz; weeks int := 0; loose boolean;
begin
  select archived_dates, jsonb_array_length(archived_dates) = 1 and archived_dates -> 0 ->> 'piece_id' is null and archived_dates -> 0 ->> 'title' in (title, 'Publicar: ' || title)
    into d, loose from public.studio_pieces where id = p_piece and archived_at is not null;
  if d is null then raise exception 'pieza no encontrada'; end if;
  select min((x ->> 'starts_at')::timestamptz) into first from jsonb_array_elements(d) x;
  if first < now() then weeks := ceil(extract(epoch from now() - first) / 604800)::int; end if;
  insert into public.calendar_items (id, owner_id, title, kind, starts_at, ends_at, idea_id, campaign_id, account_id, done, notes, cover_path, video_url, caption, piece_id)
  select r.id, r.owner_id, r.title, r.kind,
    ((r.starts_at at time zone 'America/New_York') + make_interval(weeks => weeks)) at time zone 'America/New_York',
    ((r.ends_at at time zone 'America/New_York') + make_interval(weeks => weeks)) at time zone 'America/New_York',
    (select i.id from public.content_ideas i where i.id = r.idea_id),
    (select k.id from public.campaigns k where k.id = r.campaign_id),
    (select a.id from public.social_accounts a where a.id = r.account_id),
    false, r.notes, r.cover_path, r.video_url, r.caption, r.piece_id
  from jsonb_array_elements(d) x cross join lateral jsonb_populate_record(null::public.calendar_items, x) r
  on conflict do nothing;
  if loose then delete from public.studio_pieces where id = p_piece;
  else update public.studio_pieces set archived_at = null, archived_dates = '[]'::jsonb where id = p_piece; end if;
  return ((first at time zone 'America/New_York') + make_interval(weeks => weeks)) at time zone 'America/New_York';
end $$;

revoke execute on function public.archive_piece(uuid), public.archive_event(uuid), public.restore_piece(uuid) from public, anon;
grant execute on function public.archive_piece(uuid), public.archive_event(uuid), public.restore_piece(uuid) to authenticated;

-- 0039_media_kit_publico.sql

alter table public.media_kits add column if not exists is_published boolean not null default false;

drop policy if exists media_kits_public_read on public.media_kits;
create policy media_kits_public_read on public.media_kits
  for select to anon using (is_published = true);

-- 0040_centro_de_links.sql

create table if not exists public.link_pages (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 60000),
  is_published boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.link_pages enable row level security;
revoke all on public.link_pages from anon, authenticated;
grant select (content, is_published) on public.link_pages to anon;
grant select, insert, update, delete on public.link_pages to authenticated;

drop policy if exists link_pages_owner on public.link_pages;
create policy link_pages_owner on public.link_pages for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists link_pages_public_read on public.link_pages;
create policy link_pages_public_read on public.link_pages for select to anon using (is_published = true);

-- 0041_visitas_links.sql

alter table public.portfolio_events drop constraint if exists portfolio_events_kind_check;
alter table public.portfolio_events add constraint portfolio_events_kind_check
  check (kind in ('visita','seccion','video','foto','demo','cotizar','correo','red','solicitud','enlace'));

create or replace function public.link_stats(p_days int default 30)
returns table (total int, previous int, today int, contacted int, since timestamptz, days jsonb, sources jsonb, devices jsonb, langs jsonb, sections jsonb, opened jsonb, contacts jsonb)
language sql stable security invoker set search_path = '' as $$
  with cfg as (
    select least(greatest(coalesce(p_days, 30), 1), 365) as n, (now() at time zone 'America/New_York')::date as hoy
  ), p as (
    select ev.visit, min(ev.created_at) as at, (min(ev.created_at) at time zone 'America/New_York')::date as d
    from public.portfolio_events ev where ev.kind = 'seccion' and ev.label = 'enlaces' group by ev.visit
  ), r as (select p.* from p, cfg where p.d > cfg.hoy - cfg.n),
  v as (
    select r.visit, r.d, i.source, i.device, i.lang from r
    left join lateral (select ev.source, ev.device, ev.lang from public.portfolio_events ev where ev.visit = r.visit and ev.kind = 'visita' order by ev.created_at limit 1) i on true
  ),
  t as (select ev.visit, ev.label from public.portfolio_events ev join r on r.visit = ev.visit where ev.kind = 'enlace' and ev.label is not null)
  select
    (select count(*)::int from r),
    (select count(*)::int from p, cfg where p.d > cfg.hoy - 2 * cfg.n and p.d <= cfg.hoy - cfg.n),
    (select count(*)::int from p, cfg where p.d = cfg.hoy),
    (select count(distinct visit)::int from t),
    (select min(at) from p),
    (select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', (select count(*) from r where r.d = g.d::date)) order by g.d)
       from cfg, generate_series(cfg.hoy - cfg.n + 1, cfg.hoy, interval '1 day') as g(d)),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select coalesce(source, 'Directo') k, count(*) n from v group by 1 order by 2 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select device k, count(*) n from v where device is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select lang k, count(*) n from v where lang is not null group by 1) x),
    '[]'::jsonb,
    (select coalesce(jsonb_agg(jsonb_build_object('t', 'enlace', 'k', k, 'n', n) order by n desc, k), '[]') from (select label k, count(distinct visit) n from t group by 1 order by 2 desc limit 20) x),
    '[]'::jsonb
$$;
revoke all on function public.link_stats(int) from public, anon;
grant execute on function public.link_stats(int) to authenticated;

-- 0042_post_conectado.sql

alter table public.studio_pieces
  add column if not exists script_id uuid references public.scripts(id) on delete set null,
  add column if not exists campaign_id uuid references public.campaigns(id) on delete set null,
  add column if not exists on_hold boolean not null default false;
create index if not exists studio_pieces_script_idx on public.studio_pieces (script_id);
create index if not exists studio_pieces_campaign_idx on public.studio_pieces (campaign_id);

create or replace function public.campaign_waiting(p_campaign uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.campaigns c left join public.opportunities o on o.id = c.opportunity_id
    where c.id = p_campaign and c.status = 'planning' and coalesce(o.status, '') <> 'accepted')
$$;

with best as (
  select distinct on (s.id) s.id as script_id, p.id as piece_id
  from public.scripts s join public.studio_pieces p on p.owner_id = s.owner_id and p.title = s.title
  where p.script_id is null and not exists (select 1 from public.studio_pieces q where q.script_id = s.id)
  order by s.id, (coalesce(p.format, '') ~* 'single post|carrusel|carousel'), p.archived_at nulls first, p.created_at
)
update public.studio_pieces p set script_id = b.script_id from (select distinct on (piece_id) * from best order by piece_id, script_id) b where p.id = b.piece_id;
update public.studio_pieces p set campaign_id = s.campaign_id from public.scripts s where s.id = p.script_id and s.campaign_id is not null and p.campaign_id is null;
update public.studio_pieces set on_hold = public.campaign_waiting(campaign_id) where campaign_id is not null;

create or replace function public.piece_connect() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.script_id is null then
    select s.id into new.script_id from public.scripts s
    where s.owner_id = new.owner_id and s.title = new.title
      and not exists (select 1 from public.studio_pieces p where p.script_id = s.id)
    order by s.created_at desc limit 1;
  end if;
  if new.campaign_id is null and tg_op = 'INSERT' and new.script_id is not null then
    select s.campaign_id into new.campaign_id from public.scripts s where s.id = new.script_id;
  end if;
  new.on_hold := new.campaign_id is not null and public.campaign_waiting(new.campaign_id);
  return new;
end $$;
drop trigger if exists piece_connect on public.studio_pieces;
create trigger piece_connect before insert or update of campaign_id, on_hold on public.studio_pieces
  for each row execute function public.piece_connect();

create or replace function public.script_connect() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.studio_pieces set script_id = new.id, campaign_id = coalesce(campaign_id, new.campaign_id)
    where id = (select p.id from public.studio_pieces p where p.owner_id = new.owner_id and p.title = new.title and p.script_id is null
                order by p.archived_at nulls first, p.created_at limit 1);
  elsif new.title is distinct from old.title then
    update public.studio_pieces set title = new.title where script_id = new.id and title = old.title;
  end if;
  return null;
end $$;
drop trigger if exists script_connect on public.scripts;
create trigger script_connect after insert or update of title on public.scripts
  for each row execute function public.script_connect();

create or replace function public.piece_renamed() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.title is distinct from old.title then
    update public.scripts set title = new.title where id = new.script_id and title = old.title;
    update public.media_assets set notes = 'Guion: ' || new.title where owner_id = new.owner_id and notes = 'Guion: ' || old.title;
  end if;
  return null;
end $$;
drop trigger if exists piece_renamed on public.studio_pieces;
create trigger piece_renamed after update of title on public.studio_pieces
  for each row execute function public.piece_renamed();

create or replace function public.campaign_wakes() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_table_name = 'campaigns' then
    update public.studio_pieces p set on_hold = public.campaign_waiting(p.campaign_id) where p.campaign_id = new.id;
  else
    update public.studio_pieces p set on_hold = public.campaign_waiting(p.campaign_id)
    where p.campaign_id in (select c.id from public.campaigns c where c.opportunity_id = new.id);
  end if;
  return null;
end $$;
drop trigger if exists campaign_wakes on public.campaigns;
create trigger campaign_wakes after update of status, opportunity_id on public.campaigns
  for each row execute function public.campaign_wakes();
drop trigger if exists offer_wakes on public.opportunities;
create trigger offer_wakes after update of status on public.opportunities
  for each row execute function public.campaign_wakes();

create or replace function public.activate_campaign(p_campaign uuid, p_asks text default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare c public.campaigns; asks text := nullif(btrim(coalesce(p_asks, '')), '');
begin
  update public.campaigns set status = 'in_production',
    brief = nullif(concat_ws(E'\n\n', 'LO QUE PIDE LA MARCA' || E'\n' || asks, nullif(regexp_replace(coalesce(brief, ''), '^ESTADO:[^\n]*\n*', ''), '')), '')
  where id = p_campaign and status = 'planning' returning * into c;
  if c.id is null then raise exception 'Esa campaña no está en espera.'; end if;
  update public.opportunities set status = 'accepted' where id = c.opportunity_id;
  update public.brands set stage = 'active' where id = c.brand_id;
  update public.studio_pieces set notes = 'Ajusta el guion a lo que pide la marca antes de grabar.' where campaign_id = c.id and status = 'idea';
end $$;

revoke all on function public.campaign_waiting(uuid), public.activate_campaign(uuid, text) from public, anon;
revoke all on function public.piece_connect(), public.script_connect(), public.piece_renamed(), public.campaign_wakes() from public, anon, authenticated;
grant execute on function public.campaign_waiting(uuid), public.activate_campaign(uuid, text) to authenticated;

-- 0043_sideshift.sql

alter table public.interactions add column if not exists external_id text, add column if not exists from_brand boolean not null default false, add column if not exists seen boolean not null default true;
alter table public.opportunities add column if not exists external_id text, add column if not exists external_status text;
alter table public.contracts add column if not exists external_id text, add column if not exists external_status text;
alter table public.transactions add column if not exists external_id text;
create unique index if not exists interactions_external on public.interactions (owner_id, external_id);
create unique index if not exists opportunities_external on public.opportunities (owner_id, external_id);
create unique index if not exists contracts_external on public.contracts (owner_id, external_id);
create unique index if not exists transactions_external on public.transactions (owner_id, external_id);

create table if not exists public.sideshift_sync (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  last_at timestamptz not null default now(),
  held text,
  chats jsonb not null default '{}'
);
alter table public.sideshift_sync enable row level security;
drop policy if exists sideshift_sync_owner on public.sideshift_sync;
create policy sideshift_sync_owner on public.sideshift_sync for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.campaign_waiting(p_campaign uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.campaigns c left join public.opportunities o on o.id = c.opportunity_id
    where c.id = p_campaign and (c.status = 'cancelled' or (c.status = 'planning' and coalesce(o.status, '') <> 'accepted')))
$$;

update public.opportunities set external_id = substring(url from 'sideshift\.app/jobs/([A-Za-z0-9]+)')
where external_id is null and url ~ 'sideshift\.app/jobs/[A-Za-z0-9]+';
update public.contracts set external_id = substring(usage_terms from 'SideShift: ([A-Za-z0-9]{16,})')
where external_id is null and usage_terms ~ 'SideShift: [A-Za-z0-9]{16,}';

create or replace function public.sideshift_brand(p_owner uuid, p_name text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+-\s+managed$', '', 'i')); r uuid;
begin
  if n = '' then return null; end if;
  select id into r from public.brands where owner_id = p_owner and lower(name) = lower(n) order by created_at limit 1;
  if r is null then
    insert into public.brands (owner_id, name, stage, notes) values (p_owner, left(n, 120), 'prospect', 'Llegó por SideShift.') returning id into r;
  end if;
  return r;
end $$;

create or replace function public.sideshift_state() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((select jsonb_build_object('last_at', s.last_at, 'chats', s.chats) from public.sideshift_sync s limit 1), '{"last_at":null,"chats":{}}')
    || jsonb_build_object('jobs', coalesce((select jsonb_object_agg(o.external_id, coalesce(o.external_status, '')) from public.opportunities o where o.external_id is not null), '{}'),
      'sin_detalle', coalesce((select jsonb_agg(o.external_id) from public.opportunities o where o.external_id is not null and (coalesce(btrim(o.notes), '') = '' or o.notes ~ '^PAGO\n• [^\n]*$')), '[]'))
$$;

create or replace function public.sync_sideshift(p jsonb, p_first boolean default false) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select owner_id from public.portfolio_settings limit 1);
  x jsonb; b uuid; o public.opportunities; was text; st text; at timestamptz; n int; news jsonb := '[]';
begin
  if me is null then raise exception 'No encontré la cuenta.'; end if;
  for x in select * from jsonb_array_elements(coalesce(p->'applications', '[]')) loop
    continue when coalesce(x->>'jobId', '') = '';
    st := x->>'status'; at := coalesce((x->>'appliedAt')::timestamptz, now());
    select * into o from public.opportunities where owner_id = me and external_id = x->>'jobId';
    if o.id is null then
      b := public.sideshift_brand(me, x->>'brand');
      insert into public.opportunities (owner_id, brand_id, title, source, url, status, notes, external_id, external_status)
      values (me, b, left(coalesce(x->>'title', 'Oferta de SideShift'), 200), 'SideShift', 'https://app.sideshift.app/jobs/' || (x->>'jobId'),
        case when st = 'Rejected' then 'rejected' when st = 'Withdrawn' then 'expired' when st = 'Accepted' and p_first then 'accepted' else 'applied' end, coalesce(nullif(btrim(x->>'notes'), ''), case when x->>'pay' <> '' then E'PAGO\n• ' || (x->>'pay') end), x->>'jobId', st)
      returning * into o;
      update public.brands set stage = case when st in ('Rejected', 'Withdrawn') then 'closed' else 'contacted' end where id = b and stage = 'prospect';
      was := st;
      if not p_first then news := news || jsonb_build_object('brand', x->>'brand', 'what', 'postulacion'); end if;
    else
      was := o.external_status;
      update public.opportunities set external_status = st,
        status = case when st = 'Rejected' then 'rejected' when st = 'Withdrawn' then 'expired' else status end,
        
        notes = case when nullif(btrim(x->>'notes'), '') is not null and (coalesce(btrim(notes), '') = '' or notes = E'PAGO\n• ' || (x->>'pay')) then btrim(x->>'notes') else notes end
      where id = o.id;
    end if;
    if o.brand_id is null then continue; end if;
    
    update public.interactions i set external_id = 'app-' || (x->>'jobId') where i.brand_id = o.brand_id and i.external_id is null
      and i.summary like 'Postulación enviada%' and abs(extract(epoch from i.happened_at - at)) < 86400
      and not exists (select 1 from public.interactions q where q.owner_id = me and q.external_id = 'app-' || (x->>'jobId'));
    if not exists (select 1 from public.interactions q where q.owner_id = me and q.external_id = 'app-' || (x->>'jobId')) then
      insert into public.interactions (owner_id, brand_id, kind, summary, happened_at, external_id)
      values (me, o.brand_id, 'dm', 'Postulación enviada por SideShift', at, 'app-' || (x->>'jobId')) on conflict do nothing;
    end if;
    if was is distinct from st and was is not null and not p_first then
      insert into public.interactions (owner_id, brand_id, kind, summary, external_id) values (me, o.brand_id, 'note',
        case st when 'Accepted' then 'Te aceptaron en SideShift' when 'Rejected' then 'SideShift: no te escogieron para esta campaña' when 'Viewed' then 'La marca vio tu postulación' when 'Withdrawn' then 'Postulación retirada' else 'SideShift: ' || st end,
        'st-' || (x->>'jobId') || '-' || st) on conflict do nothing;
      news := news || jsonb_build_object('brand', x->>'brand', 'what', st);
    end if;
    if st = 'Rejected' then
      update public.brands set stage = 'closed' where id = o.brand_id and stage in ('prospect', 'contacted')
        and not exists (select 1 from public.opportunities q where q.brand_id = o.brand_id and q.status not in ('rejected', 'expired'));
    end if;
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p->'contracts', '[]')) loop
    continue when coalesce(x->>'id', '') = '';
    if coalesce(x->>'status', '') not in ('pending', 'active', 'completed') then
      update public.contracts set external_status = x->>'status', status = 'expired' where owner_id = me and external_id = x->>'id';
      continue;
    end if;
    select brand_id into b from public.opportunities where owner_id = me and external_id = x->>'jobId';
    b := coalesce(b, public.sideshift_brand(me, x->>'brand'));
    insert into public.contracts (owner_id, brand_id, title, status, signed_on, usage_terms, external_id, external_status)
    values (me, b, left('SideShift · ' || coalesce(x->>'campaign', 'Contrato'), 200), case when x->>'status' = 'pending' then 'sent' else 'signed' end, (x->>'createdAt')::timestamptz::date,
      concat_ws(E'\n', x->>'pay', (select string_agg('• ' || t, E'\n') from jsonb_array_elements_text(coalesce(x->'terms', '[]')) t)), x->>'id', x->>'status')
    on conflict (owner_id, external_id) do update set external_status = excluded.external_status, status = excluded.status;
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p->'messages', '[]')) loop
    continue when coalesce(x->>'id', '') = '' or btrim(coalesce(x->>'text', '')) = '' or btrim(x->>'text') ~ '^https?://\S+$';
    b := public.sideshift_brand(me, x->>'brand');
    continue when b is null;
    update public.brands set stage = 'contacted' where id = b and stage = 'prospect';
    
    if coalesce((x->>'mine')::boolean, false) then
      update public.interactions i set external_id = 'msg-' || (x->>'id'), summary = left(btrim(x->>'text'), 6000) where i.id = (
        select q.id from public.interactions q where q.brand_id = b and q.kind = 'dm' and q.external_id is null and abs(extract(epoch from q.happened_at - (x->>'at')::timestamptz)) < 120 limit 1)
        and not exists (select 1 from public.interactions q where q.owner_id = me and q.external_id = 'msg-' || (x->>'id'));
    end if;
    insert into public.interactions (owner_id, brand_id, kind, summary, happened_at, external_id, from_brand, seen)
    values (me, b, 'dm', left(btrim(x->>'text'), 6000), (x->>'at')::timestamptz, 'msg-' || (x->>'id'), not coalesce((x->>'mine')::boolean, false), coalesce((x->>'mine')::boolean, false) or p_first)
    on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 and not p_first and not coalesce((x->>'mine')::boolean, false) then news := news || jsonb_build_object('brand', x->>'brand', 'what', 'mensaje'); end if;
  end loop;
  
  update public.interactions i set seen = true where i.owner_id = me and not i.seen
    and exists (select 1 from public.interactions r where r.brand_id = i.brand_id and not r.from_brand and r.external_id like 'msg-%' and r.happened_at > i.happened_at);

  for x in select * from jsonb_array_elements(coalesce(p->'payments', '[]')) loop
    continue when coalesce(x->>'id', '') = '' or coalesce((x->>'amount')::numeric, 0) <= 0;
    insert into public.transactions (owner_id, brand_id, kind, amount, currency, status, category, description, occurred_on, external_id)
    values (me, public.sideshift_brand(me, x->>'brand'), 'income', (x->>'amount')::numeric, 'USD', 'paid', 'SideShift', left('SideShift · ' || coalesce(x->>'campaign', x->>'brand'), 200), (x->>'at')::timestamptz::date, x->>'id')
    on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then news := news || jsonb_build_object('brand', x->>'brand', 'what', 'pago'); end if;
  end loop;

  
  insert into public.sideshift_sync (owner_id, last_at, held, chats)
  values (me, now(), nullif(left(regexp_replace(coalesce(p->>'held', ''), '[0-9]{3,}', '', 'g'), 300), ''), coalesce(p->'chats', '{}'))
  on conflict (owner_id) do update set last_at = now(), held = case when p ? 'held' then excluded.held else public.sideshift_sync.held end, chats = public.sideshift_sync.chats || excluded.chats;
  return jsonb_build_object('ok', true, 'news', news);
end $$;
revoke all on function public.sync_sideshift(jsonb, boolean), public.sideshift_state(), public.sideshift_brand(uuid, text) from public, anon, authenticated;

-- 0044_revision_contratos.sql

alter table public.contracts add column if not exists review jsonb;

create or replace function public.contracts_to_review() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(t), '[]') from (
    select c.external_id as id, c.title from public.contracts c
    where c.external_id is not null and c.external_id not like 'mail-%' and c.external_status in ('pending', 'active')
      and (c.review is null or (c.external_status = 'pending' and (c.review->>'at')::timestamptz < now() - interval '7 days'))
    order by c.review is not null, c.created_at desc limit 5) t
$$;

create or replace function public.save_contract_review(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select owner_id from public.portfolio_settings limit 1);
  x jsonb; r jsonb; b uuid; n int; done int := 0; k text; who text;
begin
  if me is null then raise exception 'No encontré la cuenta.'; end if;
  for x in select * from jsonb_array_elements(case jsonb_typeof(p) when 'array' then p else jsonb_build_array(p) end) loop
    r := x->'review';
    continue when jsonb_typeof(r) is distinct from 'object' or length(r::text) > 20000;
    r := r || jsonb_build_object('at', now(), 'v', 1);
    if coalesce(x->>'id', '') <> '' then
      update public.contracts set review = r, updated_at = now() where owner_id = me and external_id = x->>'id';
    elsif coalesce(x->>'mail', '') <> '' and btrim(coalesce(x->>'brand', '')) <> '' then
      k := 'mail-' || left(x->>'mail', 80); who := left(btrim(x->>'brand'), 120);
      select id into b from public.brands where owner_id = me and lower(name) = lower(who) order by created_at limit 1;
      if b is null then
        insert into public.brands (owner_id, name, stage, notes) values (me, who, 'contacted', 'Mandó un contrato por correo.') returning id into b;
      end if;
      insert into public.contracts (owner_id, brand_id, title, status, external_id, external_status, review)
      values (me, b, left(coalesce(nullif(btrim(x->>'title'), ''), 'Contrato por correo'), 200), 'sent', k, 'received', r)
      on conflict (owner_id, external_id) do update set review = excluded.review, updated_at = now();
    else continue;
    end if;
    get diagnostics n = row_count;
    done := done + n;
  end loop;
  return jsonb_build_object('ok', true, 'saved', done);
end $$;
revoke all on function public.contracts_to_review(), public.save_contract_review(jsonb) from public, anon, authenticated;

-- 0046_vender_mi_centro.sql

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

-- Lo propio de la edición que se vende: muchas dueñas en la misma base, cada una con lo suyo.

-- 1. Quién tiene acceso. La cuenta solo se crea si el correo está aquí: aunque alguien use la llave pública, no puede registrarse.
create table public.invites (
  email text primary key check (email = lower(btrim(email)) and char_length(email) <= 200),
  created_at timestamptz not null default now()
);
create table public.members (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  handle text unique check (handle ~ '^[a-z0-9][a-z0-9-]{2,29}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.invites enable row level security;
alter table public.members enable row level security;
revoke all on public.invites, public.members from anon, authenticated;
grant select on public.members to authenticated;
create policy members_own on public.members for select to authenticated using (owner_id = (select auth.uid()));

create function public.only_invited() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invites i where i.email = lower(btrim(coalesce(new.email, '')))) then
    raise exception 'sin acceso';
  end if;
  return new;
end $$;
create function public.new_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (owner_id, email) values (new.id, lower(btrim(new.email))) on conflict do nothing;
  return new;
end $$;
revoke all on function public.only_invited(), public.new_member() from public, anon, authenticated;
create trigger only_invited before insert or update of email on auth.users for each row execute function public.only_invited();
create trigger new_member after insert on auth.users for each row execute function public.new_member();

create function public.is_member() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.owner_id = auth.uid() and m.active)
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- 2. Lo que no se vende.
drop function if exists public.sync_sideshift(jsonb, boolean), public.sideshift_state(), public.sideshift_brand(uuid, text), public.contracts_to_review(), public.save_contract_review(jsonb), public.backup_tables();
drop table if exists public.drive_tokens, public.recovery_requests;

-- 3. Página pública de cada una: /c/<nombre>. La app manda ese nombre en la cabecera `x-vitrina`; sin él no se ve nada de nadie.
create function public.vitrina_owner() returns uuid language sql stable security definer set search_path = '' as $$
  select m.owner_id from public.members m
  where m.active and m.handle = lower(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-vitrina', ''))
$$;
revoke all on function public.vitrina_owner() from public;
grant execute on function public.vitrina_owner() to anon, authenticated;

drop policy if exists portfolio_items_public_read on public.portfolio_items;
drop policy if exists portfolio_settings_public_read on public.portfolio_settings;
drop policy if exists media_assets_public_portfolio on public.media_assets;
drop policy if exists media_kits_public_read on public.media_kits;
drop policy if exists link_pages_public_read on public.link_pages;
create policy portfolio_items_public_read on public.portfolio_items for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy portfolio_settings_public_read on public.portfolio_settings for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy media_kits_public_read on public.media_kits for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy link_pages_public_read on public.link_pages for select to anon using (is_published and owner_id = (select public.vitrina_owner()));

create or replace function public.portfolio_events_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.owner_id := public.vitrina_owner();
  if new.owner_id is null then return null; end if;
  new.created_at := now();
  if (select count(*) from public.portfolio_events e where e.visit = new.visit) >= 80 then return null; end if;
  if (select count(*) from public.portfolio_events e where e.owner_id = new.owner_id and e.created_at > now() - interval '1 hour') >= 1000 then return null; end if;
  return new;
end $$;

create function public.set_handle(p text) returns text language plpgsql security definer set search_path = '' as $$
declare h text := lower(btrim(coalesce(p, '')));
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  if h !~ '^[a-z0-9][a-z0-9-]{2,29}$' then raise exception 'Usa de 3 a 30 letras o números, sin espacios ni acentos.'; end if;
  if h in ('admin', 'centro', 'legal', 'links', 'media-kit', 'soporte', 'ayuda', 'login') then raise exception 'Ese nombre no se puede usar. Prueba con otro.'; end if;
  begin
    update public.members set handle = h where owner_id = auth.uid();
  exception when unique_violation then raise exception 'Ese nombre ya lo tiene otra persona. Prueba con otro.';
  end;
  return h;
end $$;
revoke all on function public.set_handle(text) from public, anon;
grant execute on function public.set_handle(text) to authenticated;

-- Formulario de la página pública: cae en Solicitudes de su dueña y crea la oportunidad.
create function public.send_inquiry(p jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare o uuid := public.vitrina_owner(); n text := left(btrim(coalesce(p ->> 'name', '')), 120); m text := left(btrim(coalesce(p ->> 'message', '')), 4000);
  e text := left(lower(btrim(coalesce(p ->> 'email', ''))), 200);
begin
  if o is null or not exists (select 1 from public.portfolio_settings s where s.owner_id = o and s.is_published) then raise exception 'Esta página ya no recibe mensajes.'; end if;
  -- Trampa para robots: contesta que sí y no guarda nada.
  if coalesce(p ->> 'website2', '') <> '' or coalesce((p ->> 'ms')::numeric, 0) < 2500 then return true; end if;
  if n = '' or char_length(m) < 10 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Revisa tu nombre, tu correo y tu mensaje.'; end if;
  if (select count(*) from public.inquiries i where i.owner_id = o and i.created_at > now() - interval '1 hour') >= 10 then raise exception 'Hay muchos mensajes ahora. Prueba en un rato.'; end if;
  insert into public.inquiries (owner_id, name, email, brand, kind, message, lang)
  values (o, n, e, nullif(left(btrim(coalesce(p ->> 'brand', '')), 160), ''), nullif(left(btrim(coalesce(p ->> 'kind', '')), 160), ''), m, case when p ->> 'lang' = 'en' then 'en' else 'es' end);
  return true;
end $$;
revoke all on function public.send_inquiry(jsonb) from public;
grant execute on function public.send_inquiry(jsonb) to anon, authenticated;

-- 4. Archivos: cada una en su carpeta y con su tope, para que nadie llene el espacio de todas.
create function public.my_space() returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o where (storage.foldername(o.name))[1] = auth.uid()::text
$$;
revoke all on function public.my_space() from public, anon;
grant execute on function public.my_space() to authenticated;
drop policy if exists "owner rw private buckets" on storage.objects;
drop policy if exists studio_files_owner on storage.objects;
create policy mine_read on storage.objects for select to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()));
create policy mine_delete on storage.objects for delete to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()));
create policy mine_insert on storage.objects for insert to authenticated with check ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()) and (select public.my_space()) < 62914560);
create policy mine_update on storage.objects for update to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()))
  with check ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.my_space()) < 62914560);
update storage.buckets set file_size_limit = 26214400;

-- 5. Conexión con Claude u otra IA: un enlace secreto por persona. Lee poco y solo propone; aprobar es siempre de ella.
create table public.claude_links (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  hour_at timestamptz not null default now(),
  hour_n int not null default 0
);
alter table public.claude_links enable row level security;
revoke all on public.claude_links from anon, authenticated;
grant select (owner_id, created_at, used_at) on public.claude_links to authenticated;
grant delete on public.claude_links to authenticated;
create policy claude_links_read on public.claude_links for select to authenticated using (owner_id = (select auth.uid()));
create policy claude_links_delete on public.claude_links for delete to authenticated using (owner_id = (select auth.uid()));
create function public.hash_of(p text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
/* El secreto se enseña una vez; aquí solo queda su huella. Crear otro apaga el anterior. */
create function public.new_claude_link() returns text language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  insert into public.claude_links (owner_id, token_hash) values (auth.uid(), public.hash_of(t))
  on conflict (owner_id) do update set token_hash = excluded.token_hash, created_at = now(), used_at = null, hour_n = 0;
  return t;
end $$;
revoke all on function public.new_claude_link() from public, anon;
grant execute on function public.new_claude_link() to authenticated;

create function public.team_package(o uuid, a jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare id_ uuid; k text := case when a ->> 'tipo' = 'marca' then 'brand' else 'content' end; d jsonb; s record; v int; old public.agent_packages;
begin
  if btrim(coalesce(a ->> 'titulo', '')) = '' then raise exception 'Falta el título.'; end if;
  if k = 'content' then
    if btrim(coalesce(a ->> 'guion', '')) = '' then raise exception 'Falta el guion.'; end if;
    d := jsonb_strip_nulls(jsonb_build_object('hook', a ->> 'gancho', 'script', a ->> 'guion', 'story', a ->> 'historia', 'cover_text', a ->> 'texto_portada', 'hooks_alt', a ->> 'otros_ganchos', 'shot_list', a ->> 'tomas',
      'format', a ->> 'formato', 'platform', a ->> 'plataforma', 'duration', a ->> 'duracion', 'cta', a ->> 'cierre', 'post', a ->> 'post', 'post_caption', a ->> 'caption_post', 'carousel', a ->> 'carrusel', 'carousel_caption', a ->> 'caption_carrusel', 'sources', a ->> 'fuentes', 'language', a ->> 'idioma'));
  else
    if btrim(coalesce(a ->> 'marca', '')) = '' or btrim(coalesce(a ->> 'mensaje', '')) = '' then raise exception 'Falta la marca o el mensaje.'; end if;
    d := jsonb_strip_nulls(jsonb_build_object('brand', a ->> 'marca', 'website', a ->> 'web', 'category', a ->> 'categoria', 'url', a ->> 'enlace', 'to_email', a ->> 'correo', 'subject', a ->> 'asunto', 'body', a ->> 'mensaje', 'language', a ->> 'idioma'));
  end if;
  if pg_column_size(a) > 60000 then raise exception 'Es demasiado texto para un solo paquete.'; end if;
  if (select count(*) from public.agent_packages p where p.owner_id = o and p.status = 'review') >= 30 then raise exception 'Ya hay 30 trabajos por aprobar. Primero hay que revisar esos.'; end if;
  if coalesce(a ->> 'id', '') ~ '^[0-9a-f-]{36}$' then
    select * into old from public.agent_packages p where p.id = (a ->> 'id')::uuid and p.owner_id = o and p.status in ('requested', 'changes');
    if old.id is null then raise exception 'Ese pedido no existe o ya no está esperando.'; end if;
    v := case when old.status = 'requested' then old.version else old.version + 1 end;
    update public.agent_packages set kind = k, status = 'review', title = left(btrim(a ->> 'titulo'), 200), summary = left(a ->> 'resumen', 1000), data = d, version = v, updated_at = now() where id = old.id;
    id_ := old.id;
  else
    v := 1;
    insert into public.agent_packages (owner_id, kind, status, title, summary, data) values (o, k, 'review', left(btrim(a ->> 'titulo'), 200), left(a ->> 'resumen', 1000), d) returning id into id_;
  end if;
  for s in select key, value from jsonb_each_text(case when jsonb_typeof(a -> 'equipo') = 'object' then a -> 'equipo' else '{}'::jsonb end) loop
    if s.key in ('alma', 'maya', 'cleo', 'nova', 'vera') and btrim(s.value) <> '' then
      insert into public.agent_steps (owner_id, package_id, agent, version, content) values (o, id_, s.key, v, left(s.value, 12000)) on conflict (package_id, agent, version) do update set content = excluded.content;
    end if;
  end loop;
  return id_;
end $$;
revoke all on function public.team_package(uuid, jsonb) from public, anon, authenticated;
/* Para pegar a mano lo que hizo cualquier IA, sin conectar nada. */
create function public.paste_package(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  return public.team_package(auth.uid(), p);
end $$;
revoke all on function public.paste_package(jsonb) from public, anon;
grant execute on function public.paste_package(jsonb) to authenticated;

create function public.claude_call(p_token text, p_tool text, p_args jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare o uuid; l public.claude_links; a jsonb := coalesce(p_args, '{}'); r jsonb; d timestamptz;
begin
  select c.* into l from public.claude_links c join public.members m on m.owner_id = c.owner_id and m.active where c.token_hash = public.hash_of(coalesce(p_token, '')) for update of c;
  if l.owner_id is null then return jsonb_build_object('denied', true); end if;
  if l.hour_at < now() - interval '1 hour' then l.hour_at := now(); l.hour_n := 0; end if;
  if l.hour_n >= 300 then return jsonb_build_object('error', 'Demasiadas consultas en una hora. Prueba más tarde.'); end if;
  update public.claude_links set used_at = now(), hour_at = l.hour_at, hour_n = l.hour_n + 1 where owner_id = l.owner_id;
  o := l.owner_id;
  begin
    case p_tool
      when 'hola' then r := '"ok"';
      when 'leer_mi_marca' then
        select jsonb_build_object('nombre', (select s.preferences ->> 'name' from public.settings s where s.owner_id = o), 'marca', (select s.preferences ->> 'brand' from public.settings s where s.owner_id = o),
          'notas', coalesce(jsonb_agg(jsonb_build_object('seccion', b.section, 'texto', left(b.body, 3000)) order by b.section, b.created_at), '[]')) into r
        from (select * from public.brand_notes n where n.owner_id = o order by n.created_at desc limit 200) b;
      when 'ver_pendientes' then
        select jsonb_build_object(
          'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'tema', p.title, 'estado', case p.status when 'requested' then 'pedido nuevo' else 'pidió cambios' end, 'cambios', p.feedback, 'para', p.feedback_agent, 'version_anterior', case when p.status = 'changes' then p.data end) order by p.updated_at), '[]') from public.agent_packages p where p.owner_id = o and p.status in ('requested', 'changes')),
          'por_aprobar', (select coalesce(jsonb_agg(p.title), '[]') from public.agent_packages p where p.owner_id = o and p.status = 'review'),
          'descartados', (select coalesce(jsonb_agg(jsonb_build_object('tema', x.title, 'motivo', x.feedback)), '[]') from (select * from public.agent_packages p where p.owner_id = o and p.status = 'discarded' order by p.updated_at desc limit 25) x)) into r;
      when 'ver_calendario' then
        d := coalesce(nullif(a ->> 'desde', '')::date, current_date);
        select coalesce(jsonb_agg(jsonb_build_object('fecha', c.starts_at, 'titulo', c.title, 'tipo', c.kind, 'hecho', c.done) order by c.starts_at), '[]') into r
        from (select * from public.calendar_items k where k.owner_id = o and k.starts_at >= d and k.starts_at < d + interval '45 days' order by k.starts_at limit 150) c;
      when 'ver_guiones' then
        select coalesce(jsonb_agg(jsonb_build_object('titulo', s.title, 'gancho', s.hook, 'guion', case when a ->> 'titulo' is null then null else s.body end)), '[]') into r
        from (select * from public.scripts q where q.owner_id = o and (a ->> 'titulo' is null or q.title ilike '%' || (a ->> 'titulo') || '%') order by q.created_at desc limit case when a ->> 'titulo' is null then 60 else 3 end) s;
      when 'ver_resultados' then
        select coalesce(jsonb_agg(to_jsonb(v) - 'owner_id' - 'id'), '[]') into r from (select * from public.video_results q where q.owner_id = o order by q.created_at desc limit 40) v;
      when 'guardar_idea' then
        if btrim(coalesce(a ->> 'titulo', '')) = '' then raise exception 'Falta el título.'; end if;
        if (select count(*) from public.content_ideas i where i.owner_id = o and i.created_at > now() - interval '1 day') >= 60 then raise exception 'Ya guardaste 60 ideas hoy.'; end if;
        insert into public.content_ideas (owner_id, title, body) values (o, left(btrim(a ->> 'titulo'), 200), left(a ->> 'nota', 4000));
        r := '"Guardada en Ideas."';
      when 'guardar_paquete' then
        r := jsonb_build_object('id', public.team_package(o, a), 'aviso', 'Quedó en Tu equipo, por aprobar. Nada se publica ni se envía solo.');
      else raise exception 'No tengo esa herramienta.';
    end case;
  exception when others then return jsonb_build_object('error', case when sqlstate = 'P0001' then sqlerrm else 'No pude con esos datos. Revisa y prueba otra vez.' end);
  end;
  return jsonb_build_object('ok', r);
end $$;
revoke all on function public.claude_call(text, text, jsonb) from public, authenticated;
grant execute on function public.claude_call(text, text, jsonb) to anon;

-- 6. Avisos al teléfono: a la hora de cada tarea y cuando escribe una marca. Solo donde hay pg_cron y pg_net (Supabase).
create function public.inquiry_notice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_subscriptions s where s.owner_id = new.owner_id) then
    perform net.http_post(url := 'https://ctlplfezniqkjnveoigc.supabase.co/functions/v1/avisos', headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('action', 'inquiry', 'owner', new.owner_id, 'brand', coalesce(new.brand, new.name), 'token', (select token from public.app_tokens where name = 'cron')));
  end if;
  return null;
exception when others then return null;
end $$;
revoke all on function public.inquiry_notice() from public, anon, authenticated;
create trigger inquiry_notice after insert on public.inquiries for each row execute function public.inquiry_notice();
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.schedule('avisos-a-la-hora', '*/5 * * * *', $job$select net.http_post(
      url := 'https://ctlplfezniqkjnveoigc.supabase.co/functions/v1/avisos',
      body := jsonb_build_object('action', 'due', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb
    ) where exists (
      select 1 from public.calendar_items c join public.push_subscriptions s on s.owner_id = c.owner_id where not c.done and c.starts_at <= now() and c.starts_at > now() - interval '30 minutes'
        and c.reminded_for is distinct from c.starts_at
    )$job$);
  end if;
end $do$;

-- 7. Quien ya no tiene acceso no lee ni escribe, aunque su sesión siga abierta.
do $$ declare t text; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = 'owner_id' and not a.attisdropped
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'members' loop
    execute format('create policy solo_con_acceso on public.%I as restrictive for all to authenticated using ((select public.is_member())) with check ((select public.is_member()))', t);
  end loop;
end $$;

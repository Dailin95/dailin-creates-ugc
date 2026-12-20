-- Email Studio: borradores con diseño, estados, historial. Nada se envía desde aquí.
alter table public.email_drafts
  add column if not exists brand_name text,
  add column if not exists contact_name text,
  add column if not exists from_name text default 'Dailin Creates UGC',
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

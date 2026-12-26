-- Centro de links público (/links). Nace oculto: solo se ve cuando Dailin lo publica desde el Centro.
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

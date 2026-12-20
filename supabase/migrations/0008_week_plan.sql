-- Plan de la semana: qué grabar cada día (ligado a una pieza real) y a qué aplicar. Ya aplicada en Supabase.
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

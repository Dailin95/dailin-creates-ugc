-- Plan único: el calendario es la única lista de fechas (grabar, editar, publicar) y va ligado a la pieza.
alter table public.calendar_items add column if not exists piece_id uuid references public.studio_pieces(id) on delete cascade;
create unique index if not exists calendar_items_piece_kind on public.calendar_items (piece_id, kind) where piece_id is not null;

-- Ritmo: qué día graba y qué días publica (0 = domingo … 6 = sábado).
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

-- La etapa de la pieza decide qué está hecho en el calendario.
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

-- Marcar en el calendario mueve la pieza de etapa.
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
grant execute on function public.plan_recompute(uuid, text) to authenticated, service_role;

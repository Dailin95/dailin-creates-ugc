-- Archivo de piezas y posts: salen de todas las listas y del calendario sin borrarse, y vuelven con sus fechas.
-- `studio_pieces` y `calendar_items` ya tienen RLS por dueña; las funciones corren con los permisos de quien llama.
-- Estas tres ya existían en la base, pero no estaban en ninguna migración.
alter table public.calendar_items add column if not exists cover_path text, add column if not exists video_url text, add column if not exists caption text;
alter table public.studio_pieces add column if not exists archived_at timestamptz;
alter table public.studio_pieces add column if not exists archived_dates jsonb not null default '[]'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'studio_pieces_archived_dates_shape') then
    alter table public.studio_pieces add constraint studio_pieces_archived_dates_shape check (jsonb_typeof(archived_dates) = 'array');
  end if;
end $$;

-- Guarda las fechas pendientes dentro de la pieza y las quita del calendario, con el post y el carrusel que acompañan a ese reel.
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

-- Una publicación sin pieza (el post o el carrusel que acompaña a un reel) se guarda en una pieza propia.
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

-- Vuelve a su etapa con sus fechas. Si ya pasaron, se corren semanas enteras: mismo día y misma hora.
-- Devuelve la primera fecha, o nada si no tenía.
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

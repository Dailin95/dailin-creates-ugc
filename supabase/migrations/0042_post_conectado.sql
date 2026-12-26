-- Cada pieza sabe cuál es su guion y de qué campaña es. Antes solo las unía el título.
-- `on_hold`: es de una marca que todavía no acepta. Lo pone la base de datos; la app no lo escribe.
alter table public.studio_pieces
  add column if not exists script_id uuid references public.scripts(id) on delete set null,
  add column if not exists campaign_id uuid references public.campaigns(id) on delete set null,
  add column if not exists on_hold boolean not null default false;
create index if not exists studio_pieces_script_idx on public.studio_pieces (script_id);
create index if not exists studio_pieces_campaign_idx on public.studio_pieces (campaign_id);

/* Una campaña espera mientras está en planeación y su oferta no está aceptada. */
create or replace function public.campaign_waiting(p_campaign uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.campaigns c left join public.opportunities o on o.id = c.opportunity_id
    where c.id = p_campaign and c.status = 'planning' and coalesce(o.status, '') <> 'accepted')
$$;

-- Lo que ya existe: por título, y si dos piezas se llaman igual, el guion es del video y no del post de una imagen.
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

/* Cambiar el nombre de la pieza cambia el de su guion y no pierde sus videos grabados. */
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

/* «Me aceptaron»: activa la campaña, su oferta y su marca de una vez, y guarda lo que pide la marca. */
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

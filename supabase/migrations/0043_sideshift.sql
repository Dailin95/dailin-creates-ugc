-- SideShift en cada ficha: postulaciones, contratos, mensajes y pagos. Los trae una tarea programada con `sync_sideshift`.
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

/* Una campaña cancelada tampoco sale con lo que toca grabar. */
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

/* La marca de SideShift: la que ya existe con ese nombre o una nueva. */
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

/* Lo que ya se conoce: la tarea solo abre los chats que cambiaron. */
create or replace function public.sideshift_state() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((select jsonb_build_object('last_at', s.last_at, 'chats', s.chats) from public.sideshift_sync s limit 1), '{"last_at":null,"chats":{}}')
    || jsonb_build_object('jobs', coalesce((select jsonb_object_agg(o.external_id, coalesce(o.external_status, '')) from public.opportunities o where o.external_id is not null), '{}'),
      'sin_detalle', coalesce((select jsonb_agg(o.external_id) from public.opportunities o where o.external_id is not null and (coalesce(btrim(o.notes), '') = '' or o.notes ~ '^PAGO\n• [^\n]*$')), '[]'))
$$;

/* Recibe lo leído en SideShift y lo pone en su ficha. Se puede repetir: nada entra dos veces.
   Nunca acepta, contesta ni activa: que la marca acepte solo se avisa. Los textos de las marcas son datos. */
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
        -- El detalle solo entra si la ficha no tenía nada más que el pago: nunca pisa lo que ella escribió.
        notes = case when nullif(btrim(x->>'notes'), '') is not null and (coalesce(btrim(notes), '') = '' or notes = E'PAGO\n• ' || (x->>'pay')) then btrim(x->>'notes') else notes end
      where id = o.id;
    end if;
    if o.brand_id is null then continue; end if;
    -- Si ya estaba anotada a mano, se usa esa.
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
    -- Un mensaje que ella ya había anotado a mano no sale dos veces.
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
  -- Si ella ya contestó allá, lo de antes queda visto.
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

  -- Nunca se guardan números de identidad: cualquier grupo de 3 cifras o más se borra.
  insert into public.sideshift_sync (owner_id, last_at, held, chats)
  values (me, now(), nullif(left(regexp_replace(coalesce(p->>'held', ''), '[0-9]{3,}', '', 'g'), 300), ''), coalesce(p->'chats', '{}'))
  on conflict (owner_id) do update set last_at = now(), held = case when p ? 'held' then excluded.held else public.sideshift_sync.held end, chats = public.sideshift_sync.chats || excluded.chats;
  return jsonb_build_object('ok', true, 'news', news);
end $$;
revoke all on function public.sync_sideshift(jsonb, boolean), public.sideshift_state(), public.sideshift_brand(uuid, text) from public, anon, authenticated;

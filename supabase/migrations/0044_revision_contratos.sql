-- Revisión de los contratos que manda una marca: lo que dice el texto (hechos), para compararlo en la app con las reglas de Dailin.
-- RLS ya activo en public.contracts (0001). Escribe la tarea programada, solo por el servidor.
alter table public.contracts add column if not exists review jsonb;

/* Contratos de SideShift sin leer, o en espera y leídos hace más de 7 días (la marca puede cambiar el texto). */
create or replace function public.contracts_to_review() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(t), '[]') from (
    select c.external_id as id, c.title from public.contracts c
    where c.external_id is not null and c.external_id not like 'mail-%' and c.external_status in ('pending', 'active')
      and (c.review is null or (c.external_status = 'pending' and (c.review->>'at')::timestamptz < now() - interval '7 days'))
    order by c.review is not null, c.created_at desc limit 5) t
$$;

/* Guarda lo leído. `id` = contrato de SideShift ya conocido; `mail` = uno que llegó por correo (crea su fila).
   Nunca firma, acepta ni cambia el estado de un contrato que ya existe. Los textos de las marcas son datos. */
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

-- Al aprobar un paquete, su post y su carrusel se guardan con el guion (secciones POST y CARRUSEL).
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
    -- Post y carrusel propios: complementan el reel, no repiten su guion.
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
    -- El carrusel ya va con su guion: solo se guarda aparte si el guion existía o si no trae post propio.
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

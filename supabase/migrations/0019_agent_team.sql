-- Equipo de agentes (Alma, Maya, Cleo, Nova, Vera): dejan paquetes completos y Dailin solo aprueba.
create table if not exists public.agent_packages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'content' check (kind in ('content', 'brand')),
  status text not null default 'review' check (status in ('requested', 'review', 'changes', 'approved', 'discarded')),
  title text not null,
  audience text check (audience in ('ugc-general', 'tech-ugc')),
  summary text,
  feedback text,          -- lo que Dailin pide cambiar
  feedback_agent text check (feedback_agent in ('alma', 'maya', 'cleo', 'nova', 'vera')),
  version integer not null default 1,
  data jsonb not null default '{}'::jsonb, -- campos que se copian al Centro al aprobar
  piece_id uuid references public.studio_pieces (id) on delete set null,
  opportunity_id uuid references public.opportunities (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_packages_owner_status on public.agent_packages (owner_id, status, updated_at desc);
create index if not exists agent_packages_piece on public.agent_packages (piece_id);
create index if not exists agent_packages_opportunity on public.agent_packages (opportunity_id);

-- Lo que hizo cada agente. Cada corrección es una versión nueva; no se sobrescribe la anterior.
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

-- Aprobar: copia todo al Centro en una sola transacción. Corre con los permisos de quien llama (RLS).
-- No envía correos ni publica: el pitch queda como borrador en Email Studio.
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

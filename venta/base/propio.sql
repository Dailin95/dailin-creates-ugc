-- Lo propio de la edición que se vende: muchas dueñas en la misma base, cada una con lo suyo.

-- 1. Quién tiene acceso. La cuenta solo se crea si el correo está aquí: aunque alguien use la llave pública, no puede registrarse.
create table public.invites (
  email text primary key check (email = lower(btrim(email)) and char_length(email) <= 200),
  created_at timestamptz not null default now()
);
create table public.members (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  handle text unique check (handle ~ '^[a-z0-9][a-z0-9-]{2,29}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.invites enable row level security;
alter table public.members enable row level security;
revoke all on public.invites, public.members from anon, authenticated;
grant select on public.members to authenticated;
create policy members_own on public.members for select to authenticated using (owner_id = (select auth.uid()));

create function public.only_invited() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invites i where i.email = lower(btrim(coalesce(new.email, '')))) then
    raise exception 'sin acceso';
  end if;
  return new;
end $$;
create function public.new_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (owner_id, email) values (new.id, lower(btrim(new.email))) on conflict do nothing;
  return new;
end $$;
revoke all on function public.only_invited(), public.new_member() from public, anon, authenticated;
create trigger only_invited before insert or update of email on auth.users for each row execute function public.only_invited();
create trigger new_member after insert on auth.users for each row execute function public.new_member();

create function public.is_member() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.owner_id = auth.uid() and m.active)
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- 2. Lo que no se vende.
drop function if exists public.sync_sideshift(jsonb, boolean), public.sideshift_state(), public.sideshift_brand(uuid, text), public.contracts_to_review(), public.save_contract_review(jsonb), public.backup_tables();
drop table if exists public.drive_tokens, public.recovery_requests;

-- 3. Página pública de cada una: /c/<nombre>. La app manda ese nombre en la cabecera `x-vitrina`; sin él no se ve nada de nadie.
create function public.vitrina_owner() returns uuid language sql stable security definer set search_path = '' as $$
  select m.owner_id from public.members m
  where m.active and m.handle = lower(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-vitrina', ''))
$$;
revoke all on function public.vitrina_owner() from public;
grant execute on function public.vitrina_owner() to anon, authenticated;

drop policy if exists portfolio_items_public_read on public.portfolio_items;
drop policy if exists portfolio_settings_public_read on public.portfolio_settings;
drop policy if exists media_assets_public_portfolio on public.media_assets;
drop policy if exists media_kits_public_read on public.media_kits;
drop policy if exists link_pages_public_read on public.link_pages;
create policy portfolio_items_public_read on public.portfolio_items for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy portfolio_settings_public_read on public.portfolio_settings for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy media_kits_public_read on public.media_kits for select to anon using (is_published and owner_id = (select public.vitrina_owner()));
create policy link_pages_public_read on public.link_pages for select to anon using (is_published and owner_id = (select public.vitrina_owner()));

create or replace function public.portfolio_events_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.owner_id := public.vitrina_owner();
  if new.owner_id is null then return null; end if;
  new.created_at := now();
  if (select count(*) from public.portfolio_events e where e.visit = new.visit) >= 80 then return null; end if;
  if (select count(*) from public.portfolio_events e where e.owner_id = new.owner_id and e.created_at > now() - interval '1 hour') >= 1000 then return null; end if;
  return new;
end $$;

create function public.set_handle(p text) returns text language plpgsql security definer set search_path = '' as $$
declare h text := lower(btrim(coalesce(p, '')));
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  if h !~ '^[a-z0-9][a-z0-9-]{2,29}$' then raise exception 'Usa de 3 a 30 letras o números, sin espacios ni acentos.'; end if;
  if h in ('admin', 'centro', 'legal', 'links', 'media-kit', 'soporte', 'ayuda', 'login') then raise exception 'Ese nombre no se puede usar. Prueba con otro.'; end if;
  begin
    update public.members set handle = h where owner_id = auth.uid();
  exception when unique_violation then raise exception 'Ese nombre ya lo tiene otra persona. Prueba con otro.';
  end;
  return h;
end $$;
revoke all on function public.set_handle(text) from public, anon;
grant execute on function public.set_handle(text) to authenticated;

-- Formulario de la página pública: cae en Solicitudes de su dueña y crea la oportunidad.
create function public.send_inquiry(p jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare o uuid := public.vitrina_owner(); n text := left(btrim(coalesce(p ->> 'name', '')), 120); m text := left(btrim(coalesce(p ->> 'message', '')), 4000);
  e text := left(lower(btrim(coalesce(p ->> 'email', ''))), 200);
begin
  if o is null or not exists (select 1 from public.portfolio_settings s where s.owner_id = o and s.is_published) then raise exception 'Esta página ya no recibe mensajes.'; end if;
  -- Trampa para robots: contesta que sí y no guarda nada.
  if coalesce(p ->> 'website2', '') <> '' or coalesce((p ->> 'ms')::numeric, 0) < 2500 then return true; end if;
  if n = '' or char_length(m) < 10 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Revisa tu nombre, tu correo y tu mensaje.'; end if;
  if (select count(*) from public.inquiries i where i.owner_id = o and i.created_at > now() - interval '1 hour') >= 10 then raise exception 'Hay muchos mensajes ahora. Prueba en un rato.'; end if;
  insert into public.inquiries (owner_id, name, email, brand, kind, message, lang)
  values (o, n, e, nullif(left(btrim(coalesce(p ->> 'brand', '')), 160), ''), nullif(left(btrim(coalesce(p ->> 'kind', '')), 160), ''), m, case when p ->> 'lang' = 'en' then 'en' else 'es' end);
  return true;
end $$;
revoke all on function public.send_inquiry(jsonb) from public;
grant execute on function public.send_inquiry(jsonb) to anon, authenticated;

-- 4. Archivos: cada una en su carpeta y con su tope, para que nadie llene el espacio de todas.
create function public.my_space() returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o where (storage.foldername(o.name))[1] = auth.uid()::text
$$;
revoke all on function public.my_space() from public, anon;
grant execute on function public.my_space() to authenticated;
drop policy if exists "owner rw private buckets" on storage.objects;
drop policy if exists studio_files_owner on storage.objects;
create policy mine_read on storage.objects for select to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()));
create policy mine_delete on storage.objects for delete to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()));
create policy mine_insert on storage.objects for insert to authenticated with check ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()) and (select public.my_space()) < 62914560);
create policy mine_update on storage.objects for update to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_member()))
  with check ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.my_space()) < 62914560);
update storage.buckets set file_size_limit = 26214400;

-- 5. Conexión con Claude u otra IA: un enlace secreto por persona. Lee poco y solo propone; aprobar es siempre de ella.
create table public.claude_links (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  hour_at timestamptz not null default now(),
  hour_n int not null default 0
);
alter table public.claude_links enable row level security;
revoke all on public.claude_links from anon, authenticated;
grant select (owner_id, created_at, used_at) on public.claude_links to authenticated;
grant delete on public.claude_links to authenticated;
create policy claude_links_read on public.claude_links for select to authenticated using (owner_id = (select auth.uid()));
create policy claude_links_delete on public.claude_links for delete to authenticated using (owner_id = (select auth.uid()));
create function public.hash_of(p text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
/* El secreto se enseña una vez; aquí solo queda su huella. Crear otro apaga el anterior. */
create function public.new_claude_link() returns text language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  insert into public.claude_links (owner_id, token_hash) values (auth.uid(), public.hash_of(t))
  on conflict (owner_id) do update set token_hash = excluded.token_hash, created_at = now(), used_at = null, hour_n = 0;
  return t;
end $$;
revoke all on function public.new_claude_link() from public, anon;
grant execute on function public.new_claude_link() to authenticated;

create function public.team_package(o uuid, a jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare id_ uuid; k text := case when a ->> 'tipo' = 'marca' then 'brand' else 'content' end; d jsonb; s record; v int; old public.agent_packages;
begin
  if btrim(coalesce(a ->> 'titulo', '')) = '' then raise exception 'Falta el título.'; end if;
  if k = 'content' then
    if btrim(coalesce(a ->> 'guion', '')) = '' then raise exception 'Falta el guion.'; end if;
    d := jsonb_strip_nulls(jsonb_build_object('hook', a ->> 'gancho', 'script', a ->> 'guion', 'story', a ->> 'historia', 'cover_text', a ->> 'texto_portada', 'hooks_alt', a ->> 'otros_ganchos', 'shot_list', a ->> 'tomas',
      'format', a ->> 'formato', 'platform', a ->> 'plataforma', 'duration', a ->> 'duracion', 'cta', a ->> 'cierre', 'post', a ->> 'post', 'post_caption', a ->> 'caption_post', 'carousel', a ->> 'carrusel', 'carousel_caption', a ->> 'caption_carrusel', 'sources', a ->> 'fuentes', 'language', a ->> 'idioma'));
  else
    if btrim(coalesce(a ->> 'marca', '')) = '' or btrim(coalesce(a ->> 'mensaje', '')) = '' then raise exception 'Falta la marca o el mensaje.'; end if;
    d := jsonb_strip_nulls(jsonb_build_object('brand', a ->> 'marca', 'website', a ->> 'web', 'category', a ->> 'categoria', 'url', a ->> 'enlace', 'to_email', a ->> 'correo', 'subject', a ->> 'asunto', 'body', a ->> 'mensaje', 'language', a ->> 'idioma'));
  end if;
  if pg_column_size(a) > 60000 then raise exception 'Es demasiado texto para un solo paquete.'; end if;
  if (select count(*) from public.agent_packages p where p.owner_id = o and p.status = 'review') >= 30 then raise exception 'Ya hay 30 trabajos por aprobar. Primero hay que revisar esos.'; end if;
  if coalesce(a ->> 'id', '') ~ '^[0-9a-f-]{36}$' then
    select * into old from public.agent_packages p where p.id = (a ->> 'id')::uuid and p.owner_id = o and p.status in ('requested', 'changes');
    if old.id is null then raise exception 'Ese pedido no existe o ya no está esperando.'; end if;
    v := case when old.status = 'requested' then old.version else old.version + 1 end;
    update public.agent_packages set kind = k, status = 'review', title = left(btrim(a ->> 'titulo'), 200), summary = left(a ->> 'resumen', 1000), data = d, version = v, updated_at = now() where id = old.id;
    id_ := old.id;
  else
    v := 1;
    insert into public.agent_packages (owner_id, kind, status, title, summary, data) values (o, k, 'review', left(btrim(a ->> 'titulo'), 200), left(a ->> 'resumen', 1000), d) returning id into id_;
  end if;
  for s in select key, value from jsonb_each_text(case when jsonb_typeof(a -> 'equipo') = 'object' then a -> 'equipo' else '{}'::jsonb end) loop
    if s.key in ('alma', 'maya', 'cleo', 'nova', 'vera') and btrim(s.value) <> '' then
      insert into public.agent_steps (owner_id, package_id, agent, version, content) values (o, id_, s.key, v, left(s.value, 12000)) on conflict (package_id, agent, version) do update set content = excluded.content;
    end if;
  end loop;
  return id_;
end $$;
revoke all on function public.team_package(uuid, jsonb) from public, anon, authenticated;
/* Para pegar a mano lo que hizo cualquier IA, sin conectar nada. */
create function public.paste_package(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Entra otra vez a tu Centro.'; end if;
  return public.team_package(auth.uid(), p);
end $$;
revoke all on function public.paste_package(jsonb) from public, anon;
grant execute on function public.paste_package(jsonb) to authenticated;

create function public.claude_call(p_token text, p_tool text, p_args jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare o uuid; l public.claude_links; a jsonb := coalesce(p_args, '{}'); r jsonb; d timestamptz;
begin
  select c.* into l from public.claude_links c join public.members m on m.owner_id = c.owner_id and m.active where c.token_hash = public.hash_of(coalesce(p_token, '')) for update of c;
  if l.owner_id is null then return jsonb_build_object('denied', true); end if;
  if l.hour_at < now() - interval '1 hour' then l.hour_at := now(); l.hour_n := 0; end if;
  if l.hour_n >= 300 then return jsonb_build_object('error', 'Demasiadas consultas en una hora. Prueba más tarde.'); end if;
  update public.claude_links set used_at = now(), hour_at = l.hour_at, hour_n = l.hour_n + 1 where owner_id = l.owner_id;
  o := l.owner_id;
  begin
    case p_tool
      when 'hola' then r := '"ok"';
      when 'leer_mi_marca' then
        select jsonb_build_object('nombre', (select s.preferences ->> 'name' from public.settings s where s.owner_id = o), 'marca', (select s.preferences ->> 'brand' from public.settings s where s.owner_id = o),
          'notas', coalesce(jsonb_agg(jsonb_build_object('seccion', b.section, 'texto', left(b.body, 3000)) order by b.section, b.created_at), '[]')) into r
        from (select * from public.brand_notes n where n.owner_id = o order by n.created_at desc limit 200) b;
      when 'ver_pendientes' then
        select jsonb_build_object(
          'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'tema', p.title, 'estado', case p.status when 'requested' then 'pedido nuevo' else 'pidió cambios' end, 'cambios', p.feedback, 'para', p.feedback_agent, 'version_anterior', case when p.status = 'changes' then p.data end) order by p.updated_at), '[]') from public.agent_packages p where p.owner_id = o and p.status in ('requested', 'changes')),
          'por_aprobar', (select coalesce(jsonb_agg(p.title), '[]') from public.agent_packages p where p.owner_id = o and p.status = 'review'),
          'descartados', (select coalesce(jsonb_agg(jsonb_build_object('tema', x.title, 'motivo', x.feedback)), '[]') from (select * from public.agent_packages p where p.owner_id = o and p.status = 'discarded' order by p.updated_at desc limit 25) x)) into r;
      when 'ver_calendario' then
        d := coalesce(nullif(a ->> 'desde', '')::date, current_date);
        select coalesce(jsonb_agg(jsonb_build_object('fecha', c.starts_at, 'titulo', c.title, 'tipo', c.kind, 'hecho', c.done) order by c.starts_at), '[]') into r
        from (select * from public.calendar_items k where k.owner_id = o and k.starts_at >= d and k.starts_at < d + interval '45 days' order by k.starts_at limit 150) c;
      when 'ver_guiones' then
        select coalesce(jsonb_agg(jsonb_build_object('titulo', s.title, 'gancho', s.hook, 'guion', case when a ->> 'titulo' is null then null else s.body end)), '[]') into r
        from (select * from public.scripts q where q.owner_id = o and (a ->> 'titulo' is null or q.title ilike '%' || (a ->> 'titulo') || '%') order by q.created_at desc limit case when a ->> 'titulo' is null then 60 else 3 end) s;
      when 'ver_resultados' then
        select coalesce(jsonb_agg(to_jsonb(v) - 'owner_id' - 'id'), '[]') into r from (select * from public.video_results q where q.owner_id = o order by q.created_at desc limit 40) v;
      when 'guardar_idea' then
        if btrim(coalesce(a ->> 'titulo', '')) = '' then raise exception 'Falta el título.'; end if;
        if (select count(*) from public.content_ideas i where i.owner_id = o and i.created_at > now() - interval '1 day') >= 60 then raise exception 'Ya guardaste 60 ideas hoy.'; end if;
        insert into public.content_ideas (owner_id, title, body) values (o, left(btrim(a ->> 'titulo'), 200), left(a ->> 'nota', 4000));
        r := '"Guardada en Ideas."';
      when 'guardar_paquete' then
        r := jsonb_build_object('id', public.team_package(o, a), 'aviso', 'Quedó en Tu equipo, por aprobar. Nada se publica ni se envía solo.');
      else raise exception 'No tengo esa herramienta.';
    end case;
  exception when others then return jsonb_build_object('error', case when sqlstate = 'P0001' then sqlerrm else 'No pude con esos datos. Revisa y prueba otra vez.' end);
  end;
  return jsonb_build_object('ok', r);
end $$;
revoke all on function public.claude_call(text, text, jsonb) from public, authenticated;
grant execute on function public.claude_call(text, text, jsonb) to anon;

-- 6. Avisos al teléfono: a la hora de cada tarea y cuando escribe una marca. Solo donde hay pg_cron y pg_net (Supabase).
create function public.inquiry_notice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_subscriptions s where s.owner_id = new.owner_id) then
    perform net.http_post(url := 'https://ctlplfezniqkjnveoigc.supabase.co/functions/v1/avisos', headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('action', 'inquiry', 'owner', new.owner_id, 'brand', coalesce(new.brand, new.name), 'token', (select token from public.app_tokens where name = 'cron')));
  end if;
  return null;
exception when others then return null;
end $$;
revoke all on function public.inquiry_notice() from public, anon, authenticated;
create trigger inquiry_notice after insert on public.inquiries for each row execute function public.inquiry_notice();
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.schedule('avisos-a-la-hora', '*/5 * * * *', $job$select net.http_post(
      url := 'https://ctlplfezniqkjnveoigc.supabase.co/functions/v1/avisos',
      body := jsonb_build_object('action', 'due', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb
    ) where exists (
      select 1 from public.calendar_items c join public.push_subscriptions s on s.owner_id = c.owner_id where not c.done and c.starts_at <= now() and c.starts_at > now() - interval '30 minutes'
        and c.reminded_for is distinct from c.starts_at
    )$job$);
  end if;
end $do$;

-- 7. Quien ya no tiene acceso no lee ni escribe, aunque su sesión siga abierta.
do $$ declare t text; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = 'owner_id' and not a.attisdropped
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'members' loop
    execute format('create policy solo_con_acceso on public.%I as restrictive for all to authenticated using ((select public.is_member())) with check ((select public.is_member()))', t);
  end loop;
end $$;

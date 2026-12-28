-- Planner gratis con acceso propio: cada persona entra con su correo y un código, y solo ve lo suyo.
-- Nadie toca estas tablas desde el navegador: todo pasa por la Edge Function "planner" (service_role).
-- Dailin ve la lista de correos; lo que cada persona escribe en su planner no lo ve ni ella.
create table if not exists public.planner_people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null unique check (email = lower(email) and length(email) <= 254),
  name text not null default '',
  news boolean not null default false,
  news_at timestamptz,
  verified_at timestamptz,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  ask_name text not null default '',
  ask_news boolean not null default false,
  code_hash text,
  code_until timestamptz,
  tries smallint not null default 0
);
create table if not exists public.planner_data (
  person_id uuid primary key references public.planner_people(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 400000),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists public.planner_sessions (
  token_hash text primary key,
  person_id uuid not null references public.planner_people(id) on delete cascade,
  created_at timestamptz not null default now(),
  used_at timestamptz not null default now()
);
create index if not exists planner_sessions_person on public.planner_sessions (person_id);
create table if not exists public.planner_asks (
  id bigint generated always as identity primary key,
  email text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists planner_asks_email on public.planner_asks (email, created_at);
create index if not exists planner_asks_ip on public.planner_asks (ip_hash, created_at);

alter table public.planner_people enable row level security;
alter table public.planner_data enable row level security;
alter table public.planner_sessions enable row level security;
alter table public.planner_asks enable row level security;
revoke all on public.planner_people, public.planner_data, public.planner_sessions, public.planner_asks from anon, authenticated;
-- Sin políticas en data, sessions y asks: solo el servidor.
drop policy if exists planner_people_owner on public.planner_people;
create policy planner_people_owner on public.planner_people for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists planner_people_erase on public.planner_people;
create policy planner_people_erase on public.planner_people for delete to authenticated using (owner_id = (select auth.uid()));
grant select (id, owner_id, email, name, news, news_at, verified_at, seen_at, created_at) on public.planner_people to authenticated;
grant delete on public.planner_people to authenticated;

/** Guarda el código que se va a mandar. 'ok', 'wait' (muy seguido) o 'busy' (demasiados desde el mismo lugar). */
create or replace function public.planner_ask(p_email text, p_name text, p_news boolean, p_ip text, p_code text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.planner_asks where email = p_email and created_at > now() - interval '40 seconds') then return 'wait'; end if;
  if (select count(*) from public.planner_asks where email = p_email and created_at > now() - interval '1 day') >= 8 then return 'busy'; end if;
  if (select count(*) from public.planner_asks where ip_hash = p_ip and created_at > now() - interval '1 hour') >= 15 then return 'busy'; end if;
  if (select count(*) from public.planner_asks where created_at > now() - interval '1 hour') >= 600 then return 'busy'; end if;
  insert into public.planner_asks (email, ip_hash) values (p_email, p_ip);
  insert into public.planner_people (owner_id, email, ask_name, ask_news, code_hash, code_until)
  select u.id, p_email, left(p_name, 30), p_news, p_code, now() + interval '20 minutes' from auth.users u order by u.created_at limit 1
  on conflict (email) do update set ask_name = excluded.ask_name, ask_news = excluded.ask_news, code_hash = excluded.code_hash, code_until = excluded.code_until, tries = 0;
  return 'ok';
end $$;

/** El código sirve una vez y aguanta 5 intentos. Devuelve lo de esa persona, o null. */
create or replace function public.planner_enter(p_email text, p_code text, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.planner_people; fresh boolean;
begin
  update public.planner_people set tries = tries + 1 where email = p_email and code_hash is not null and code_until > now() and tries < 5 returning * into p;
  if p.id is null or p.code_hash <> p_code then return null; end if;
  fresh := p.verified_at is null;
  update public.planner_people set code_hash = null, code_until = null, tries = 0, verified_at = coalesce(verified_at, now()), seen_at = now(),
    name = case when ask_name <> '' then ask_name else name end, news = news or ask_news, news_at = case when ask_news and not news then now() else news_at end
    where id = p.id returning * into p;
  insert into public.planner_sessions (token_hash, person_id) values (p_token, p.id);
  return jsonb_build_object('fresh', fresh, 'name', p.name, 'news', p.news) || coalesce((select jsonb_build_object('data', d.data, 'rev', d.rev) from public.planner_data d where d.person_id = p.id), '{"data":null,"rev":0}');
end $$;

create or replace function public.planner_who(p_token text) returns uuid
language sql security definer set search_path = '' as $$
  update public.planner_sessions set used_at = now() where token_hash = p_token and used_at > now() - interval '13 months' returning person_id;
$$;

create or replace function public.planner_load(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare w uuid := public.planner_who(p_token);
begin
  if w is null then return null; end if;
  update public.planner_people set seen_at = now() where id = w;
  return (select jsonb_build_object('name', p.name, 'news', p.news, 'email', p.email) from public.planner_people p where p.id = w)
    || coalesce((select jsonb_build_object('data', d.data, 'rev', d.rev) from public.planner_data d where d.person_id = w), '{"data":null,"rev":0}');
end $$;

/** Guarda solo si nadie guardó algo más nuevo desde otro dispositivo; si no, devuelve lo que hay para juntarlo. */
create or replace function public.planner_save(p_token text, p_data jsonb, p_rev integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare w uuid := public.planner_who(p_token); n integer;
begin
  if w is null then return null; end if;
  if p_rev = 0 then
    insert into public.planner_data (person_id, data) values (w, p_data) on conflict (person_id) do nothing returning rev into n;
  else
    update public.planner_data set data = p_data, rev = rev + 1, updated_at = now() where person_id = w and rev = p_rev returning rev into n;
  end if;
  if n is not null then return jsonb_build_object('ok', true, 'rev', n); end if;
  return jsonb_build_object('ok', false) || coalesce((select jsonb_build_object('data', d.data, 'rev', d.rev) from public.planner_data d where d.person_id = w), '{"data":null,"rev":0}');
end $$;

create or replace function public.planner_news(p_token text, p_on boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare w uuid := public.planner_who(p_token);
begin
  if w is null then return null; end if;
  update public.planner_people set news = p_on, news_at = case when p_on then now() else news_at end where id = w;
  return p_on;
end $$;
create or replace function public.planner_out(p_token text) returns void language sql security definer set search_path = '' as $$ delete from public.planner_sessions where token_hash = p_token $$;
/** Borra el correo y todo lo que esa persona escribió. */
create or replace function public.planner_erase(p_token text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare w uuid := public.planner_who(p_token);
begin
  if w is null then return false; end if;
  delete from public.planner_people where id = w;
  return true;
end $$;
create or replace function public.planner_clean() returns void language sql security definer set search_path = '' as $$
  delete from public.planner_asks where created_at < now() - interval '2 days';
  delete from public.planner_sessions where used_at < now() - interval '13 months';
  delete from public.planner_people where verified_at is null and created_at < now() - interval '30 days' and coalesce(code_until, created_at) < now() - interval '1 day';
$$;

do $do$ declare f text; begin
  foreach f in array array['planner_ask(text,text,boolean,text,text)','planner_enter(text,text,text)','planner_who(text)','planner_load(text)','planner_save(text,jsonb,integer)','planner_news(text,boolean)','planner_out(text)','planner_erase(text)','planner_clean()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function public.%s to service_role', f); end if;
  end loop;
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule('limpiar-planner') where exists (select 1 from cron.job where jobname = 'limpiar-planner');
    perform cron.schedule('limpiar-planner', '40 9 * * *', 'select public.planner_clean()');
  end if;
end $do$;

-- Plan de correos para quienes entraron al planner gratis y marcaron «Quiero recibir ideas y novedades», y sus analíticas.
-- Nace apagado: lo enciende Dailin. Sin dirección postal no se puede encender (la ley de Estados Unidos la exige).
create table if not exists public.planner_marketing (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  is_on boolean not null default false,
  address text not null default '' check (char_length(address) <= 200),
  look jsonb not null default '{}' check (jsonb_typeof(look) = 'object' and pg_column_size(look) <= 4000),
  mails jsonb not null default '{}' check (jsonb_typeof(mails) = 'object' and pg_column_size(mails) <= 60000),
  updated_at timestamptz not null default now(),
  constraint planner_marketing_address check (not is_on or char_length(btrim(address)) >= 10)
);
alter table public.planner_marketing enable row level security;
revoke all on public.planner_marketing from anon, authenticated;
grant select on public.planner_marketing to authenticated;
grant update (is_on, address, look, mails, updated_at) on public.planner_marketing to authenticated;
drop policy if exists planner_marketing_read on public.planner_marketing;
create policy planner_marketing_read on public.planner_marketing for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists planner_marketing_change on public.planner_marketing;
create policy planner_marketing_change on public.planner_marketing for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Hasta qué correo del plan llegó cada persona, y su enlace secreto de baja (esa columna no la lee el navegador).
alter table public.planner_people add column if not exists mail_step smallint not null default 0 check (mail_step between 0 and 4);
alter table public.planner_people add column if not exists mail_at timestamptz;
alter table public.planner_people add column if not exists sent jsonb not null default '[]';
alter table public.planner_people add column if not exists bye_token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
create unique index if not exists planner_people_bye on public.planner_people (bye_token);
grant select (mail_step, mail_at, sent) on public.planner_people to authenticated;

/** Números del planner. Cuenta entradas y guardados; nunca lee lo que cada persona escribió. La cuenta de Dailin no suma. */
create or replace function public.planner_stats(p_days int default 30) returns jsonb
language sql stable security definer set search_path = '' as $$
  with cfg as (
    select (select auth.uid()) as me, least(greatest(coalesce(p_days, 30), 1), 365) as n, (now() at time zone 'America/New_York')::date as hoy
  ), ppl as (
    select p.*, (p.verified_at at time zone 'America/New_York')::date as dia, d.rev, d.updated_at as saved_at
    from public.planner_people p join cfg on p.owner_id = cfg.me left join public.planner_data d on d.person_id = p.id
    where p.email is distinct from (select lower(to_jsonb(u) ->> 'email') from auth.users u where u.id = cfg.me)
  ), r as (select ppl.* from ppl, cfg where ppl.dia > cfg.hoy - cfg.n),
  ev as (select e.*, (e.created_at at time zone 'America/New_York')::date as dia from public.portfolio_events e join cfg on e.owner_id = cfg.me),
  tap as (select visit, min(created_at) as at, min(dia) as dia from ev where kind = 'enlace' and label ilike '%planner%' group by visit),
  t as (select tap.* from tap, cfg where tap.dia > cfg.hoy - cfg.n),
  v as (select visit, min(dia) as dia from ev where kind = 'seccion' and label = 'enlaces' and created_at >= (select min(at) - interval '1 hour' from tap) group by visit)
  select case when cfg.me is null then null else jsonb_build_object(
    'visits', (select count(*) from v where v.dia > cfg.hoy - cfg.n),
    'taps', (select count(*) from t),
    'asked', (select count(*) from ppl where (ppl.created_at at time zone 'America/New_York')::date > cfg.hoy - cfg.n),
    'entered', (select count(*) from r),
    'news', (select count(*) from r where r.news),
    'returned', (select count(*) from r where greatest(r.seen_at, r.saved_at) at time zone 'America/New_York' >= r.dia + 1),
    'days', (select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', (select count(*) from r where r.dia = g.d::date)) order by g.d) from generate_series(cfg.hoy - cfg.n + 1, cfg.hoy, interval '1 day') as g(d)),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select coalesce((select e.source from ev e where e.visit = t.visit and e.kind = 'visita' order by e.created_at limit 1), 'Directo') k, count(*) n from t group by 1) x),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'saves', saves, 'seen', seen) order by saves desc, seen desc), '[]') from (select r.id, coalesce(r.rev, 0) saves, greatest(r.seen_at, r.saved_at) seen from r order by 2 desc, 3 desc limit 50) x)
  ) end from cfg
$$;
revoke all on function public.planner_stats(int) from public, anon;
grant execute on function public.planner_stats(int) to authenticated;

do $do$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant all on public.planner_marketing to service_role; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at') then
    insert into public.planner_marketing (owner_id, look)
    select u.id, jsonb_build_object('logo', coalesce((select s.business ->> 'logo' from public.settings s where s.owner_id = u.id), ''))
    from auth.users u order by u.created_at limit 1 on conflict do nothing;
  end if;
  -- Una vez al día, 10:20 a. m. en invierno.
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('planner-correos') where exists (select 1 from cron.job where jobname = 'planner-correos');
    perform cron.schedule('planner-correos', '20 15 * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/planner',
      body := jsonb_build_object('action', 'daily', 'cron', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )$job$);
  end if;
end $do$;

-- Visitas del portafolio público, sin cookies, sin IP y sin servicios externos.
-- El público (anon) solo puede agregar filas; una sesión iniciada (Dailin) no puede, así sus visitas no cuentan.
create table if not exists public.portfolio_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  visit uuid not null,
  kind text not null check (kind in ('visita','seccion','video','foto','demo','cotizar','correo','red','solicitud')),
  label text check (char_length(label) <= 120),
  source text check (char_length(source) <= 60),
  device text check (device in ('telefono','tableta','computadora')),
  lang text check (lang in ('es','en')),
  created_at timestamptz not null default now()
);
create index if not exists portfolio_events_owner_at on public.portfolio_events (owner_id, created_at);
create index if not exists portfolio_events_visit on public.portfolio_events (visit);
alter table public.portfolio_events enable row level security;

revoke all on public.portfolio_events from anon, authenticated;
grant insert (visit, kind, label, source, device, lang) on public.portfolio_events to anon;
grant select, delete on public.portfolio_events to authenticated;

drop policy if exists portfolio_events_public_insert on public.portfolio_events;
create policy portfolio_events_public_insert on public.portfolio_events for insert to anon with check (owner_id is not null);
drop policy if exists portfolio_events_owner_read on public.portfolio_events;
create policy portfolio_events_owner_read on public.portfolio_events for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists portfolio_events_owner_delete on public.portfolio_events;
create policy portfolio_events_owner_delete on public.portfolio_events for delete to authenticated using (owner_id = (select auth.uid()));

-- Pone la dueña y la hora, y frena el abuso: 80 eventos por visita y 3000 por hora en total.
create or replace function public.portfolio_events_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select s.owner_id into new.owner_id from public.portfolio_settings s where s.is_published limit 1;
  if new.owner_id is null then return null; end if;
  new.created_at := now();
  if (select count(*) from public.portfolio_events e where e.visit = new.visit) >= 80 then return null; end if;
  if (select count(*) from public.portfolio_events e where e.owner_id = new.owner_id and e.created_at > now() - interval '1 hour') >= 3000 then return null; end if;
  return new;
end $$;
revoke all on function public.portfolio_events_guard() from public, anon, authenticated;
drop trigger if exists portfolio_events_guard on public.portfolio_events;
create trigger portfolio_events_guard before insert on public.portfolio_events for each row execute function public.portfolio_events_guard();

-- Resumen para el Centro. Corre con los permisos de quien pregunta: solo la dueña ve sus filas.
create or replace function public.portfolio_stats(p_days int default 30)
returns table (total int, previous int, today int, contacted int, since timestamptz, days jsonb, sources jsonb, devices jsonb, langs jsonb, sections jsonb, opened jsonb, contacts jsonb)
language sql stable security invoker set search_path = '' as $$
  with cfg as (
    select least(greatest(coalesce(p_days, 30), 1), 365) as n, (now() at time zone 'America/New_York')::date as hoy
  ), e as (
    select ev.*, (ev.created_at at time zone 'America/New_York')::date as d from public.portfolio_events ev
  ), r as (select e.* from e, cfg where e.d > cfg.hoy - cfg.n),
  v as (select * from r where kind = 'visita')
  select
    (select count(distinct visit)::int from v),
    (select count(distinct visit)::int from e, cfg where kind = 'visita' and d > cfg.hoy - 2 * cfg.n and d <= cfg.hoy - cfg.n),
    (select count(distinct visit)::int from e, cfg where kind = 'visita' and d = cfg.hoy),
    (select count(distinct visit)::int from r where kind in ('cotizar','correo','solicitud')),
    (select min(created_at) from e),
    (select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', (select count(distinct visit) from v where v.d = g.d::date)) order by g.d)
       from cfg, generate_series(cfg.hoy - cfg.n + 1, cfg.hoy, interval '1 day') as g(d)),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select coalesce(source, 'Directo') k, count(distinct visit) n from v group by 1 order by 2 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select device k, count(distinct visit) n from v where device is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select lang k, count(distinct visit) n from v where lang is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select label k, count(distinct visit) n from r where kind = 'seccion' and label is not null group by 1 order by 2 desc limit 12) x),
    (select coalesce(jsonb_agg(jsonb_build_object('t', t, 'k', k, 'n', n) order by n desc, k), '[]') from (select kind t, label k, count(distinct visit) n from r where kind in ('video','foto','demo') and label is not null group by 1, 2 order by 3 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('t', t, 'k', k, 'n', n) order by n desc, k), '[]') from (select kind t, label k, count(distinct visit) n from r where kind in ('cotizar','correo','red','solicitud') group by 1, 2 order by 3 desc limit 10) x)
$$;
revoke all on function public.portfolio_stats(int) from public, anon;
grant execute on function public.portfolio_stats(int) to authenticated;

-- Se borra solo después de 13 meses, para no ocupar espacio.
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule('limpiar-visitas') where exists (select 1 from cron.job where jobname = 'limpiar-visitas');
    perform cron.schedule('limpiar-visitas', '30 8 1 * *', $job$delete from public.portfolio_events where created_at < now() - interval '13 months'$job$);
  end if;
end $$;

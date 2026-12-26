-- Analíticas de la página de links: qué botón tocan (`enlace`) y su propio resumen. Misma privacidad que 0036: sin cookies ni IP.
alter table public.portfolio_events drop constraint if exists portfolio_events_kind_check;
alter table public.portfolio_events add constraint portfolio_events_kind_check
  check (kind in ('visita','seccion','video','foto','demo','cotizar','correo','red','solicitud','enlace'));

-- Las mismas columnas que `portfolio_stats`, solo con quienes vieron /links. `contacted` = tocaron al menos un botón.
create or replace function public.link_stats(p_days int default 30)
returns table (total int, previous int, today int, contacted int, since timestamptz, days jsonb, sources jsonb, devices jsonb, langs jsonb, sections jsonb, opened jsonb, contacts jsonb)
language sql stable security invoker set search_path = '' as $$
  with cfg as (
    select least(greatest(coalesce(p_days, 30), 1), 365) as n, (now() at time zone 'America/New_York')::date as hoy
  ), p as (
    select ev.visit, min(ev.created_at) as at, (min(ev.created_at) at time zone 'America/New_York')::date as d
    from public.portfolio_events ev where ev.kind = 'seccion' and ev.label = 'enlaces' group by ev.visit
  ), r as (select p.* from p, cfg where p.d > cfg.hoy - cfg.n),
  v as (
    select r.visit, r.d, i.source, i.device, i.lang from r
    left join lateral (select ev.source, ev.device, ev.lang from public.portfolio_events ev where ev.visit = r.visit and ev.kind = 'visita' order by ev.created_at limit 1) i on true
  ),
  t as (select ev.visit, ev.label from public.portfolio_events ev join r on r.visit = ev.visit where ev.kind = 'enlace' and ev.label is not null)
  select
    (select count(*)::int from r),
    (select count(*)::int from p, cfg where p.d > cfg.hoy - 2 * cfg.n and p.d <= cfg.hoy - cfg.n),
    (select count(*)::int from p, cfg where p.d = cfg.hoy),
    (select count(distinct visit)::int from t),
    (select min(at) from p),
    (select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', (select count(*) from r where r.d = g.d::date)) order by g.d)
       from cfg, generate_series(cfg.hoy - cfg.n + 1, cfg.hoy, interval '1 day') as g(d)),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select coalesce(source, 'Directo') k, count(*) n from v group by 1 order by 2 desc limit 8) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select device k, count(*) n from v where device is not null group by 1) x),
    (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k), '[]') from (select lang k, count(*) n from v where lang is not null group by 1) x),
    '[]'::jsonb,
    (select coalesce(jsonb_agg(jsonb_build_object('t', 'enlace', 'k', k, 'n', n) order by n desc, k), '[]') from (select label k, count(distinct visit) n from t group by 1 order by 2 desc limit 20) x),
    '[]'::jsonb
$$;
revoke all on function public.link_stats(int) from public, anon;
grant execute on function public.link_stats(int) to authenticated;

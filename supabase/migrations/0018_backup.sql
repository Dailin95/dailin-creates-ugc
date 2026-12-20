-- Lista de tablas para el respaldo semanal. Solo la usa la Edge Function "backup" (service role).
create or replace function public.backup_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select table_name::text from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
  order by table_name
$$;
revoke all on function public.backup_tables() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.backup_tables() from anon, authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.backup_tables() to service_role; end if;
end $$;

-- Respaldo semanal: domingos 08:00 UTC (3:00 a. m. Nueva York en invierno). Solo donde hay pg_cron y pg_net.
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('weekly-backup') where exists (select 1 from cron.job where jobname = 'weekly-backup');
    perform cron.schedule('weekly-backup', '0 8 * * 0', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/backup',
      body := jsonb_build_object('token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )$job$);
  end if;
end $do$;

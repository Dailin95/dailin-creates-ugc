-- Resumen diario 8:00 a. m. hora de Nueva York (13:00 UTC en invierno; 9:00 a. m. en horario de verano).
-- Solo donde existan pg_cron y pg_net (Supabase); el Postgres del CI los salta.
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('daily-digest') where exists (select 1 from cron.job where jobname = 'daily-digest');
    perform cron.schedule('daily-digest', '0 13 * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/inquiry',
      body := jsonb_build_object('action', 'daily', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb
    )$job$);
  end if;
end $do$;

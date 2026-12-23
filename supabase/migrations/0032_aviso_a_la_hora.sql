-- Aviso push a la hora de cada tarea del calendario, con la app cerrada.
-- `reminded_for` guarda la hora ya avisada: si la tarea se mueve de hora, vuelve a avisar.
alter table public.calendar_items add column if not exists reminded_for timestamptz;
create index if not exists calendar_items_por_avisar on public.calendar_items (starts_at) where not done;

-- Aparta las tareas que ya empezaron (hasta 30 minutos después) y las devuelve una sola vez.
create or replace function public.claim_reminders()
returns table (id uuid, owner_id uuid, title text, kind text)
language sql security invoker set search_path = '' as $$
  update public.calendar_items c set reminded_for = c.starts_at
  where not c.done and c.starts_at <= now() and c.starts_at > now() - interval '30 minutes'
    and c.reminded_for is distinct from c.starts_at
  returning c.id, c.owner_id, c.title, c.kind
$$;
revoke all on function public.claim_reminders() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.claim_reminders() to service_role;
  end if;
end $$;

-- Cada 5 minutos mira la hora dentro de la base; solo llama a la función si hay algo que avisar.
do $do$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') and exists (select 1 from pg_namespace where nspname = 'net') then
    perform cron.unschedule('aviso-a-la-hora') where exists (select 1 from cron.job where jobname = 'aviso-a-la-hora');
    perform cron.schedule('aviso-a-la-hora', '*/5 * * * *', $job$select net.http_post(
      url := 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/remind',
      body := jsonb_build_object('action', 'due', 'token', (select token from public.app_tokens where name = 'cron')),
      headers := '{"Content-Type":"application/json"}'::jsonb
    ) where exists (
      select 1 from public.calendar_items c where not c.done and c.starts_at <= now() and c.starts_at > now() - interval '30 minutes'
        and c.reminded_for is distinct from c.starts_at
    )$job$);
  end if;
end $do$;

-- Automatizaciones: respuesta automática a solicitudes.
alter table public.inquiries add column if not exists auto_reply_at timestamptz;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end $$;

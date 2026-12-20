-- pg_net (solo donde exista, p. ej. Supabase; el Postgres simple del CI no lo trae).
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

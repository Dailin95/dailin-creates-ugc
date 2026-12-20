-- Solicitudes en vivo en la pantalla Solicitudes.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='inquiries') then
    alter publication supabase_realtime add table public.inquiries;
  end if;
end $$;

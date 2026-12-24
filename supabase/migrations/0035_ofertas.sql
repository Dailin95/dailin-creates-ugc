-- Organizador de ofertas: el texto que mandó la marca y lo que Dailin corrige a mano, por oportunidad.
-- La tabla ya tiene RLS y políticas por dueña; la columna nueva queda cubierta por ellas.
alter table public.opportunities add column if not exists offer jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'opportunities_offer_shape') then
    alter table public.opportunities add constraint opportunities_offer_shape check (jsonb_typeof(offer) = 'object' and pg_column_size(offer) < 200000);
  end if;
end $$;

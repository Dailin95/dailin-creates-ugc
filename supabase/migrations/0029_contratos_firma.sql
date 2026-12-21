-- Contratos: plantillas editables, link para leer y firmar, y constancia de la firma.
-- RLS ya activo en public.settings (0001) y public.documents (0017): el público nunca lee estas tablas;
-- la Edge Function "pay" entrega solo la copia enviada a quien tenga el link.
alter table public.settings add column if not exists contract_templates jsonb not null default '{}'::jsonb;
alter table public.documents add column if not exists share_token text;
alter table public.documents add column if not exists snapshot jsonb;
alter table public.documents add column if not exists snapshot_hash text;
alter table public.documents add column if not exists signature jsonb;
create unique index if not exists documents_share_token on public.documents(share_token) where share_token is not null;

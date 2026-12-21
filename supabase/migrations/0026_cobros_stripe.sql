-- Cobros con Stripe: cada factura guarda su link de pago. RLS ya activo en public.documents (0017).
alter table public.documents add column if not exists stripe_link_id text;
alter table public.documents add column if not exists stripe_link_url text;
alter table public.documents add column if not exists stripe_fingerprint text;
alter table public.documents add column if not exists stripe_live boolean;
alter table public.documents add column if not exists emailed_at timestamptz;

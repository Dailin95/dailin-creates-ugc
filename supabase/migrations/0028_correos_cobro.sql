-- Textos editables de los correos de cobro (factura y gracias por tu pago) y registro del correo de gracias.
-- RLS ya activo en public.settings (0001) y public.documents (0017).
alter table public.settings add column if not exists pay_mails jsonb not null default '{}'::jsonb;
alter table public.documents add column if not exists thanks_at timestamptz;

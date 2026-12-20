# Política de seguridad

Este repo es público. Los datos reales del negocio viven solo en Supabase (con RLS y login), nunca aquí.

## Reportar una vulnerabilidad
Usa *Security → Report a vulnerability* en GitHub (reporte privado). No abras un issue público con detalles de una falla.

## Si se expone una llave
Rotarla de inmediato en Supabase, Resend, Google o GitHub, revocar sesiones y revisar logs. Detalle en [`docs/SECURITY.md`](docs/SECURITY.md).

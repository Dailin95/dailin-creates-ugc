# Setup de cuentas (todas con el correo exclusivo del proyecto)

| Servicio | Estado | Quién | Notas |
|---|---|---|---|
| GitHub (repo **público** `dailin-creates-ugc`) | Creado | Claude | Cuenta nueva `Dailin95` |
| Supabase | Pendiente | Dailin crea cuenta/org nueva | Plan Free. Región cercana a EE. UU. Este |
| Make | Pendiente | Dailin crea cuenta nueva | Plan Free |
| Google Drive | Pendiente | Mismo correo | Estructura en `drive/DRIVE-STRUCTURE.md` |
| Hosting: GitHub Pages | Decidido | Claude activa | ADR-003; Source = GitHub Actions |

## Variables de entorno (nombres; valores nunca en el repo)
Ver `.env.example`. En GitHub: Settings → Secrets and variables → Actions (URL y anon key como *Variables*; el resto como Secrets).

## Después de crear Supabase
1. Aplicar `supabase/migrations/0001_init.sql`.
2. Auth → desactivar “Allow new users to sign up” tras crear la cuenta de Dailin.
3. Correr advisors de seguridad y corregir hallazgos.

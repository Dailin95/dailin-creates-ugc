# Seguridad

## Principios
1. Mínimo privilegio: el cliente solo usa `anon` key + sesión del usuario. Nunca `service_role`.
2. RLS obligatorio en cada tabla de `public`; sin política = sin acceso.
3. Buckets privados salvo `portfolio` (solo contenido publicado).
4. Secretos solo en: GitHub Secrets, variables del hosting, secretos de Edge Functions. Jamás en el repo ni en el chat.
5. Registro público de Auth desactivado tras crear la cuenta de Dailin.

## Checklist por cambio
- [ ] Nueva tabla → RLS + políticas + índices por `owner_id`.
- [ ] `get_advisors(security)` sin hallazgos críticos.
- [ ] Ningún secreto en diff (`gitleaks` corre en CI).
- [ ] Nuevas URLs de archivos privados → firmadas y con expiración.
- [ ] Entradas validadas con zod en cliente y Edge Functions.

## Repo público
- El repo es público: tratar cada commit como publicación.
- Nunca commitear datos de marcas, contratos, tarifas, ingresos, medios de clientes ni datos personales.
- Auth: registro público desactivado; sin esto, cualquiera que vea el código podría crear cuenta. Verificar antes del primer deploy.
- `gitleaks` en CI; activar *Secret scanning* y *Push protection* en el repo.

## Webhooks (Make ↔ app)
Firmados con HMAC compartido (`MAKE_WEBHOOK_SECRET`), verificados en la Edge Function, con tolerancia de reloj de 5 min.

## Datos privados
Contratos, tarifas, ingresos y archivos de marcas nunca son legibles por `anon`. El portfolio público expone únicamente campos marcados como publicados.

## Incidentes
Si una llave se expone: rotar en Supabase/Make/GitHub de inmediato, revocar sesiones, revisar logs (`query_logs`).

## Estado de la seguridad del repo
**Implementado en el repo (revisado en código, no probado en producción):**
- `gitleaks` en CI; `CodeQL` semanal y en cada PR; Dependabot semanal (npm y GitHub Actions); `CODEOWNERS`; `SECURITY.md` en la raíz.
- Job `audit` en CI (`npm audit --omit=dev --audit-level=high`), informativo por ahora: no bloquea hasta corregir las vulnerabilidades altas abiertas.
- Tiempos máximos y cancelación de ejecuciones duplicadas en CI.
- Edge Functions `drive-auth` y `email`: CORS limitado a `creates.thelaunchera.com`, `dailin95.github.io` y `localhost:5173` (secret opcional `ALLOWED_ORIGINS`). Ambas exigen sesión válida. **Requiere volver a desplegar las funciones en Supabase para que aplique.**
- `.gitignore` ampliado para llaves y credenciales; `referrer` restringido en `index.html`.

**Desplegado en Supabase el 2026-12-20:** `drive-auth` v5 y `email` v6 con el CORS limitado. No probado en vivo desde el sandbox.

**Pendiente (acciones manuales de Dailin en GitHub → Settings):**
- Branch protection de `main`: *Require a pull request*, *Require status checks* (`web`, `sql`, `secrets-scan`), *Do not allow bypassing*, bloquear force-push y borrado.
- Activar *Secret scanning*, *Push protection*, *Dependabot alerts* y *Private vulnerability reporting*.
- Activar 2FA en GitHub, Supabase, Google y Resend.

**Pendiente (técnico):**
- Content-Security-Policy: no se añadió porque la app usa fuentes de Google, Whisper desde CDN, workers y WASM, y una CSP sin probar puede romperla. Se hará probando en iPhone/iPad.
- Fijar las acciones de GitHub por SHA.
- Corregir las vulnerabilidades de `npm audit` (requiere red para `npm`).

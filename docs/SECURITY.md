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

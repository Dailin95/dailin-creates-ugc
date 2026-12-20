# Arquitectura — Dailin Creates UGC

## Vista general
```
 iPhone / iPad (PWA instalada)
        │  HTTPS
        ▼
 ┌───────────────────────────┐        ┌──────────────────────────────┐
 │ apps/web (Vite+React PWA) │◄──────►│ Supabase (cuenta nueva)       │
 │  /app/*   Dashboard (auth) │  JWT   │  Auth  · Postgres+RLS         │
 │  /        Portfolio público│        │  Storage (buckets)            │
 │  Studio (video/foto en     │        │  Edge Functions (webhooks,    │
 │  navegador: ffmpeg.wasm)   │        │  firmas de URLs, IA opcional) │
 └───────────────────────────┘        └──────────────┬───────────────┘
        ▲                                             │ webhooks
        │ Service Worker: caché + cola offline        ▼
        │                                     Make (cuenta nueva)
   IndexedDB (borradores,                     └─► Gmail / Drive / calendario
   cola de sincronización)
```

## Módulos del dashboard → datos
| Módulo | Tablas principales |
|---|---|
| Overview | agregados de todas las tablas (vistas) |
| Brand CRM | `brands`, `brand_contacts`, `interactions` |
| Oportunidades y postulaciones | `opportunities` |
| Campañas y colaboraciones | `campaigns`, `deliverables` |
| Ideas de contenido | `content_ideas` |
| Hooks y guiones | `scripts` (+ `script_versions` en v2) |
| Teleprompter | lee `scripts`; ajustes en `settings` |
| Calendario editorial | `calendar_items` |
| Video Editing Studio | `video_projects`, `media_assets` |
| AI Video Production Lab | `video_projects` (tipo `ai`), `media_assets` |
| Photo Studio | `photo_projects`, `media_assets` |
| Portfolio Builder | `portfolio_items`, `portfolio_settings` |
| Media Kit Builder | `media_kits` |
| Email Studio | `email_templates`, `email_drafts` |
| Contratos y entregables | `contracts`, `deliverables` |
| Calculadora de tarifas | `rate_cards`, `rate_quotes` |
| Ingresos y gastos | `transactions` |
| Biblioteca y Skills | `resources`, `resources_skills` |
| Centro de automatizaciones | `automations`, `automation_runs` |
| Ajustes | `settings` |

## Portfolio público
Un único origen web. Rutas públicas leen solo vistas/tablas con `is_published = true` mediante rol `anon` (políticas RLS de solo lectura). Cualquier edición ocurre en `/app/portfolio` con sesión. Los archivos públicos viven en el bucket `portfolio` (lectura pública); los originales en buckets privados.

## Auth y sesión
- Supabase Auth, correo + enlace mágico/OTP (sin contraseñas guardadas por nosotros).
- Registro público **desactivado** tras crear la cuenta de Dailin.
- Sesión persistente (refresh token en almacenamiento seguro del navegador); la PWA reabre sin pedir login.

## Offline, autoguardado y sincronización
- Formularios y editores escriben en IndexedDB al instante y sincronizan con debounce (≈800 ms) a Supabase.
- Conflictos: última escritura gana por `updated_at`, con aviso si el servidor es más nuevo.
- Subidas de video/foto reanudables (TUS de Supabase Storage).
- Límite de plan gratuito de Storage: ver `docs/DECISIONS.md` (ADR-005).

## Producción audiovisual
1. Subida de grabaciones → bucket privado `raw-media`.
2. **Subtítulos:** transcripción local con Whisper en el navegador (WASM, gratis) como opción por defecto; proveedores de pago solo con autorización.
3. **Edición:** línea de tiempo en el cliente (cortes, B-roll, textos animados, overlays) → render con ffmpeg.wasm; límites de memoria en iOS documentados, con plan de worker de render si hace falta.
4. **Skills:** los 13 Skills guían flujos (cortes, ritmo, subtítulos, B-roll…) y se exponen como recetas reutilizables.
5. Exportación → bucket `deliverables`, enlace firmado para marcas, copia opcional a Drive vía Make.

## Seguridad (resumen; detalle en SECURITY.md)
RLS en todo, `owner_id = auth.uid()`, buckets privados, URLs firmadas con expiración, secretos fuera del repo, CSP estricta, dependencias auditadas en CI.

## CI/CD
GitHub Actions: lint + typecheck + test + build en cada PR; despliegue a GitHub Pages en merge a `main`; verificación de migraciones SQL.

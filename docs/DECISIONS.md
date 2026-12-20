# Decisiones de arquitectura (ADR)

Estado: **Propuesta** = recomendada por Claude, pendiente de OK de Dailin si implica costo o cambio de cuenta.

## ADR-001 — SPA/PWA con Vite + React + TypeScript (Aceptada)
Un solo código para iPhone/iPad instalable como PWA. Sin SSR: el dashboard es privado y el portfolio puede prerenderizarse para SEO más adelante. Evita depender de un hosting con servidor.

## ADR-002 — Supabase como backend único (Aceptada, por indicación de Dailin)
Auth + Postgres + Storage + Edge Functions en una cuenta nueva. RLS como barrera principal de seguridad.

## ADR-003 — Hosting: GitHub Pages con repo público (Aceptada, decisión de Dailin)
Gratis y sin cuentas extra. Consecuencias:
- El código es público; la seguridad descansa en Supabase (RLS + Auth), nunca en ocultar el frontend.
- Sitio estático: sin servidor, sin variables secretas en el build (solo `anon` key, que es pública por diseño).
- Se sirve en subruta (`/dailin-creates-ugc/`) salvo que se añada dominio propio: base path configurable, `404.html` como fallback SPA, PWA con `scope`/`start_url` acordes.
- Despliegue: `.github/workflows/pages.yml` (Settings → Pages → Source: GitHub Actions).
- Las URLs de Supabase/anon key se guardan como *variables* de Actions (no secretos).

## ADR-004 — Edición de video en el navegador (Propuesta)
ffmpeg.wasm + WebCodecs: gratis y funciona en iPad/iPhone con límites de memoria (clips cortos 9:16 funcionan; archivos muy grandes pueden fallar en iPhone). Plan B sin costo inicial: worker de render en GitHub Actions para trabajos pesados; plan C (de pago, requiere autorización): servicio de render.

## ADR-005 — Almacenamiento (Aceptada con límite conocido)
El plan gratuito de Supabase tiene cuota limitada de Storage y tamaño máximo por archivo. Estrategia: originales pesados en Google Drive (organizados por Make), Supabase guarda metadatos, miniaturas, proxies y entregables finales. Se verifica la cuota real al crear el proyecto.

## ADR-006 — Subtítulos (Propuesta)
Whisper WASM en el navegador (gratis, más lento). APIs de transcripción de pago solo con autorización explícita.

## ADR-007 — Un solo usuario, multi-tenant-ready (Aceptada)
Todas las tablas llevan `owner_id`. Hoy solo existe Dailin; si algún día hay asistentes, se amplía con una tabla de miembros sin reescribir el modelo.

## ADR-008 — Sin datos de ejemplo (Aceptada)
Ningún seed con marcas, clientes o métricas. Estados vacíos con guía de primer uso.

## ADR-009 — Frontend sin build ni dependencias npm (Obsoleta, sustituida por ADR-010)
Contexto: el entorno de construcción no tenía acceso a npm y el sitio es estático en Pages.
Decisión: JS nativo con módulos ES, `supabase-js` desde esm.sh, service worker propio. `npm run build` solo copia, fija el base path y genera la lista de precaché.
Consecuencias: cero cadena de suministro npm y despliegue trivial; a cambio, sin TypeScript ni tests de componentes. Si la app crece (editor de video), se migra el módulo afectado a Vite+TS sin tocar el resto. Riesgo: dependencia en tiempo de ejecución de esm.sh (se cachea en el service worker); mitigación futura: copiar `supabase-js` al repo.

Nota: este ADR se numeraba por error como ADR-006, igual que el de subtítulos. Se renumera a ADR-009; el código JS nativo de la v0.1 ya fue eliminado.

## ADR-010 — Frontend Vite + React + TypeScript (Aceptada)
Contexto: la app creció (Studio, edit room, calendario, portfolio editable) y la v0.1 en JS nativo ya no escalaba ni se podía probar.
Decisión: Vite + React + TypeScript estricto en `apps/web`, `supabase-js` como dependencia npm, TanStack Query para estado y sincronización, PWA con service worker. Deploy estático a GitHub Pages con base path `/dailin-creates-ugc/` y fallback `404.html`.
Consecuencias: tipos y componentes reutilizables; a cambio, cadena de suministro npm. Mitigación: CI con typecheck, build y escaneo de secretos; sin `any` salvo justificación comentada. Faltan pruebas automatizadas nuevas (las de la v0.1 se eliminaron con su código).

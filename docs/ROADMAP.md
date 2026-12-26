# Roadmap

## Fase 0 — Fundaciones (esta entrega)
- [x] Arquitectura, ADRs, seguridad, esquema SQL v1 con RLS, CI.
- [x] Repo público en GitHub y primer push.
- [ ] GitHub Pages activado (Settings → Pages → Source: GitHub Actions).
- [ ] Proyecto Supabase nuevo + migración 0001 + verificación de advisors.
- [ ] Carpetas de Google Drive (ver `drive/DRIVE-STRUCTURE.md`).
- [ ] Cuenta nueva de Make + webhook de prueba.

## Fase 1 — Diseño y shell (hecho; reescrito en Vite + React + TS)
- [x] Dirección de arte documentada.
- [x] Tokens en CSS, shell táctil, PWA instalable, login, sesión persistente.

## Fase 2 — Núcleo de negocio (hecho en v0.1, sin datos reales aún)
Brand CRM · Oportunidades · Campañas · Contratos y entregables · Ingresos y gastos · Calculadora de tarifas.
Pendiente: subir PDF de contratos y recibos (bucket `assets`), cola offline con autoguardado.

## Fase 3 — Creación (hecho en v0.1)
Ideas · Guiones · Teleprompter · Calendario editorial · Email (plantillas y borradores; el envío se hace desde tu app de correo).

## Fase 4 — Studio
Subida de grabaciones · subtítulos · editor de cortes/B-roll/animaciones · exportación · Photo Studio · AI Video Production Lab · integración de los 13 Skills.

## Fase 5 — Portfolio y Media Kit
Portfolio Builder editable, vista pública, Media Kit exportable (PDF).

## Fase 6 — Automatizaciones
Escenarios de Make (Drive ↔ Supabase, recordatorios, avisos), centro de automatizaciones con historial real.

## Pendientes que requieren decisión/autorización de Dailin
- Cualquier servicio de pago (render, transcripción, IA de video).
- Dominio propio para el portfolio.

## Estado a 20 dic 2026
- [x] Supabase, Pages, CI y dominio `creates.thelaunchera.com` funcionando.
- [x] Studio, Series IA (`/centro/series-ia`), biblioteca de material con Drive, edit room.
- [x] Guiones y prompts de Higgsfield de The UGC Delusion cargados en Series IA (viven en Supabase, no en el repo).
- [x] Motion: contadores animados, buscador rápido (⌘K / "Buscar y saltar"), portafolio público con titular animado y encabezado de vidrio.
- [x] Montaje: "Editar por mí" (quita muletillas, estilo Karaoke, titular grande, revisión de zona segura). Reglas simples, sin IA de pago.
- [x] Idea a guion (`/centro/desarrollar`): estructura, duración, hook, caption y CTA, guardar y programar grabación. Días de grabación (`/centro/grabacion`).
- [x] Días de grabación (`/centro/grabacion`): "Grabar aquí" (cámara frontal + teleprompter con el guion elegido, cuenta regresiva, repetir/guardar) y "Subir clips"; ambos guardan en el Drive UGC y registran en `media_assets`. Al guardar un clip grabado con un guion, la idea pasa de "Listo para grabar" a "Grabada". Falta probar en iPhone/iPad reales.
- [ ] Próximamente: Trending Topics (necesita fuente de datos externa), escribir guion con IA dentro de la app (de pago: requiere autorización y costo), estadísticas por plataforma (espera Metricool).
- [ ] Montaje pendiente: clasificar material por contenido, pantallas negras con capturas y etiquetas "/feature 1/", revisión de miniaturas, archivo de proyecto, exportación MP4 de alta calidad.
- [ ] Subir las imágenes de escenas desde el iPad: EP02 y EP03 (EP03 escenas 5 y 6 aún por generar) y fotos del portafolio.
- [ ] Conectar redes (Metricool) — en curso por otro agente.
- [ ] Make nuevo.
- [ ] Idioma de toda la app en inglés (Ajustes lo marca "Próximamente"; hoy solo el portfolio, media kit y correos tienen versión EN).
- [x] Pruebas automatizadas de pantallas en CI (`apps/web/tests/`). Falta cubrir cámara, Drive y exportación.
- [ ] AI Video Lab y Photo Studio: "Próximamente".

## Notas técnicas
- Hay dos migraciones con prefijo `0002_` (`0002_footage_library.sql` y `0002_public_portfolio_media.sql`). Ambas ya están aplicadas y no se renombran para no romper el historial. Desde `0003` la numeración es única; la siguiente migración usa `0005`.

## Portadas y carruseles + subtítulos (dic 2026)
- Hecho: `/centro/portadas` (Cover Studio y Carrusel Studio): capas de texto y fotos, fondo de color, degradado o foto propia, arrastrar y pellizcar con el dedo, deshacer, exportar PNG (9:16, 4:5, 1:1; hoja de compartir en iPhone).
- Hecho: quitar fondo en el dispositivo (personas con MediaPipe cargado de jsDelivr; fondo liso por color), «Texto detrás de mí» en fotos.
- Hecho: Montaje con 18 letras, 3 efectos nuevos, caja recta, subir tu propia letra, mover el texto con el dedo y «Detrás de mí» sobre el video.
- Límite: fotos, letras y diseños de Portadas viven en este dispositivo (IndexedDB y localStorage); se guardan también en la nube desde el 2026-12-23 (`lib/mirror.ts`).
- Límite: el recorte automático detecta personas; objetos en fondos complejos no. «Texto detrás de mí» en video depende de la velocidad del teléfono y no está probado con clips largos.
- Pendiente: borrador de recorte con pincel, plantillas de portada, subir elementos a Drive.

## Pantalla grande y orden (dic 2026)
- Hecho: resplandor cálido (rosa, coral, violeta) que se mueve por toda la interfaz (`wide.css`); se detiene con movimiento reducido.
- Hecho: en pantallas ≥1280 px, Inicio tiene panel derecho con calendario del mes y línea de tiempo de próximas fechas; en iPhone/iPad todo sigue en una columna.
- Hecho: menú reordenado: Crear (Ideas, Idea a guion, Guiones, Teleprompter), Producir (Días de grabación, Biblioteca, Edit room, Montaje, Skills de edición), Studio (Series y piezas, Series IA, Portadas, AI Video Lab, Photo Studio), Marca (Portafolio, Media Kit).
- Hecho: Guiones e Ideas con filtros (idioma o etapa) y buscador. Skills de edición en su propia página (`/centro/skills`), agrupadas por tipo de video (`lib/skillGroups.ts`); el contenido de las skills no se tocó.
- Verificado: CI (typecheck + build). No verificado: aspecto en pantalla grande real y en iPhone/iPad (probar tras el deploy).

- [x] Series IA: panel de producción por escena (prompts copiables, subida y aprobación de clips). Pendiente: conectar Higgsfield por API (requiere autorización de costo) y unir los clips en el edit room.

## Cuentas por marca (dic 2026)
- Hecho: `/centro/cuentas`, filtro del Calendario por cuenta y cuenta en cada fecha (migración `0031`).
- Próximamente: resultados separados por cuenta y conexión real con cada red.

## Card Studio (dic 2026)
- Hecho: tienda pública en `/tarjetas/` con pago, enlace privado, correo y pedidos en `/centro/tarjetas` (ver `docs/TARJETAS.md`).
- Falta: primera compra real y prueba en iPhone/iPad con sonido.
- No construido: editar una tarjeta ya pagada, descuentos, cálculo de impuestos y enlace desde la tienda de Pop & Peel (otro repo).

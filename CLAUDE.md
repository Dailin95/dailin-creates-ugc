# CLAUDE.md — Dailin Creates UGC

Instrucciones permanentes para cualquier agente (Claude Code u otro) que trabaje en este repo.
Lee este archivo completo antes de tocar código. Mantenlo actualizado.

## 1. Qué es este proyecto
Plataforma privada + pública del negocio UGC de Dailin. Tres áreas conectadas:
1. **Dashboard** (privado): centro de control del negocio.
2. **Portfolio** (público): portafolio profesional, editable desde el Dashboard.
3. **Creative Studio**: producción de contenido (video, foto, campañas).

Dueña y única usuaria: Dailin. Idioma de la UI: español (con soporte EN para portfolio/media kit/emails a marcas).

## 2. Reglas duras (no negociables)
- **Aislamiento total.** Solo cuentas exclusivas de este proyecto: correo propio del proyecto, GitHub `dailin-creates-ugc` (**público**, con GitHub Pages), Supabase nuevo, Make nuevo, Google Drive del mismo correo.
- **NO usar:** Neon, Cloudflare, ni cuentas, datos o marcas de otros negocios de la dueña.
- **No inventar datos.** Cero marcas, clientes, colaboraciones, métricas, testimonios o tarifas ficticias. Estados vacíos reales en lugar de datos de relleno. Los seeds solo contienen catálogos neutros (etapas de pipeline, plantillas vacías), nunca clientes.
- **Sin gasto sin autorización.** No contratar ni activar planes de pago, APIs de pago ni créditos. Si algo cuesta dinero, detente y pregunta con el costo estimado.
- **Repo público.** Todo lo que se commitee lo ve cualquiera. Nunca subir: datos de marcas/clientes, contratos, tarifas, ingresos, fotos/videos de clientes, correos o teléfonos personales, llaves. Los datos reales viven solo en Supabase (protegidos por RLS + login). Los Skills de terceros se suben solo con confirmación de que su licencia lo permite.
- **Secretos.** Nunca commitear llaves, tokens, `.env`, service-role keys ni archivos privados. Solo `.env.example` con nombres de variables. Las llaves de servicio viven en GitHub Secrets / variables del hosting / Supabase Edge secrets. La `anon` key es pública por diseño; la `service_role` jamás va al cliente.
- **Seguridad en Supabase.** Toda tabla en `public` con RLS activado y políticas explícitas. Buckets privados por defecto. Toda migración nueva debe incluir RLS. Correr `get_advisors` (security) tras cada migración.
- **Funcionalidad real.** Prohibido botones decorativos. Cada control guarda/lee datos reales o no se muestra. Si algo aún no está listo, se marca “Próximamente” en la UI y se registra en `docs/ROADMAP.md`.
- **Verificar todo.** Ninguna tarea se da por terminada sin evidencia: tests, build, captura en viewport iPhone/iPad, o consulta SQL. Reportar qué se verificó y qué no.
- **Documentar.** Cada cambio relevante actualiza `docs/` y la sección “Estado actual” de este archivo.

## 3. Stack (ver `docs/DECISIONS.md` para el porqué)
- Frontend: **Vite + React + TypeScript** (reescrito sobre la v0.1 en JS nativo; ver ADR-010; el ADR de JS nativo es ahora ADR-009, obsoleto), PWA táctil. `supabase-js` como dependencia npm.
- Backend: Supabase (Postgres + Auth + Storage + Edge Functions) con RLS.
- Estado/sync: TanStack Query + cola offline (IndexedDB) + autoguardado con debounce.
- Video/foto: ffmpeg.wasm y Canvas/WebCodecs en el navegador; render pesado vía worker opcional (pendiente de aprobar, ver ROADMAP).
- Automatizaciones: Make (cuenta nueva) vía webhooks hacia Edge Functions.
- Hosting: **GitHub Pages** (repo público, gratis, deploy por GitHub Actions). Al ser estático: base path `/dailin-creates-ugc/`, fallback `404.html` y rutas compatibles con subruta. Pages no ejecuta servidor: todo lo dinámico va a Supabase.

## 4. Estructura
```
apps/web/            App Vite+React (dashboard, portfolio público, studio)
packages/ui/         Sistema de diseño (tokens y componentes) — se crea tras analizar referencias
packages/shared/     Tipos, validaciones (zod), utilidades
supabase/            config, migraciones SQL, seed, edge functions
.claude/skills/      Skills compatibles con Claude Code (incluye los 13 de edición de video)
shared/              Perfil, audiencias, voz, calidad y flujo de los agentes UGC
work/                Entregables de los agentes UGC (sin datos privados)
handoffs/            Entregas entre agentes UGC
docs/                Arquitectura, decisiones, seguridad, roadmap, setup de cuentas, brief de diseño
.github/workflows/   CI y deploy
drive/               Mapa de carpetas de Google Drive (solo documentación, sin archivos privados)
```

## 5. Convenciones
- TypeScript estricto. Sin `any` salvo justificación comentada.
- Tablas en `snake_case` plural, columnas `owner_id uuid references auth.users` en toda tabla de negocio.
- Migraciones: `supabase/migrations/NNNN_descripcion.sql`, idempotentes cuando sea posible, nunca editar una ya aplicada.
- Commits: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
- Ramas: `main` protegida; trabajo en `feat/*` con PR y CI verde.
- Táctil primero: objetivos ≥ 44 px, sin dependencia de hover, safe-areas de iOS, gestos nativos respetados.
- Accesibilidad: contraste AA, labels reales, foco visible.

## 6. Diseño
Dirección aprobada a partir de las referencias de Dailin: ver `docs/DESIGN-BRIEF.md`. Editorial, premium, con personalidad; nada de plantilla genérica de dashboard. Tokens en `apps/web/src/styles.css`. Estilo principal del Centro: **Cielo** (`apps/web/src/sky.css`, cielo azul y rosa con paneles de cristal, referencia de Dailin del 2026-12-21); «Crema» queda como opción en Ajustes. El portafolio público no usa el estilo Cielo.

## 7. Skills
Los 13 Skills de edición de video llegan de Dailin. Se guardan en `.claude/skills/<nombre>/SKILL.md`, se indexan en `.claude/skills/README.md` y se espejan en la tabla `resources_skills` para verlos desde el dashboard. No modificar el contenido de un Skill sin avisar; las adaptaciones van en un archivo aparte.

## 8. Estado actual
- [x] Arquitectura, repo público, Pages, CI.
- [x] Supabase: esquema v1 + `0002` (lectura pública de portadas publicadas), RLS en todo, advisors sin hallazgos críticos.
- [x] 13 Skills importados al repo.
- [x] App v0.1 (`apps/web`): login (código por correo o contraseña), Overview, Brand CRM (+contactos, conversaciones), oportunidades, campañas (+entregables), contratos, ideas, guiones, teleprompter, calendario, plantillas y borradores de email, ingresos y gastos, calculadora de tarifas, recursos, biblioteca de Skills (importa desde el repo), automatizaciones (registro), ajustes, editor de portfolio y portfolio público.
- [x] Studio: series y piezas por etapa (`/centro/studio`), Series IA aparte (`/centro/series-ia`, 24 escenas con subida de imagen), biblioteca de material con Drive, transcripción en el dispositivo (Whisper) y edit room. Ver `docs/STUDIO.md`. Migraciones `0002` (x2) y `0003` aplicadas.
- [x] Motion y buscador (`Palette`), "Editar por mí" en Montaje, Idea a guion (`/centro/desarrollar`) y Días de grabación (`/centro/grabacion`). Pendientes y "Próximamente" en `docs/ROADMAP.md`.
- [x] Días de grabación con "Grabar aquí" (teleprompter sobre la cámara) y "Subir clips" (`RecordStudio.tsx`, `lib/ingest.ts`). Pendiente: build en CI y prueba en iPhone/iPad.
- [x] Solicitudes: formulario en el portafolio (`components/InquiryForm.tsx`) → Edge Function `inquiry` (pública, valida, trampa anti-bots y límite por hora) → `public.inquiries` → pantalla `/centro/solicitudes` (en vivo, responder, pasar a oportunidades) + notificaciones push Web Push propias (sin servicios externos; llaves VAPID en `push_keys`, solo service role). Ver `docs/NOTIFICACIONES.md`. Pendiente: prueba real en iPhone/iPad.
- [x] Publicaciones (`/centro/publicaciones`): portada, ganchos y estructura por pieza (`studio_pieces`, migración `0006`), guía rápida y botón «Hacer portada». Portadas: caja de texto visible y «+ Texto».
- [x] Flujo de grabación: «Pasar a guion» en Publicaciones (crea el guion desde `script`, mueve la etapa y agenda la grabación), **Grabar** (`/centro/grabar`: piezas en Guion/Grabación, casilla «Ya lo grabé» → Edición, «Grabar con teleprompter» abre `/centro/teleprompter?s=<id>&rec=1`: cámara y teleprompter en la misma pantalla, el texto avanza solo mientras grabas y el clip se guarda en Drive y la pieza pasa sola a Edición; el enlace del video queda en Grabar)., **Bandeja** (`/centro/bandeja`: ideas nuevas para aceptar/descartar y ganchos nuevos para usar). Teleprompter y grabación avisan de espacios `[ASÍ]` sin rellenar (`lib/slots.ts`). Al pasar una pieza a Listo en Studio se agenda su publicación en el calendario (una por día, 12:00, `lib/publishPlan.ts`). Sin migraciones nuevas.
- [x] Series IA con producción por escena (prompts de Higgsfield, subida y aprobación de clips; migración `0007`). Falta generar las imágenes de EP03 escenas 5 y 6 y los clips.
- [x] Guiones en bloques cortos (Guion, Tomas, Edición, Caption y CTA); el teleprompter lee solo el guion; Grabar sin episodios de la serie IA.
- [x] Botón «Actualizar» (arriba a la derecha, `RefreshButton.tsx`): recarga los datos de la pantalla y busca versión nueva de la app. Sin probar en iPad.
- [x] Plan de la semana (`/centro/plan`, migración `0008`): arma 2 piezas por día + aplicar a gigs; ropa y toma por tipo de video; marcar una pieza actualiza su etapa. Sin probar en iPad.
- [x] Menú lateral que se recoge (botón ‹ en el menú, ☰ para volver a abrirlo; se recuerda en el dispositivo). Sin probar en iPad.
- [x] Montaje acepta clips sin voz (entran completos, sin transcribir), «Llevar a Montaje» desde la Biblioteca (`/centro/montaje?p=<proyecto>`) y «Tu voz encima» (`lib/voiceover.ts`: grabar o subir audio, subtítulos de la voz, volumen original; la voz se guarda solo en el dispositivo). Los clips sin voz se recortan (desde/hasta) y «Preparar montaje» recupera lo guardado con «Guardar». Sin probar en iPhone/iPad.
- [x] Exportar en Montaje cuadro por cuadro (`lib/render.ts`, WebCodecs + `mediabunny`, gratis y en el dispositivo): con porcentaje, cancelar y vista del video listo; ya no graba la reproducción en vivo. La vista previa usa dos reproductores y mantiene la última imagen entre clips (antes quedaba 1,5–2 s en negro en iPhone). Probado en Chrome con tamaño de iPhone; sin probar en iPhone/iPad.
- [x] Portadas: la foto se reajusta al cambiar de tamaño (`refitSlide` en `lib/design.ts`); «Foto completa» rellena los lados con la misma foto desenfocada y «Llenar el cuadro» recorta. Probado en Chrome con tamaño de iPhone; sin probar en iPhone/iPad.
- [ ] Subir las 44 imágenes del respaldo (escenas IA y portafolio) desde el iPad; conectar redes; AI Video Lab y Photo Studio: “Próximamente”.
- [x] Dominio `creates.thelaunchera.com` funcionando; carpeta Drive del proyecto creada (01 Material, 02 Series IA, 03 Portafolio).
- [x] Portadas y carruseles (`/centro/portadas`), quitar fondo en el dispositivo, texto detrás de ti en foto y en video (sin probar en el teléfono de Dailin; ver ROADMAP).
- [x] **Mi estilo** en Portadas (letras, colores, fondo de títulos y usuario; «Aplicar mi estilo a todo» y «Usar este texto como mi estilo», guardado en el dispositivo), **guion del carrusel** (guion por diapositiva + guion completo que crea las diapositivas) y **1 video → 6 piezas** (`/centro/reutilizar`: de un guion y, opcional, 3 cuadros del video salen portada de reel, post, carrusel y 3 historias con captions; «Editar» abre la pieza en Portadas). Motor compartido en `lib/design.ts` y `lib/repurpose.ts`. Sin migraciones. Sin probar en iPhone/iPad.
- [x] **Carruseles de la semana** (migración `0016`, tabla `carousel_drafts` con RLS): el agente semanal (domingo) toma lo ya grabado, investiga el tema y deja guiones de carrusel (un bloque por diapositiva) con caption y fuentes; aparecen arriba en `/centro/reutilizar` para abrir con Mi estilo, guardar, marcar hecho o descartar.
- [x] **Estilos de referencia** (Pinterest de Dailin) en Mi estilo y en 1 video → 6 piezas: Mi marca, Rosa pop (foto + letra gruesa a la izquierda + etiquetas rosas `[ así ]` + estrellitas), Editorial burdeos (burdeos/azul cielo + letra a mano), Libreta (notas tipo tarjeta + letra a mano + pegatinas) y Mantequilla y azul (amarillo/azul marino + polaroids). Nuevos en el editor: «+ Etiqueta», «+ Estrellita», fondo «Tarjeta (nota)», texto a la izquierda y «Marco polaroid». Probado con render en Chrome sin cabeza (sin las letras de Google); sin probar en iPhone/iPad.
- [x] **Estilos también en video** (`lib/videolook.ts`): en Montaje, «Estilo del video» aplica el mismo estilo a subtítulos y al titular del gancho (etiqueta + título + estrellitas, entra con zoom y se va con fundido, dentro de la zona segura 9:16); «Editar por mí» usa tu estilo en vez de Karaoke; queda «Titular clásico». Sigue los Skills dc-theme-factory, dc-frontend-design y dc-facecammaxxing. Probado con render sobre un cuadro en Chrome sin cabeza; sin probar exportando en iPhone/iPad.
- [x] Pantalla grande (panel derecho en Inicio), resplandor animado, menú reordenado, Guiones/Ideas con filtros y Skills agrupadas en `/centro/skills`. Pendiente: probar en iPad/pantalla grande.
- [x] Drive permanente (`docs/DRIVE.md`): Edge Function `drive-auth` + tabla `drive_tokens` (migración `0009`). Conectar Drive probado el 2026-12-20 (secreto configurado, token guardado en `drive_tokens`). Sin comprobar: subir archivo, refrescar tras 1 hora y desconectar.
- [x] Ingresos y gastos con resumen por moneda, Ideas del Studio agrupadas, Plan de la semana editable (mover/agregar/quitar) y Media Kit con fotos y videos.
- [x] Marcas (CRM) en tablero por etapas: arrastrar y soltar con mouse, lápiz o dedo (asa ⠿ en táctil), vista Lista para teléfono, la vista elegida se recuerda. Probado con Playwright (mouse y toque) sobre datos de prueba; sin probar en el iPad de Dailin.
- [x] Automatizaciones (`docs/NOTIFICACIONES.md`): cada solicitud pasa sola a Oportunidades (crea la marca si no existe) y recibe respuesta automática por Resend; resumen push diario 8 a. m. (ideas nuevas del agente + entregas/fechas cercanas) con pg_cron (`0013`–`0015`). Sin probar de punta a punta: falta la primera solicitud real y el primer resumen.
- [x] Portafolio en inglés: botón ES/EN (abre en el idioma del navegador; `?lang=en`), textos fijos traducidos, sección «English version» en el editor (lo vacío cae al español, guardado en `sections` tipo `en`), formulario bilingüe. Vista previa al compartir (`public/og.jpg`, meta OG/Twitter).
- [x] Documentos (`docs/DOCUMENTOS.md`): cotizaciones, facturas y contratos con PDF, ES/EN, desde oportunidades/campañas/solicitudes; factura enviada → ingreso pendiente; aviso de cobro en el resumen diario. Respaldo semanal a Drive (`backup`). Probado: hojas y PDF con Playwright sobre datos de prueba; falta probar en iPhone/iPad y el primer respaldo real.
- [x] Portada del portafolio como la referencia de Dailin (2026-12-20): fondo salvia, nombre gigante con la foto recortada encima, nota de papel «UGC that connects / UGC que conecta», 3 botones en una fila, botón verde «Explore my work», íconos IG/TikTok y correo. Probado con Chrome sin cabeza en 390/1024/1280 (sin letras de Google); sin probar en iPhone/iPad.
- [x] **Tu equipo** (`/centro/equipo`, migración `0019`, `docs/EQUIPO.md`): las cinco agentes dejan paquetes; aprobar copia todo al Centro, pedir cambios los devuelve. Estilo **Cielo** en todo el Centro. Probado: aprobación en Postgres local (RLS, sin duplicar) y 37 rutas × 4 tamaños con datos de prueba, sin errores ni desbordes; sin probar en iPhone/iPad.
- [x] **Mi marca** (`/centro/mi-marca`, `brand_notes`): historias, metas, frases, gustos y límites que las agentes leen antes de escribir. **Resultados** (`/centro/resultados`, `video_results`): números reales puestos a mano hasta conectar las redes; con 4 o más separa por la mediana de vistas y permite pedir otra versión al equipo. **3 versiones, 3 ganchos** en Montaje. **Biblioteca por tipo de toma** (`lib/cliptype.ts`, `media_assets.clip_type` para corregir a mano) con buscador. Migración `0020`. Probado en Chrome: tres exportaciones reales de un clip de prueba con audio y ganchos distintos, parar a la mitad, y 39 rutas × 4 tamaños; sin probar en iPhone/iPad.
- [ ] Edición completa sin abrir la app (render en la nube): puede tener costo, pendiente de autorización. Métricas y publicación automáticas: pendiente de conectar las redes de UGC en Metricool.
- [x] Portafolio: foto en «Sobre mí» (`public/sobre-mi.jpg` por defecto; se cambia en el editor, `sections` tipo `about_photo`) y formulario corto: nombre, marca, correo y mensaje (sin web, tipo, presupuesto ni plazo; la función `inquiry` los sigue aceptando). Probado con Chrome sin cabeza y datos simulados; sin probar en iPhone/iPad.
- [x] Portafolio por colecciones: las fotos tituladas «Colección — toma» se agrupan en una fila deslizable; 8 colecciones de Dailin (41 fotos y 2 videos en marco de teléfono con portada, se abren al tocar; `public/colecciones/`, filas en `portfolio_items` con `media_path` `site/…`; cada `.mp4` lleva su portada `.webp` con el mismo nombre y `.gitignore` los exceptúa). Son imágenes hechas con IA: la descripción «Concepto con IA» muestra el aviso traducido; no quitarlo ni presentarlas como trabajo para marcas. Probado con Chrome sin cabeza y datos simulados; sin probar en iPhone/iPad.
- [x] Centro más cómodo: **Menú** del teléfono por grupos con buscador (cabe en una pantalla), botón **Atrás** en todas las pantallas y memoria de 5 minutos de la pantalla y la altura (`lib/place.ts`; no guarda lo escrito sin guardar). Portafolio del Centro por **colecciones** (`pages/Muestras.tsx`). El portafolio público no enlaza al Centro ni ofrece instalarlo: se entra por `/centro`. Probado con Chrome sin cabeza y datos simulados en 390/820/1280; sin probar en iPhone/iPad.
- [x] Botones en el teléfono: las filas `.actions` bajan de línea y llenan la tarjeta (`components/phone.css`). `.main` oculta lo que se sale, así que medir `scrollWidth` no detecta cortes: revisar los bordes de cada botón con datos dentro. Probado en 37 pantallas × 6 tamaños (320–1280) con datos simulados; sin probar en iPhone/iPad.
- [x] «La edición creativa» del portafolio: una fila de 3 fotos (la primera de cada categoría publicada); tocarla filtra el trabajo. Las especialidades quedan solo en la cinta.
- [x] **Haz esto ahora** (Inicio, `lib/next.ts` + `components/NowCard.tsx`): una sola tarea según el tiempo (10 min, 20 min, 1 hora), con reglas fijas sobre los datos reales (sin IA ni costo), «Ya lo hice», «Otra cosa» (vuelve al día siguiente) y «Deshacer». Reemplaza la tarjeta «Qué sigue». **Sesión de grabación** (`/centro/sesion`, `pages/Sesion.tsx`): junta guiones listos del mismo tipo de toma, cámara a pantalla completa con teleprompter, varias tomas por video y subida a Drive en segundo plano (`lib/clipqueue.ts`; la pieza pasa a Edición solo cuando su video se guardó; si falla se reintenta o se guarda en el teléfono). Cada video va a su propia carpeta de proyecto. El teleprompter con cámara ya lee solo el guion, no las tomas ni la edición. Sin migraciones. Probado con Chrome sin cabeza, cámara y Drive simulados; sin probar en iPhone/iPad.
- [x] **Portafolio editable completo** (`/centro/portafolio`: Portada, Secciones, Fotos, Textos). Portada (`pages/HeroEditor.tsx`, vista real `components/PfHero.tsx`): nombre, foto y elementos nuevos (texto, nota, etiqueta, dibujos, foto o PNG) con arrastre, tamaño, transparencia, giro, color, letra y capa; ES/EN; teléfono y computadora. Posiciones en % de la caja de la foto. Secciones (`pages/SectionsEditor.tsx`): orden, visibilidad, títulos y colores. Se guarda en `sections` tipos `hero` y `site` (`lib/site.ts`, lectura validada). La portada ya no trae la nota de papel por defecto. Textos fijos en `lib/portfolioText.ts`. Título en inglés por muestra (`title_en`, migración `0021`).
- [x] Íconos (`public/icons/portafolio-*` y `studio-*`, de Dailin): el portafolio y el Centro llevan el suyo (`lib/favicon.ts` y un script en `index.html`). Un ícono ya agregado a la pantalla de inicio no cambia solo: hay que quitarlo y agregarlo otra vez.
- [x] **Seguimiento de marcas** (`lib/followup.ts`): a los 7 días sin respuesta (día hábil; del 24 dic al 1 ene pasa a enero) avisa en Marcas y en «Haz esto ahora» y deja un borrador en Email Studio; nunca envía. **Descartar con motivo** en Tu equipo (`agent_packages.feedback`), que el equipo lee antes de proponer. Todo probado con Chrome sin cabeza y datos simulados; sin probar en iPhone/iPad.
- [x] **Recuperar contraseña** (`pages/Login.tsx` + Edge Function `recover`, pública, `verify_jwt` apagado): código por correo (Resend) creado y validado por Supabase Auth; responde igual exista o no la cuenta, solo escribe al correo de la cuenta y tiene tope de correos (`recovery_requests`, migración `0022`). Ojo: en iPhone, borrar y volver a agregar el ícono de la pantalla de inicio cierra la sesión.
- [x] **Plan único** (`/centro/plan`, `lib/schedule.ts`, migración `0023`): el calendario (`calendar_items.piece_id`) es la única lista de fechas; el Plan y el Calendario muestran lo mismo. Ritmo editable (`plan_settings`): por defecto graba 3 el sábado, edita el domingo y publica lunes, miércoles y viernes a las 12:00. «Llenar 4 semanas» usa los guiones listos y pone el caption del guion; «Reacomodar» mueve solo lo atrasado. Dos triggers mantienen iguales la etapa de la pieza y lo marcado en el calendario. `plan_items` queda solo para tareas sueltas (`aplicar`); sus filas `grabar` ya no se usan. No publica solo: falta conectar las redes. Reemplaza el plan de la migración `0008`. Probado: triggers y RLS en Postgres local, pantalla con Chrome sin cabeza y datos simulados; sin probar en iPhone/iPad.
- [x] Biblioteca: subir clips sin nombre de proyecto ya no los descarta (usa «Clips del <día>»), «Reintentar» para los que fallan, Drive se reconecta solo al abrir y el nombre original queda en `media_assets.notes`. Probado con Chrome sin cabeza y Drive simulado; sin probar en iPhone/iPad.
- [x] **Traer de Drive** en la Biblioteca (`docs/DRIVE.md`): elige archivos que ya están en Drive y entran al proyecto sin volver a subirlos. Falta que Dailin autorice el URI de redirección en Google Cloud. Probado con Chrome sin cabeza y Google simulado; sin probar con Google real ni en iPhone/iPad.
- [x] Biblioteca compacta: proyectos cerrados con miniaturas, uno abierto a la vez; la lista de subida se quita al terminar; «Archivar» guarda un proyecto aparte sin borrar nada (`media_assets.archived_at`, migración `0024`) y lo saca de Montaje. Probado con Chrome sin cabeza y datos simulados; sin probar en iPhone/iPad.
- [x] **Edición con retención** en Montaje: «Editar por mí» ajusta cada corte al sonido real (`lib/cleancut.ts`), une frases pegadas, quita tomas repetidas y acorta tomas sin voz a su mejor parte; efectos de pantalla por tipo de toma (`lib/motion.ts`: jump zoom al hablar, zoom lento y destello en b-roll, acercamiento en pantallas; Automáticos, Suaves o Ninguno); subtítulos «Destacar palabras clave» (3 palabras a la vez, la clave grande con marcador y rebote). **Proyecto ↔ pieza** (`studio_pieces.project_name`, migración `0025`, `lib/projectLink.ts`): cada proyecto de la Biblioteca se conecta con su pieza (por nombre o a mano en Montaje); sus ganchos llenan «3 versiones», su portada es el titular y su guion sale en pantalla sobre tomas sin voz. Biblioteca: «Cambiar nombre» y «Traer de Drive» nombra el proyecto como la carpeta. Guía para las agentes: `shared/EDICION-Y-RETENCION.md`. Probado con Chrome sin cabeza y clips de prueba (exportación real); sin probar en iPhone/iPad.
- [x] **Tipo de video** en Montaje (`lib/recipes.ts`): seis recetas (hablando a cámara, tutorial de pantalla, lugar o paseo, diario, producto, lista) que eligen las Skills `dc-*`, efectos, subtítulos y estilo; se detecta por las tomas y la pieza y «Editar por mí» la aplica. **Diseño del cuadro** (`lib/layouts.ts`, igual en vista previa y exportación): paneles de cristal (dc-glass-edit), pantalla dividida con burbuja de tu cara (dc-split-card), diario con polaroids y papel (dc-split-journal), producto en tarjeta animada con etiqueta (dc-motion-studio) y tarjetas de datos con número y barra (dc-hyperframes); cada receta trae el suyo. Skills muestra qué tipo usa cada una. Las agentes leen `shared/SKILLS-POR-TIPO.md`. Biblioteca: «Sumar videos» agrega clips (subidos o de Drive) a un proyecto existente. Sin migraciones. Sin probar en iPhone/iPad.
- [x] **Movimiento de la Biblioteca de Motion** (BrewedOps, libre para uso comercial; código propio en canvas, `lib/vmotion.ts`): transiciones entre tomas (fundido con desenfoque, círculo, cortina, persianas, deslizar, zoom), texturas (grano, luces desenfocadas, rayos de luz, partículas, resplandor), cierre con tu usuario (subrayado que se dibuja + check) y seis efectos de subtítulos nuevos en `lib/substyle.ts` (suben, desde borroso, letras que se descifran, brillo, ola, subrayado; los números cuentan desde cero). Cada receta trae su transición y textura. Probado con exportación real en Chrome sin cabeza; sin probar en iPhone/iPad.
- [x] **Mejores tomas y guion de voz** (`lib/bestshots.ts`): «Editar por mí» mira cuadros pequeños de cada toma sin voz (en el dispositivo) y puntúa nitidez, luz, color y temblor; se queda el mejor tramo, deja fuera las tomas borrosas, oscuras o movidas y las que sobran para el guion (siempre quedan 3) y lo explica en la Revisión. Si el video es casi todo sin voz, muestra «Guion para tu voz» con tiempos (desde el guion de la pieza), «Grabar mi voz con este guion» y «Copiar»; sin guion, «Pedir guion de voz al equipo» crea un pedido en `agent_packages`. Probado en Chrome sin cabeza con 5 clips de prueba; sin probar en iPhone/iPad.
- [x] **Subidas a Drive más fuertes** (`lib/drive.ts`): por partes de 8 MB; si se corta la señal pregunta a Google hasta dónde llegó y sigue (8 reintentos por parte, token renovado en subidas largas), aviso claro si Drive está lleno (403). La Biblioteca mantiene la pantalla encendida mientras sube (Wake Lock) y no vuelve a subir un archivo que ya está en el proyecto. Probado con Chrome sin cabeza: 20 MB en 3 partes con un corte a la mitad; sin probar en iPhone.
- [x] **Protección de duplicados** (`lib/dupes.ts`): un video con el mismo nombre original y tamaño entra una sola vez, venga de «Subir» o de «Traer de Drive», en cualquier proyecto (avisa en qué proyecto ya estaba). Cada proyecto muestra «Quitar N repetidos» (los guarda en Archivados, no borra Drive) y «Faltan en la serie de tu cámara» (huecos IMG_####). Probado: funciones con datos reales de Wynwood (faltan 6012, 6018, 6025–6030) y build; sin probar en iPhone.
- [x] **Sala de edición en vivo** en Montaje (`lib/livehud.ts`, `pages/montage.css`): mientras «Editar por mí» trabaja se ve cada toma analizándose (cuadro con marco de enfoque, barras de nitidez, luz y estabilidad, curva del puntaje y el tramo elegido en verde), las tomas con voz con sus frases, una tira de clips (✓ elegido, 🎙 con voz, ✕ fuera con motivo) y la línea del video que se va armando; al final «Ver el resultado». **Ver video** en la Biblioteca: se baja de Drive y se reproduce ahí mismo. Probado con Chrome sin cabeza y 5 clips de prueba; sin probar en iPhone.
- [ ] Make nuevo.
- [x] Supabase Auth (registro público y plantilla del correo): verificado por Dailin el 2026-12-20.
- Pruebas: CI instala con `npm ci` (lockfile real en `apps/web/package-lock.json`) y corre typecheck, build y `npm audit` bloqueante. Prueba de humo manual del 2026-12-20: 35 rutas × 4 tamaños (390, 744, 1133, 1280) con Supabase simulado, sin errores ni desbordes. Faltan pruebas automáticas en CI.

## 9. Forma de trabajar
Comunicación breve y directa, en español. Entregables terminados, no instrucciones. Tomar decisiones de diseño y copy sin presentar opciones abiertas. Uso principal desde iPhone/iPad.

## 10. Agentes UGC

Cinco agentes especializados crean contenido desde este repo. Son independientes de la app: no modifican `apps/`, `packages/`, `supabase/`, `drive/` ni `.github/`. No importan archivos de otros repositorios.

**Quién es Dailin:** emprendedora y creadora de contenido. Está comenzando y desarrollando su carrera en UGC y Tech UGC mientras comparte el proceso de manera honesta, humana y fácil de entender. No es una gurú. No afirmar experiencia, clientes, resultados o métricas sin su confirmación (`shared/DAILIN-PROFILE.md`).

**Audiencias:**
- **UGC general:** principalmente mujeres que quieren comenzar desde cero, aunque no tengan experiencia, seguidores, portafolio, confianza frente a la cámara o un espacio perfecto.
- **Tech UGC:** para todos. Aplicaciones, inteligencia artificial, herramientas digitales, gadgets y tecnología explicada de manera sencilla.

| Comando | Agente | Lee | Guarda en |
|---|---|---|---|
| `/alma` | Creative Strategist: ideas, hooks, campañas, investigación y briefs | `shared/` | `work/briefs/` |
| `/maya` | Scriptwriter: guiones, voice-over, texto en pantalla y storytelling | `shared/`, briefs | `work/scripts/` |
| `/cleo` | Graphic Designer: covers, thumbnails, carruseles, mood boards y gráficos | `shared/`, briefs, guiones | `work/designs/` |
| `/nova` | Video Producer & Editor: shot lists, grabación, B-roll y edición | `shared/`, briefs, guiones, diseños | `work/production/` |
| `/vera` | Brand Partnerships: marcas, pitches, follow-ups y oportunidades | `shared/`, trabajos aprobados de `work/` | `work/outreach/` |

**Activar un comando:** en Claude Code, escribe el comando y la solicitud. Ejemplo: `/alma ideas para un video sobre empezar en UGC sin seguidores`. Un agente a la vez. Están definidos en `.claude/skills/<agente>/SKILL.md`. En los Claude Projects no se usan: cada Project ya es un agente (`docs/PROJECT-CONNECTION-GUIDE.md`).

**Handoffs:** el agente que termina crea un archivo en `handoffs/` con la plantilla de `handoffs/README.md` y le dice a Dailin qué comando sigue. El siguiente lo lee antes de comenzar. 

**Turno automático:** una tarea programada corre a los cinco en orden y deja paquetes en `/centro/equipo` para que Dailin apruebe. Contrato de datos en `docs/EQUIPO.md`.

**Requiere la aprobación de Dailin:** marcar un entregable como `aprobado`; enviar correos o contactar marcas; aceptar, rechazar o negociar ofertas y contratos; definir tarifas, fechas o derechos de uso; publicar o programar; usar una experiencia personal, resultado o métrica; gastar dinero; compartir datos personales; cambiar `shared/` o las instrucciones de un agente; unir un pull request a `main`.

**Reglas:** cada agente respeta su especialidad y no modifica el `SKILL.md` de otro. No eliminar archivos ni sobrescribir entregables aprobados; las revisiones son versiones nuevas. No decir que algo se guardó, sincronizó, publicó o envió sin verificarlo. Documentos fáciles de leer en teléfono. **Repo público:** los datos reales de marcas van en el Centro, no en `work/` ni `handoffs/`. Nombres, versiones y estados en `shared/WORKFLOW.md`.

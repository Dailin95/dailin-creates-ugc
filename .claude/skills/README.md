# Skills del proyecto

Formato Claude Code: `.claude/skills/<nombre>/SKILL.md` con frontmatter `name` y `description`.

## Los 13 Skills de edición de video
Todos **importados** sin alterar su contenido. Los 12 `dc-*` son adaptaciones propias de Dailin Creates UGC, sin motor, código ni assets de terceros. `video-editing` indica origen ECC (terceros); la dueña confirmó que se puede publicar. Conservar su atribución.

Pendiente: insertarlos en la tabla `resources_skills` desde el dashboard (Biblioteca de Skills) y marcar qué herramientas del Studio (ffmpeg, Whisper) soporta cada uno.

| # | Skill | Propósito |
|---|---|---|
| 1 | `dc-animate-edit` | Microhistorias ilustradas en movimiento |
| 2 | `dc-animation-styles` | Animaciones originales con técnicas ilustradas |
| 3 | `dc-facecammaxxing` | Edición talking head con texto detrás del sujeto |
| 4 | `dc-frontend-design` | Dirección de arte de reels, composición y diseño editorial |
| 5 | `dc-glass-edit` | Talking head con paneles translúcidos y capas |
| 6 | `dc-herk-edit-kit` | Edición narrativa basada en transcripción |
| 7 | `dc-hyperframes` | Animaciones HTML, datos y gráficos para reels |
| 8 | `dc-motion-studio` | Anuncios de productos y apps con motion design |
| 9 | `dc-remotion` | Composiciones de video programáticas |
| 10 | `dc-split-card` | Tutoriales UGC en pantalla dividida |
| 11 | `dc-split-journal` | Reels con estética de diario visual y collage |
| 12 | `dc-theme-factory` | Sistemas de color y tipografía para campañas |
| 13 | `video-editing` | Edición asistida por IA: FFmpeg, Remotion, ElevenLabs, fal.ai |

## Skills propios
`dc-demo-pantalla`: demostraciones en pantalla, con un iPhone que sube y un título por paso. Pedido de Dailin (2026-12-25). El Centro lo hace en Montaje (`apps/web/src/lib/demo.ts`).

`dc-plan-y-sonido`: plan antes de editar, zonas que tapa Instagram y un sonido distinto en cada cosa que se mueve. Sale de las reglas de Dailin (`shared/PLAN-Y-SONIDO.md`); si cambia una, cambiar la otra.

## Agentes UGC

Creados para este proyecto. Ver la sección 10 de `CLAUDE.md`.

| Comando | Agente |
|---|---|
| `/alma` | Creative Strategist |
| `/maya` | Scriptwriter |
| `/cleo` | Graphic Designer |
| `/nova` | Video Producer & Editor |
| `/vera` | Brand Partnerships |

Nueva plantilla en `_template/SKILL.md`.

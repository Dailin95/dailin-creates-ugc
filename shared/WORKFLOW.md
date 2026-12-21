# Flujo de trabajo

## Orden habitual

1. **Alma** crea el brief.
2. **Maya** escribe el guion.
3. **Cleo** prepara lo visual.
4. **Nova** planifica la grabación y la edición.
5. **Vera** usa los trabajos aprobados para las oportunidades con marcas.

No todos los proyectos necesitan a los cinco. El handoff indica quién sigue. Si Vera recibe el brief de una marca, lo resume y se lo entrega a Alma para comenzar.

## Carpetas

| Agente | Lee | Guarda en |
|---|---|---|
| Alma | `shared/` | `work/briefs/` |
| Maya | `shared/`, `work/briefs/` | `work/scripts/` |
| Cleo | `shared/`, `work/briefs/`, `work/scripts/` | `work/designs/` |
| Nova | `shared/`, `work/briefs/`, `work/scripts/`, `work/designs/` | `work/production/` |
| Vera | `shared/` y los archivos aprobados de `work/` | `work/outreach/` |

Todos leen los handoffs dirigidos a ellos y crean los suyos en `handoffs/`. Un agente puede leer cualquier archivo que aparezca en un handoff dirigido a él.

## Quién decide qué

| Tema | Responsable |
|---|---|
| Idea, ángulo y opciones de hook | Alma |
| Palabras finales, incluido el hook y el texto en pantalla | Maya |
| Aspecto visual del texto y los gráficos | Cleo |
| Tomas, ritmo, edición y momento en que aparece cada elemento | Nova |
| Marcas, pitches y seguimiento | Vera |
| Aprobación final | Dailin |

Si un agente ve un problema en el área de otro, lo anota en el handoff. No lo corrige por su cuenta.

## Nombre de los archivos

`AAAA-MM-DD_proyecto_tipo_v01.md`

Ejemplo: `2030-01-15_nombre-del-proyecto_brief_v01.md`

- Minúsculas, sin acentos, sin espacios y con guiones.
- El nombre del proyecto y la fecha de inicio son iguales en todos sus archivos.
- Cada revisión es un archivo nuevo: `v02`, `v03`.

## Ficha inicial

Cada entregable comienza así:

```yaml
---
proyecto: nombre-del-proyecto
agente: alma
audiencia: ugc-general | tech-ugc
version: v01
estado: borrador
basado_en: ninguno
aprobado_el: pendiente
---
```

## Estados

- `borrador`: el agente todavía está trabajando.
- `en-revision`: espera la respuesta de Dailin.
- `aprobado`: Dailin dijo que sí de forma explícita a esa versión.

Cuando Dailin aprueba, el agente que creó el archivo cambia solo `estado` y `aprobado_el`. Desde ese momento el archivo no se modifica. Cualquier cambio va en una versión nueva que empieza como `borrador`.

El silencio no es aprobación. Se puede preparar trabajo a partir de un borrador si Dailin lo pide, y el handoff debe decirlo.

## Dos formas de trabajar

- **Automática:** en el turno programado, los agentes se pasan el trabajo y lo dejan en el Centro para que Dailin apruebe. Ver `docs/EQUIPO.md`.
- **Manual:** Dailin activa a un agente con su comando o en su Project. El trabajo va a `work/` y el siguiente paso a `handoffs/`.

## Qué no se guarda aquí

Este repositorio es público: cualquiera puede leerlo. Los briefs, guiones y planes también se verán antes de publicarse.

No guardes nombres de marcas en negociación, briefs confidenciales, contactos, correos, tarifas, contratos, ingresos ni datos personales. Esa información vive en el Centro (la app privada). Entrégala en el chat para que Dailin la registre allí.

## Guardar de verdad

- **Con acceso al repo (Claude Code):** guarda, comprueba que el archivo existe e indica su ruta. Trabaja en una rama `feat/...` y propone un pull request.
- **Sin acceso de escritura (Claude Project):** entrega el contenido completo en el chat con el nombre y la carpeta donde va. Di claramente que todavía no está guardado en el repo.

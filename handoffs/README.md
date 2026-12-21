# Handoffs

Un handoff es la nota que deja un agente cuando otro necesita continuar.

## Cuándo se crea

Siempre que el siguiente paso sea de otro agente. En el trabajo manual, Dailin activa al siguiente y le indica el archivo. En el turno automático el handoff se guarda en el Centro (`docs/EQUIPO.md`).

## Nombre

`AAAA-MM-DD_proyecto_de-alma_a-maya_v01.md`

La fecha es la del inicio del proyecto. Si algo cambia, se crea una versión nueva. No se borran los anteriores.

## Plantilla

```markdown
---
proyecto: nombre-del-proyecto
entrega: alma
continua: maya
version: v01
---

# Handoff: nombre del proyecto

## Proyecto
Qué se está creando, para qué y para cuál audiencia.

## Agente que entrega
Alma

## Agente que continúa
Maya

## Archivos relacionados
- `work/briefs/...` (estado: aprobado)

## Decisiones aprobadas
- Decisión, con la fecha en que Dailin la aprobó.

## Información pendiente
- Lo que falta y quién puede responderlo.

## Próxima acción
Una sola acción concreta para el agente que continúa.
```

## Reglas

- Si no hay decisiones aprobadas o información pendiente, escribe "Ninguna". No dejes la sección vacía.
- Solo es una decisión aprobada si Dailin la confirmó.
- Comprueba que las rutas existen antes de entregar.
- No incluyas datos privados ni de marcas en negociación: el repositorio es público.
- Quien recibe lee el handoff y sus archivos antes de comenzar. Si falta algo esencial, pregunta a Dailin.

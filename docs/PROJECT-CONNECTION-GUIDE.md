# Guía para conectar el repo a los Claude Projects

Repositorio: `Dailin95/dailin-creates-ugc`. Los cinco Projects ya existen. No hay que volver a crearlos.

## Antes de comenzar

Une el pull request inicial a la rama principal (`main`). Claude sincroniza los archivos de una rama específica.

## Conectar un Project

1. Abre el Project en claude.ai. Si no ves la opción de GitHub en la aplicación del teléfono, usa el navegador.
2. En la sección de conocimiento del Project, toca **+** y elige **GitHub**.
3. Busca este repositorio o pega su enlace.
4. Selecciona solo lo que indica la lista de ese agente.
5. Confirma y espera a que aparezcan los archivos.

Repite los pasos en cada Project.

## Alma

- [ ] `shared/` (carpeta completa)
- [ ] `.claude/skills/alma/SKILL.md`
- [ ] `work/briefs/` (carpeta completa)
- [ ] `handoffs/` (carpeta completa)

Incluye `work/briefs/` para que Alma pueda consultar sus versiones anteriores.

## Maya

- [ ] `shared/` (carpeta completa)
- [ ] `.claude/skills/maya/SKILL.md`
- [ ] `work/briefs/` (carpeta completa)
- [ ] `work/scripts/` (carpeta completa)
- [ ] `handoffs/` (carpeta completa)

## Cleo

- [ ] `shared/` (carpeta completa)
- [ ] `.claude/skills/cleo/SKILL.md`
- [ ] `work/briefs/` (carpeta completa)
- [ ] `work/scripts/` (carpeta completa)
- [ ] `work/designs/` (carpeta completa)
- [ ] `handoffs/` (carpeta completa)

## Nova

- [ ] `shared/` (carpeta completa)
- [ ] `.claude/skills/nova/SKILL.md`
- [ ] `work/briefs/` (carpeta completa)
- [ ] `work/scripts/` (carpeta completa)
- [ ] `work/designs/` (carpeta completa)
- [ ] `work/production/` (carpeta completa)
- [ ] `handoffs/` (carpeta completa)

## Vera

- [ ] `shared/` (carpeta completa)
- [ ] `.claude/skills/vera/SKILL.md`
- [ ] `work/briefs/` (carpeta completa)
- [ ] `work/scripts/` (carpeta completa)
- [ ] `work/designs/` (carpeta completa)
- [ ] `work/production/` (carpeta completa)
- [ ] `work/outreach/` (carpeta completa)
- [ ] `handoffs/` (carpeta completa)

Vera solo puede usar los archivos que digan `estado: aprobado`. Si prefieres mayor control, selecciona uno por uno los aprobados y la carpeta `work/outreach/` completa.

## No selecciones

- El `SKILL.md` de los otros agentes.
- `CLAUDE.md`: habla sobre todo de la app. Lo que el agente necesita ya está en su `SKILL.md` y en `shared/`.
- `apps/`, `packages/`, `supabase/`, `drive/`, `.github/` y las demás carpetas de skills.
- El resto de `docs/`. Solo hacen falta `docs/EQUIPO.md` para pasar trabajo al Centro y, para Cleo, `docs/DESIGN-BRIEF.md`.

Si `.claude` no aparece en el selector, copia el contenido del `SKILL.md` del agente en las instrucciones de su Project.

## Texto para las instrucciones de cada Project

Agrega este texto y cambia el nombre en las dos partes marcadas:

> Eres [NOMBRE]. Sigue tu archivo SKILL.md y los documentos de shared del repositorio conectado. Antes de comenzar, revisa los handoffs dirigidos a [NOMBRE]. No puedes escribir en el repositorio desde aquí: entrega cada archivo completo con su nombre y carpeta, y di que todavía no está guardado.

Si las instrucciones anteriores del Project contradicen el `SKILL.md`, deja solo una versión.

## Sincronizar después de un cambio

La sincronización es manual y se hace en cada Project:

1. Comprueba que el cambio ya está en la rama principal de GitHub.
2. Abre el Project y busca el repositorio en su conocimiento.
3. Toca el icono de sincronizar o **Sync now**.
4. Pregunta al agente algo que solo esté en el archivo nuevo para confirmar que lo ve.

Sincroniza antes de comenzar un trabajo y después de cada handoff. Si un archivo nuevo no aparece, abre **Configure files** y selecciónalo.

## Lo que la conexión no hace

- Claude recibe los nombres y el contenido de los archivos, no el historial ni los pull requests.
- La conexión sirve para leer. No guarda en GitHub lo que el agente escribe en un Project.
- Un Project no avisa a otro. Para que trabajen solos existe el turno automático (`docs/EQUIPO.md`).

## Pasar al Centro lo que crea un Project

1. En el Project, activa el conector de **Supabase**.
2. Selecciona también `docs/EQUIPO.md` del repositorio.
3. Agrega esto a las instrucciones del Project:

> Cuando Dailin diga "pásalo al Centro", guarda el trabajo con Supabase como indica EQUIPO.md, en estado review, y comprueba que quedó guardado.

El trabajo aparece en **Tu equipo** para aprobarlo.

## Guardar en el repo lo que crea un Project

1. Abre Claude Code con este repositorio.
2. Activa el agente, por ejemplo `/maya`, y pega el entregable con el nombre y la carpeta.
3. Revisa y une el pull request.
4. Sincroniza el Project del siguiente agente.

También puedes trabajar directamente en Claude Code con los comandos. Así el agente guarda los archivos en el repo.

## Recuerda que el repo es público

No guardes en él datos de marcas en negociación, contactos, tarifas, contratos ni ideas que quieras mantener en secreto hasta publicarlas. Los datos de marcas van en el Centro.

## Si algo falla

| Problema | Qué hacer |
|---|---|
| No aparece el repo | Revisa el permiso de la aplicación de Claude en GitHub |
| El agente ve una versión antigua | Une el pull request y toca **Sync now** |
| Hay demasiado contenido | Quita proyectos viejos de la selección, sin borrarlos del repo |
| Un comando no aparece en Claude Code | Comprueba que abriste este repo y la rama principal |

Fuente: [Use the GitHub integration](https://support.claude.com/en/articles/10167454-use-the-github-integration), consultada el 21 de diciembre de 2026.

# Studio (series y piezas)

Pantalla `/centro/studio`. Reemplaza al estudio anterior y lo organiza por **serie** y **etapa**.

- Etapas: Idea → Guion → Grabación → Edición → Listo → Publicado.
- Series: Fragrance Diaries, Real Skin Diaries, Social Warm-up, Tech UGC Control Center 2027, The UGC Delusion (serie IA) y The UGC Diaries.
- Cada pieza guarda hook, guion, escenas/tomas, producto, formato, plataforma, duración y notas.
- "Pasar a Guiones" copia el guion a la tabla `scripts` para usarlo en el Teleprompter.
- Series IA: viven aparte, en `/centro/series-ia` (módulo «Series IA»); «Series y piezas» (`/centro/studio`) ya no las muestra. Cada episodio tiene escenas (`studio_scenes`) con imagen en el bucket privado `studio`. Se suben varias a la vez y se asignan por el nombre del archivo (`ep01-s03-…`).

Tablas: `studio_series`, `studio_pieces`, `studio_scenes` (RLS por `owner_id`). Migración `0003_studio.sql`.
Los datos reales (guiones, marcas, pitches) viven solo en Supabase, nunca en el repo.

## Flujo de grabación
- **Publicaciones → «Pasar a guion»**: crea el guion en `scripts` (cuerpo = `studio_pieces.script` si existe, si no la estructura de la historia), pasa la pieza a Grabación si el guion está completo y sin `[espacios]` (si no, a Guion) y la suma a la próxima grabación agendada en el calendario (o agenda una para mañana a las 6 p. m.). Si el guion ya existe, no lo duplica.
- **Grabar** (`/centro/grabar`): lista las piezas en Guion y Grabación; «Ya lo grabé» las pasa a Edición (se puede deshacer).
- **Bandeja** (`/centro/bandeja`): ideas creadas en los últimos 14 días (aceptar = lo mismo que «Pasar a guion»; descartar = borrar con confirmación) y ganchos alternativos para sustituir el gancho principal.
- **Teleprompter + cámara**: en `/centro/teleprompter`, «Grabar mientras leo» (o `?rec=1`) abre la grabadora (`RecordStudio`) con el guion elegido; el texto corre sobre la cámara mientras grabas y el clip se sube a Drive.
- **Clip ↔ pieza**: al guardar un video grabado con un guion elegido, `media_assets.notes` queda como `Guion: <título>`; Grabar usa ese texto para mostrar el enlace de Drive y la pieza (Guion/Grabación) pasa a Edición.
- **Publicación**: al pasar una pieza a Listo en `/centro/studio` se crea un evento `post` «Publicar: <título>» el día siguiente a la última publicación agendada, a las 12:00 (no duplica).
- La tarea semanal («Investigación semanal de ganchos») añade ganchos y hasta 3 ideas nuevas con guion a la Bandeja.
- Los guiones pueden llevar espacios `[ASÍ]`; el teleprompter, la grabación y Grabar avisan de los que faltan.

## Pendiente
- Subir las imágenes de las escenas (44 imágenes del respaldo) desde el iPad.
- Referencias visuales y fotos de portafolio recuperadas: llevarlas a Portafolio.

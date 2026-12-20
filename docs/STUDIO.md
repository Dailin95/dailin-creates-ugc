# Studio (series y piezas)

Pantalla `/centro/studio`. Reemplaza al estudio anterior y lo organiza por **serie** y **etapa**.

- Etapas: Idea → Guion → Grabación → Edición → Listo → Publicado.
- Series: Fragrance Diaries, Real Skin Diaries, Social Warm-up, Tech UGC Control Center 2027, The UGC Delusion (serie IA) y The UGC Diaries.
- Cada pieza guarda hook, guion, escenas/tomas, producto, formato, plataforma, duración y notas.
- "Pasar a Guiones" copia el guion a la tabla `scripts` para usarlo en el Teleprompter.
- Series IA: viven aparte, en `/centro/series-ia` (módulo «Series IA»); «Series y piezas» (`/centro/studio`) ya no las muestra. Cada episodio tiene escenas (`studio_scenes`) con imagen en el bucket privado `studio`. Se suben varias a la vez y se asignan por el nombre del archivo (`ep01-s03-…`).

Tablas: `studio_series`, `studio_pieces`, `studio_scenes` (RLS por `owner_id`). Migración `0003_studio.sql`.
Los datos reales (guiones, marcas, pitches) viven solo en Supabase, nunca en el repo.

## Pendiente
- Subir las imágenes de las escenas (44 imágenes del respaldo) desde el iPad.
- Referencias visuales y fotos de portafolio recuperadas: llevarlas a Portafolio.

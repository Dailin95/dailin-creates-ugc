# Drive permanente

El navegador pide a Google un permiso una sola vez (ventana de Google, scope `drive.file`).
La Edge Function `drive-auth` cambia el código por tokens con el secreto de Google
(`GOOGLE_CLIENT_SECRET`, solo en los Secrets de la función) y guarda el token de renovación en
`public.drive_tokens` (RLS activo y sin políticas: el navegador nunca lo ve).

Al abrir la app (`restoreDrive` en `App.tsx`) y antes de vencer cada hora, el navegador pide un
token nuevo a la función. `localStorage['dc-drive-linked']` solo recuerda que ya se enlazó.
Desconectar (Ajustes) revoca el token en Google y borra la fila.

Acciones de la función: `exchange` (código → tokens), `refresh`, `disconnect`.
Sin secreto responde `{error: 'missing_secret'}`. Los errores esperados se devuelven con HTTP 200 y `{error}` para que la app muestre el motivo. El secreto se lee de `GOOGLE_CLIENT_SECRET` o, como alterno, `DRIVE_SECRET_CLIENT_KEY`. Si Google responde que el secreto no corresponde al ID de cliente, hay que crear un secreto nuevo en ese mismo cliente OAuth y ponerlo en `GOOGLE_CLIENT_SECRET`.
Requisito en Google Cloud: el origen `https://creates.thelaunchera.com` autorizado en el cliente OAuth.
El código de la función está en `supabase/functions/drive-auth/index.ts`.

## Traer de Drive
Botón de la Biblioteca (`pickFromDrive` en `lib/drive.ts`). Usa el selector de Google por redirección (`trigger_onepick=true`): Google devuelve `picked_file_ids` y la app recibe permiso solo para esos archivos, con el mismo scope `drive.file`. La acción `pick` de `drive-auth` confirma el código y rechaza una cuenta distinta a la ya conectada. No copia ni mueve archivos; solo crea las filas en `media_assets`.
Requisitos en Google Cloud (mismo cliente OAuth): URI de redirección autorizado `https://creates.thelaunchera.com/centro/biblioteca` y Google Picker API habilitada.

## Revisión de Drive
Con `drive.file` el Centro solo ve lo que él mismo subió. «Activar la revisión de Drive» (Biblioteca, `widenDrive`) pide además `drive.readonly`: leer los archivos del Drive de UGC, sin cambiar ni borrar. Google puede mostrar «Google no ha verificado esta app» porque es una app privada. `drive-auth` devuelve `scope` para saber si el permiso está, rechaza otra cuenta y ya no cambia el permiso guardado al usar «Traer de Drive». Se quita con «Desconectar» en Ajustes. La función va antes que la app; es compatible con la versión anterior.
`scanDrive` ignora: 04 Videos listos, 05 Posts terminados, 02 Series IA, 03 Portafolio, referencias, respaldos, «guía completa», y lo que ya está (por id, o por nombre y tamaño, también archivado).

## Galería por temas
`01 Material › Galería › Tema › Viaje o lugar` (`ensureThemeFolder`). «Crear mis carpetas en Drive» las hace la app, para que con `drive.file` también pueda subir ahí. En la revisión, lo que está dentro de Galería entra con su tema y su lugar aunque tenga años, y nunca se toma como la grabación de un guion. Los videos de otras cuentas de Google no se ven: hay que subirlos a la cuenta de UGC.

## Estado (2026-12-20)
- Probado: `GOOGLE_CLIENT_SECRET` corregido por Dailin; conectar Drive guardó 1 fila en `drive_tokens` (verificado en Supabase).
- Sin comprobar: subir un archivo, refrescar sesión tras 1 hora y desconectar.
- La función desplegada es `drive-auth` v5, con CORS limitado a `creates.thelaunchera.com`, `dailin95.github.io` y `localhost:5173`.

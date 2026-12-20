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

## Estado (2026-12-20)
- Probado: `GOOGLE_CLIENT_SECRET` corregido por Dailin; conectar Drive guardó 1 fila en `drive_tokens` (verificado en Supabase).
- Sin comprobar: subir un archivo, refrescar sesión tras 1 hora y desconectar.
- La función desplegada es `drive-auth` v5, con CORS limitado a `creates.thelaunchera.com`, `dailin95.github.io` y `localhost:5173`.

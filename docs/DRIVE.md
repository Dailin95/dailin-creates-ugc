# Drive permanente

El navegador pide a Google un permiso una sola vez (ventana de Google, scope `drive.file`).
La Edge Function `drive-auth` cambia el código por tokens con el secreto de Google
(`GOOGLE_CLIENT_SECRET`, solo en los Secrets de la función) y guarda el token de renovación en
`public.drive_tokens` (RLS activo y sin políticas: el navegador nunca lo ve).

Al abrir la app (`restoreDrive` en `App.tsx`) y antes de vencer cada hora, el navegador pide un
token nuevo a la función. `localStorage['dc-drive-linked']` solo recuerda que ya se enlazó.
Desconectar (Ajustes) revoca el token en Google y borra la fila.

Acciones de la función: `exchange` (código → tokens), `refresh`, `disconnect`.
Sin `GOOGLE_CLIENT_SECRET` responde `missing_secret` (503).
Requisito en Google Cloud: el origen `https://creates.thelaunchera.com` autorizado en el cliente OAuth.
El código de la función está en `supabase/functions/drive-auth/index.ts`.

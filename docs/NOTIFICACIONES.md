# Solicitudes y notificaciones push

## Flujo
1. Una marca llena el formulario de `#contacto` en el portafolio público.
2. El formulario llama a la Edge Function `inquiry` (`action: submit`, `verify_jwt=false`).
   - Valida nombre, correo y mensaje; descarta en silencio a bots (campo oculto `website2` o envío en menos de 3 s).
   - Límite: 3 por correo por hora y 30 en total por hora.
   - Guarda con service role en `public.inquiries` (el público no puede leer ni insertar directo).
3. La misma función manda Web Push a todos los dispositivos de `push_subscriptions` de la dueña. Las suscripciones muertas (404/410) se borran solas.
4. Tocar la notificación abre `/centro/solicitudes`. La lista se actualiza en vivo (Realtime).

## Web Push
- Implementado con WebCrypto (`supabase/functions/inquiry/webpush.ts`, RFC 8291 aes128gcm + VAPID). Sin servicios de terceros ni costo.
- Las llaves VAPID se crean solas la primera vez y viven en `public.push_keys` (RLS sin políticas: solo service role).
- El service worker de Workbox importa `public/push-sw.js` (`vite.config.ts → workbox.importScripts`).
- iPhone/iPad: requiere iOS 16.4+ y la app instalada en la pantalla de inicio. Se activa en Ajustes o en Solicitudes → "Activar en este dispositivo", y se prueba con "Enviar prueba".

# Solicitudes y notificaciones push

## Flujo
1. Una marca llena el formulario de `#contacto` en el portafolio público.
2. El formulario llama a la Edge Function `inquiry` (`action: submit`, `verify_jwt=false`).
   - Valida nombre, correo y mensaje; descarta en silencio a bots (campo oculto `website2` o envío en menos de 3 s).
   - Límite: 3 por correo por hora y 30 en total por hora.
   - Guarda con service role en `public.inquiries` (el público no puede leer ni insertar directo).
3. La misma función manda Web Push a todos los dispositivos de `push_subscriptions` de la dueña. Las suscripciones muertas (404/410) se borran solas.
4. Tocar la notificación abre `/centro/solicitudes`. La lista se actualiza en vivo (Realtime).

## Automatizaciones (al llegar una solicitud)
- **Pasa sola a Oportunidades:** busca la marca por nombre (o la crea como Prospecto) y crea la oportunidad con contacto, tipo, presupuesto, plazo y mensaje. La solicitud queda «En oportunidades».
- **Respuesta automática:** correo de agradecimiento desde `creates@thelaunchera.com` vía Resend (secreto `RESEND_API_KEY` ya existente), en inglés si el navegador de la marca está en inglés. `reply_to` = correo de contacto del portafolio. Se guarda `auto_reply_at`.
- Todo corre con `Promise.allSettled`: si algo falla, el formulario igual responde «Recibido».

## Resumen de la mañana (pg_cron)
- Job `daily-digest` a las 13:00 UTC (8:00 a. m. Nueva York en invierno, 9:00 en verano) → `inquiry` con `action: daily` y el token de `public.app_tokens` (solo service role).
- Aviso 1: ideas nuevas de las últimas 24 h (`studio_pieces` en Idea + `content_ideas`) → abre la Bandeja.
- Aviso 2: campañas y entregas que vencen en 3 días o ya vencidas, oportunidades que cierran pronto, seguimientos de correo y publicaciones de hoy → abre Inicio.
- Sin nada que avisar, no manda nada.

## Campanita y centro de notificaciones
- **Campanita** (`components/Bell.tsx`) arriba a la derecha en todo el Centro. Se mueve hasta que se abre `/centro/avisos`; muestra cuántos avisos nuevos hay y, 9 segundos, el más urgente (no al grabar ni editar).
- **Centro** (`pages/Avisos.tsx`): Ahora, Más tarde hoy, Se quedó pendiente (14 días), Novedades y Para mañana. Cada aviso dice qué pasa y qué hacer, abre la tarea y se marca ahí mismo, con «Deshacer».
- **Reglas** (`lib/notices.ts`): calendario sin marcar + solicitudes, oportunidades, marcas, paquetes, equipo y facturas. Una tarea avisa dos veces: el día y al llegar su hora (10 minutos antes). Revisa la hora cada 30 segundos y los datos cada 5 minutos. Sin IA ni costo.
- **Vistos:** `localStorage` y `assets/<uid>/avisos/vistos.json`. En los otros dispositivos se leen al abrir la app.
- Con la app cerrada llegan el push de las 8 a. m. y el de la hora de cada tarea; los dos abren `/centro/avisos`.

## Aviso a la hora de cada tarea
- Job `aviso-a-la-hora` (pg_cron, cada 5 minutos, migración `0032`): mira dentro de la base si hay tareas sin marcar que ya empezaron y solo entonces llama a la Edge Function `remind` (`verify_jwt` apagado, token de `app_tokens`).
- `claim_reminders()` (solo service role) aparta cada tarea antes de enviar para no avisar dos veces. `calendar_items.reminded_for` guarda la hora avisada: mover la tarea vuelve a avisar. Si no llegó a ningún dispositivo, lo reintenta hasta 30 minutos después.
- Una tarea a una hora que no sea múltiplo de 5 puede avisar hasta 5 minutos tarde. Sin señal, el aviso se guarda 2 horas.
- Prueba: `action: test` con el mismo token.

## Persona nueva en el planner gratis
- La Edge Function `planner` manda un push la primera vez que alguien entra con su código (`aviso`): nombre, correo y si quiere correos. Abre `/centro/planner`. Volver a entrar no avisa otra vez, y nunca lleva lo que la persona escribe.
- Si el push falla, la persona entra igual; en los registros sale `planner aviso` con la respuesta de cada dispositivo.

## Web Push
- Implementado con WebCrypto (`supabase/functions/inquiry/webpush.ts`, RFC 8291 aes128gcm + VAPID). Sin servicios de terceros ni costo.
- Las llaves VAPID se crean solas la primera vez y viven en `public.push_keys` (RLS sin políticas: solo service role).
- El service worker de Workbox importa `public/push-sw.js` (`vite.config.ts → workbox.importScripts`).
- iPhone/iPad: requiere iOS 16.4+ y la app instalada en la pantalla de inicio. Se activa en Ajustes o en Solicitudes → "Activar en este dispositivo", y se prueba con "Enviar prueba".

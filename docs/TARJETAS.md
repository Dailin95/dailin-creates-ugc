# Card Studio

App de tarjetas e invitaciones de Pop & Peel. Vive aparte del Centro y se abre desde `/centro/tarjetas`.

## Dónde está cada cosa
| Qué | Dónde |
|---|---|
| La app | `apps/web/public/tarjetas/` (`index.html` el estudio, `card.js` y `card.css` la tarjeta, `texts.js` los textos de ejemplo) |
| La entrada en el Centro | `apps/web/src/pages/Tarjetas.tsx` |
| Los diseños | `assets/<uid>/tarjetas/` en Supabase, privado. **Nunca en el repo: es público.** |
| Copia en el dispositivo | Caché `tarjetas-arte`; la entrega `tarjetas/sw.js` en `/tarjetas/img/…` |
| Tarjetas a medio hacer | IndexedDB `pp-studio`, solo en ese dispositivo |

## Cómo funciona
1. La primera vez se sube `disenos-tarjetas.zip` (109 imágenes) en «Subir mis diseños».
2. «Abrir Card Studio» copia al dispositivo lo que falta o cambió y abre la app.
3. Si alguien entra directo a `/tarjetas/` sin los diseños, pasa al Centro, que pide iniciar sesión.

## Al cambiar algo
- Un diseño nuevo: agregarlo a `ART` (`src/lib/cardlist.ts`), al `.zip` (`p__`, `s__`, `o__` o `t__` + nombre) y a la cantidad en `tarjetas/index.html`. Una prueba revisa que coincidan.
- La lista y la versión del service worker se escriben solas en cada build. Con `vite dev` la app no abre: usar `npm run build` y `npm run preview`.
- Una tarjeta enviada es un solo archivo HTML y lleva dentro los diseños que usa.

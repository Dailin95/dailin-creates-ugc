# Card Studio, tienda de tarjetas

Tarjetas e invitaciones digitales personalizadas de Pop & Peel. La clienta entra a `/tarjetas/`, la hace gratis con marca de agua, paga y recibe un enlace privado.

## Dónde está cada cosa
| Qué | Dónde |
|---|---|
| Estudio público | `apps/web/public/tarjetas/` (`index.html`, `card.js`, `card.css`, `texts.js`) |
| Página de la tarjeta pagada | `tarjetas/ver/` |
| Condiciones, reembolsos y privacidad (ES/EN) | `tarjetas/condiciones/` (sin revisar por un abogado) |
| Copias con marca de agua | `tarjetas/img/` |
| Diseños originales | `assets/<uid>/tarjetas/`, privado. **Nunca en el repo.** |
| Tarjetas compradas | `assets/<uid>/pedidos/<id>.json`, privado |
| Pago, entrega y correo | `supabase/functions/tarjetas/` |
| Precio, venta y pedidos | `/centro/tarjetas`; tablas `card_shop` y `card_orders` (migración `0038`) |

## La compra
1. `checkout`: revisa la tarjeta (`cleanCard`), la guarda como pendiente y crea el pago en Stripe. Solo tarjeta de banco y billeteras; vence en una hora.
2. Stripe avisa (`webhook`) o la clienta vuelve (`view`): el pedido se marca pagado una sola vez y sale el correo.
3. `view`: entrega la tarjeta y enlaces de una hora a los diseños que usa, no a los demás.
4. Lo que nadie pagó se borra cada día, pasadas 48 horas.

## Seguridad
- La tarjeta la escribe una desconocida y se abre en el mismo dominio que el Centro. Por eso `cleanCard` solo deja pasar campos conocidos y `ver/index.html` tiene una política que impide scripts en línea. No quitar ninguna de las dos.
- Tope: 8 intentos de pago por hora desde la misma conexión y 80 pendientes en total.
- Apagar un enlace o borrar una tarjeta no devuelve dinero: los reembolsos se hacen en Stripe.

## Al cambiar algo
- Diseño nuevo: original al `.zip` (`p__`, `s__`, `o__` o `t__` + nombre), copia pequeña con marca de agua en `img/`, `ART` en `src/lib/cardlist.ts`, y tablas de `card.js` y `core.ts`. Las pruebas comparan las cuatro cosas.
- Para publicar: primero la migración, después la función (sin verificar JWT) y al final la app.
- Con `vite dev` no se puede comprar: la dirección de la función se escribe en el build.

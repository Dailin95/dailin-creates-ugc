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

## Movimiento e interacción (`card.js`)
- **Portada**: telón a pantalla completa (`c/`, siete colores según el papel) y placa dorada con los nombres (`o/marco`), que se jala o se toca. El telón es un video corto; si el teléfono no lo deja correr, la imagen se parte en dos y abre igual. En Gender reveal primero se vota.
- **Tarjeta**: profundidad y brillo que siguen el dedo, foto que gira, letras que saltan, velas que parpadean y 6 stickers que flotan para atraparlos.
- **Stickers**: entran uno por uno; las notas rebotan al tocarlas.
- **Sobre** (`e/`, 11 modelos): lo escoge la clienta en Diseño (`env`) o va con el color del papel. Los de perla o broche propio están en `SOB`; los demás llevan lacre.
- **Stickers por tema**: cada ocasión tiene seis puestos (`st`), cada uno a juego con su nota, y más para escoger (`lib`). No meter en una ocasión algo que no va con ella (pedido de Dailin).
- **Marco de la foto** (`o/cuadro`): dorado con perlas, en 3D, en la tarjeta y en la carta.
- **Carta**: los stickers caen, se lanzan y rebotan; con dos toques cambian de tamaño. La foto se voltea y el corazón lanza corazones mientras se mantiene presionado.
- **Efecto en el aire** (`fx`, en Diseño): lo escoge la clienta. Uno nuevo va en `FX` de `card.js`, en `FX` de `core.ts` y en los textos de `index.html`.
- Todo lo que se mueve solo depende de `live`: no corre en el editor ni con «Reducir movimiento».

## De dónde sale el arte nuevo (2026-12-25)
Telones: videos «Birds opening curtains» y «Curtains opening» del Drive de Pop & Peel, mejorados y pintados en siete colores. Sobres: carpeta `envelopes`. Placa, anillos, globos y corona: hechos en 3D con Blender (gratis). Lacre: sello lila de Dailin en dorado. Los originales están en el `.zip`, nunca en el repo.

## La compra
1. `checkout`: revisa la tarjeta (`cleanCard`), la guarda como pendiente y crea el pago en Stripe. Solo tarjeta de banco y billeteras; vence en una hora.
2. Stripe avisa (`webhook`) o la clienta vuelve (`view`): el pedido se marca pagado una sola vez y sale el correo.
3. Antes de cobrar o regalar, la función revisa que estén subidos todos los diseños de esa tarjeta (`hasArt`).
4. `view`: entrega la tarjeta y enlaces de una hora a los diseños que usa, no a los demás.
5. Lo que nadie pagó se borra cada día, pasadas 48 horas.

## Seguridad
- La tarjeta la escribe una desconocida y se abre en el mismo dominio que el Centro. Por eso `cleanCard` solo deja pasar campos conocidos y `ver/index.html` tiene una política que impide scripts en línea. No quitar ninguna de las dos.
- Tope: 8 intentos de pago por hora desde la misma conexión y 80 pendientes en total.
- Apagar un enlace o borrar una tarjeta no devuelve dinero: los reembolsos se hacen en Stripe.

## Al cambiar algo
- «Subir mis diseños» acepta `disenos-tarjetas.zip` y el zip de la primera versión de la app (mismos originales en `img/p/…`); si el archivo no sirve, el aviso dice cuál se escogió.
- Sonido en iPhone: `loud()` en `card.js` declara la página como reproductor (`audioSession` «playback») para que suene con el teléfono en silencio; el botón de la bocina abre el volumen (0 a 100 y silenciar), que se recuerda en el teléfono; una canción propia pasa por la misma salida porque en iPhone `audio.volume` no se puede cambiar. `--full` corrige la franja vacía de abajo cuando corre como app. Dailin oyó la música en su iPhone 15 Pro (2026-12-25); el control de volumen, sin probar en iPhone.
- Diseño nuevo: original al `.zip` (`p__`, `s__`, `o__`, `t__`, `c__` o `e__` + nombre), copia pequeña con marca de agua en `img/`, `ART` en `src/lib/cardlist.ts`, y tablas de `card.js` y `core.ts`. Las pruebas comparan las cuatro cosas.
- Para publicar: primero la migración, después la función (sin verificar JWT) y al final la app.
- Con `vite dev` no se puede comprar: la dirección de la función se escribe en el build.

## Letras y efectos (2026-12-26)
- **Letras**: 18 para el título (`FONTS` en `card.js`) y 4 para la carta y las notas (`LETS`, campo `let`). Se ven con el nombre de la clienta. Para sumar una: archivo en `fonts/`, línea en `fonts.css`, tabla en `card.js`, `GR` en `index.html` y la lista en `core.ts`. Solo con licencia para uso comercial (`fonts/LICENCIAS.txt`).
- **Efectos** (`fx.js` + `fx.webp`): 10, dibujados con piezas en 3D hechas en Blender, a tres distancias (lejos, enfocado y cerca), con viento y respuesta al dedo. El mismo archivo dibuja la tarjeta, la vista previa y las muestras del editor. `moodOf` decide el de «Según el diseño».
- El editor y el inicio usan `--full`: sin eso, en el iPhone como app queda una franja vacía abajo.

## Correos
Ver `docs/PRODUCTOS.md`. La casilla de novedades sale antes de pagar y es opcional; la baja está en `/tarjetas/baja/`.

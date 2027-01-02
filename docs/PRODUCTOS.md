# Mis productos y sus correos

`/centro/productos`: lo que Dailin vende, lo que regala y todos sus links.

| Producto | Correos | Quién los recibe | Función y cron |
|---|---|---|---|
| Planner gratis | Bienvenida y 4 | Quien pidió novedades | `planner`, 15:20 UTC |
| Mi Centro | Bienvenida (su acceso) y 3: días 2, 5 y 10 | Seguimiento: quien marcó la casilla al comprar | `venta`, 15:10 UTC |
| Card Studio | Entrega y 2: días 3 y 21, en español o inglés | Seguimiento: quien marcó la casilla al comprar | `tarjetas` (`daily`), 15:30 UTC |
| Lo de otras tiendas (`products`) | Los manda cada tienda | — | — |

- **Un solo correo:** `supabase/functions/_shared/promail.ts`. Lo usan las tres funciones y la vista previa del Centro.
- **Los textos** están en `planner/marketing.ts`, `venta/correos.ts` y `tarjetas/correos.ts`. Lo que ella cambia se guarda en `mails` y lo demás sigue con el original. En las tarjetas, «1» es español y «1en» es inglés; el interruptor de apagar uno vale para los dos.
- **Logo y foto** (`look`): bucket `portfolio`, carpeta `<uid>/brand/`. Públicos, porque el correo los enseña.
- **Seguimiento:** necesita interruptor encendido y dirección postal. Cada correo lleva baja, botón de baja de Gmail y dirección. Tope de 40 al día por producto.
- **Card Studio:** quien compró varias tarjetas recibe un solo seguimiento, el de la más nueva, y una baja vale para todas. El último espera si la venta está cerrada.
- **La entrega de una compra** no se puede apagar. Con qué correo entra, o el enlace de la tarjeta, va siempre escrito al pie.
- Al cambiar algo de `_shared/`, volver a publicar las tres funciones con el commit nuevo.

# «Mi Centro», la versión que se vende

Pedido de Dailin (2026-12-28): vender su Centro a $27.99, pago único, sin sus datos y con su propia base.

## Las piezas
| Qué | Dónde |
|---|---|
| Página de venta | `apps/web/public/mi-centro/` → `/mi-centro/`. Compartir `/tarjetas/mi-centro/`: quien ya visitó el sitio puede tener guardada una versión que no conoce `/mi-centro/` |
| Demostración de esa página | `demo.js`: el teléfono que se toca, la hoja, las fotos y el equipo. Datos de ejemplo, sin red |
| La app que se vende | El mismo código de `apps/web`, construido con `vite.venta.config.ts` → `/mi-centro/app/` |
| Base de las compradoras | Proyecto de Supabase **mi-centro-creadoras** (`ctlplfezniqkjnveoigc`). `venta/base/esquema.sql`, armado con `node venta/base/armar.mjs` |
| Funciones de esa base | `venta/funciones/`: `cuentas`, `claude`, `avisos`, `inspo` (todas con `verify_jwt` apagado) |
| Venta y correos | Proyecto de Dailin: migración `0046`, función `venta`, pantalla `/centro/venta` |

## Cómo se separa todo
- Las compradoras no tienen cuenta en la base de Dailin. Su base no tiene nada de ella.
- Entre compradoras: RLS por `owner_id` en todas las tablas, más una regla que exige acceso activo (`is_member`). Solo se puede crear una cuenta si el correo está en `invites`, y ahí solo escribe la función `cuentas`.
- `cuentas` obedece a `venta` por firma ECDSA. La llave privada nace en `app_tokens` del proyecto de Dailin (`venta_privada`) y no sale de ahí; la pública está en la otra base (`venta_publica`). Si se borra la privada, hay que copiar otra vez la pública.
- Página pública de cada una: `/v/?<nombre>` → `/c/<nombre>/`. La app manda la cabecera `x-vitrina` y la base contesta solo lo publicado de esa persona.
- Al construir, `venta/textos.mjs` cambia las frases que son de Dailin. **Si queda algo de ella, la construcción falla.** Al escribir una frase nueva con su nombre o con «Drive», usar `me()` de `lib/yo.ts` o `SALE`.
- Lo que es solo de Dailin (`OWN` en `lib/modules.ts`): Card Studio, planner, series de IA, Skills, cobros con Stripe y firma de contratos.
- Los videos se guardan en el dispositivo (`lib/drive.local.ts` reemplaza a `lib/drive.ts`). No pasan de un dispositivo a otro.

## Claude y el equipo
`/centro/conectar`: enlace secreto (MCP) `…/functions/v1/claude/<secreto>`, instrucciones de las cinco (`src/venta/equipo.ts`) y «Pegar un trabajo» para cualquier otra IA. En la base solo queda la huella del secreto. Puede leer marca, calendario, guiones, pedidos y resultados, y guardar ideas y paquetes **por aprobar**. No puede aprobar, publicar, enviar ni borrar.

## Correos
Bienvenida: a todas, es la entrega. Seguimiento los días 2, 5 y 10: solo a quien marcó la casilla, con baja de un toque, y solo si hay dirección postal y Dailin lo encendió. Salen con la misma cuenta de Resend que los demás. Logo, foto, colores y textos se cambian en `/centro/venta?t=correos` (`docs/PRODUCTOS.md`).

## Cambios en la base de las compradoras
Las migraciones nuevas de `supabase/migrations/` no llegan solas. Si una pantalla que se vende las necesita, aplicarlas también allá (sin nada de Dailin) **antes** de publicar la app, y volver a armar `esquema.sql`.

## Límites del plan gratis de Supabase
500 MB de base, 1 GB de archivos y 5 GB de tráfico al mes, compartidos; un proyecto sin uso por una semana se pausa. Cada compradora tiene tope de 60 MB en archivos. Con ventas reales conviene el plan Pro (precio por confirmar con Dailin antes de activarlo).

## Pruebas
`venta/pruebas/base.mjs` (separación, en Postgres local), `venta/pruebas/venta.mts` (compra completa con servicios simulados) y `apps/web/tests/venta.spec.ts` (todas las pantallas).

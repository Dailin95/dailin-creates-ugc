# Correos del planner gratis

Para quienes entraron al planner y marcaron «Quiero recibir ideas y novedades». Se maneja en `/centro/planner?t=correos`.

| Correo | Cuándo | Para qué |
|---|---|---|
| 1 | Al día siguiente de pedir novedades | Que vuelva y llene su mes |
| 2 | 3 días después del 1 | Que escoja su día de grabar |
| 3 | 4 días después del 2 | Que conteste y la siga en Instagram |
| 4 | 7 días después del 3, con la venta abierta | Que conozca «Mi Centro» |

- Cron `planner-correos`, 15:20 UTC, llama a la función `planner` con `action: daily`. Tope de 40 al día: el mismo Resend manda los códigos para entrar.
- Uno por persona a la vez. `planner_people.mail_step` y `mail_at` dicen por dónde va; `sent`, cuáles recibió. Un correo apagado se salta.
- Se aparta antes de enviar; si el envío falla, queda para el día siguiente.
- Cada correo lleva el enlace de baja, el botón de baja de Gmail y la dirección postal. Nadie que no marcó la casilla recibe nada.
- Logo y foto: bucket `portfolio`, carpeta `<uid>/brand/`. Son públicos porque el correo los tiene que enseñar.
- Al cambiar `supabase/functions/planner/`, volver a publicar la función con el commit nuevo.

# Referencias de hooks y grabación

Videos que Dailin eligió el 2026-12-22 como referencia. Se toma la **estructura** (cómo abre, cómo se graba, cómo corta), nunca el texto, la música ni la marca del otro video. Todo se escribe con su voz y con lo que ella vive.

La app usa la misma lista: Banco de ganchos › «Fórmulas de tus referencias» (`apps/web/src/lib/formulas.ts`). Si cambias una, cambia la otra.

## Lo que tienen en común
1. **El primer cuadro ya es acción o resultado.** Nadie saluda ni se presenta.
2. **Una sola idea por video.** Se explica en menos de 8 palabras.
3. **El texto no se mueve.** En 3 de los 8 el gancho se queda fijo y pequeño arriba; lo que cambia es la imagen.
4. **Cámara quieta.** Trípode o teléfono apoyado. Se mueve la mano, el objeto o la persona.
5. **Espacio normal, luz de ventana.** Se ve el piso, la mesa y los cables. Encaja con la historia de Dailin.
6. **Se graba el proceso además del resultado.** Un segundo teléfono, o la misma escena repetida desde más lejos.
7. **Cortes con motivo.** Se corta cuando la mano tapa el objeto o cuando el objeto sale y vuelve a caer.

## Las fórmulas

| Fórmula | Cómo abre | Cómo se graba | Tipo de video | Skills |
|---|---|---|---|---|
| Lo que hago / lo que ves | Lanza el producto en un cuarto normal y corta al detalle bonito | Abierto de lado + detalle desde abajo | Detrás de cámaras | `dc-herk-edit-kit`, `dc-frontend-design` |
| Prueba de que no necesitas… | Extiende una tela en el piso con el gancho arriba | Proceso con trípode a la vista, después resultado cenital | Detrás de cámaras | `dc-herk-edit-kit`, `dc-theme-factory`, `dc-frontend-design` |
| El producto es una letra | Palabra fija y un objeto en el lugar de una letra | Cenital, cámara fija, sábana blanca | Producto | `dc-frontend-design`, `dc-motion-studio`, `dc-remotion` |
| «¿Qué quieres?» Yo | Pregunta conocida y un producto en la mano | Mano a la misma altura, un corte por producto | Producto | `dc-motion-studio`, `dc-theme-factory` |
| Montaje sencillo, paso a paso | Título literal y la mano colocando el producto | Trípode de lado, se ve todo el montaje | Detrás de cámaras | `dc-herk-edit-kit`, `dc-hyperframes`, `dc-frontend-design` |
| Resultado primero y pasos con nombre | El resultado en movimiento con «guarda esto» | Producto, uso, producto, uso | Producto | `dc-motion-studio`, `dc-theme-factory`, `dc-animate-edit` |
| Mira el efecto y cómo lo hice | El efecto terminado, sin explicar | Mano con pared lisa + pantalla del teléfono | Tutorial | `dc-split-card`, `dc-motion-studio`, `dc-hyperframes` |
| Lista útil mientras trabajas | El número se escribe solo mientras ella trabaja | Fija en la mesa, capturas en tarjeta encima | Lista | `dc-hyperframes`, `dc-herk-edit-kit`, `dc-glass-edit` |

## Fuentes (vistas el 2026-12-22)

| Cuenta | Enlace | Me gusta ese día |
|---|---|---|
| @winnypoohx | instagram.com/reel/DfXalDaM2YE | 25.853 (es un anuncio) |
| @laisstns | instagram.com/reel/DfFPqD2Rrdw | 16.792 |
| @meha.ugc | instagram.com/reel/DgS8Agqpk1c | 10.921 |
| @adelove.ugc | instagram.com/reel/DhMi2xFOuk0 | 7.102 (1 día publicado) |
| @krause.media | instagram.com/reel/DezbsBRyvlr | 6.152 |
| @adamska_ugc | instagram.com/reel/DgIvY3MINEv | 1.947 |
| @nayanicole0 | tiktok.com/t/ZPFHSgVRd | 1.325 y 1.066 guardados |
| @valerria.ugc | instagram.com/reel/DhG5NtaNneW | 335 (3 días publicado) |

No se ven las vistas ni el promedio de cada cuenta, así que esto no prueba qué fórmula funciona mejor. Se vieron sin sonido y solo una parte de algunos; del TikTok, solo el inicio.

## Cómo adaptarlo a Dailin
- **Sin mostrar la cara:** Lo que hago / lo que ves, El producto es una letra, «¿Qué quieres?» Yo y Mira el efecto. Alternar con las que sí la muestran.
- **Piel real.** Nada de filtros que borren textura ni de esconder el acné.
- **Sin promesas.** No «pelo de salón», «efecto increíble» ni «marcas que pagan». Decir lo que se ve o lo que ella está probando.
- **No repetir la misma apertura** en dos videos seguidos.
- **Solo productos y apps que ella tiene.** Si falta el dato, `[POR CONFIRMAR]`.
- **Por escenas y segundos.** Cada guion dice ángulo, acción, texto, corte y sonido, como pide en «Mi cerebro».

## Qué hace cada agente
- **Alma:** escribe en el brief `Fórmula: …` y dice por qué le va al tema. Rota: ninguna fórmula dos veces seguidas.
- **Maya:** escribe tres ganchos de esa fórmula con frases de Dailin y el texto que va en cada toma.
- **Cleo:** en las de texto fijo, título pequeño en el tercio de arriba, fuera del producto.
- **Nova:** pide también la toma del proceso (abierta, de lado) y marca en qué movimiento va el corte.
- **Vera:** para un pitch, propone la fórmula que mejor enseña el producto de esa marca.

## Ajustes a las Skills
Los `SKILL.md` de `dc-*` no se modifican. Con estas referencias se usan así:
- `dc-motion-studio` y `dc-remotion`: primero el producto real a pantalla completa; el fondo animado es opcional.
- `dc-split-card`: la pantalla va dentro de un teléfono o tarjeta, y el resultado sale antes que los pasos.
- `dc-hyperframes`: tarjetas con la captura real de la app o página encima de Dailin.
- `dc-frontend-design`: una palabra o frase fija que convive con el objeto, no subtítulos gigantes.
- `dc-herk-edit-kit`: también en videos sin voz; el corte lo decide el movimiento de la mano.
- `dc-theme-factory`: un color sacado del producto para el texto, y nada más.

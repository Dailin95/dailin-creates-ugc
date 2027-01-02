# Skills por tipo de video

Qué Skills de edición (`.claude/skills/dc-*`) usa cada tipo de video. El Centro usa la misma lista: en Montaje, «Tipo de video» elige la receta y «Editar por mí» la aplica (`apps/web/src/lib/recipes.ts`). Si cambias una, cambia la otra.

## Cómo usarla
1. Decide el tipo de video antes de escribir (Alma lo pone en el brief).
2. Lee los `SKILL.md` de sus Skills y sigue su «Workflow» y «Dirección de edición».
3. Escribe en el guion o shot list: `Tipo de video: …` y `Skills: …`.
4. Indica el «Diseño del cuadro» que va: Montaje lo tiene (Pantalla completa, Paneles de cristal, Pantalla dividida, Diario con fotos y papel, Producto en tarjeta animada, Tarjetas de datos).

## Los siete tipos

### Hablando a cámara
Dailin cuenta algo mirando a la cámara.
- Skills: `dc-facecammaxxing` (texto detrás de ella), `dc-herk-edit-kit` (cortes desde la transcripción), `dc-glass-edit`.
- Centro: corta muletillas y repeticiones, alterna plano abierto y cerca, palabra clave grande, texto detrás opcional.
- Diseño: Paneles de cristal (subtítulos en un panel translúcido y el usuario arriba).
- Para las agentes: gancho dicho en la primera frase; una palabra clave por frase; marcar dónde va el texto detrás.

### Tutorial de app o pantalla
Enseña una app, herramienta o algo en pantalla (Tech UGC).
- Skills: `dc-demo-pantalla`, `dc-plan-y-sonido`, `dc-herk-edit-kit`.
- Diseño: iPhone con tu grabación (demo). Ella en cámara para el gancho; su toma se desenfoca y el iPhone sube con la grabación. La pantalla dividida (`dc-split-card`) solo si ella la pide: sigue en «Diseño del cuadro».
- Centro: un título por paso en vez de subtítulos, la grabación en su orden y sin esperas largas, y zoom al botón que ella marca («Acercar a un botón»).
- Para las agentes: gancho y cierre en cámara, grabación de pantalla aparte y despacio; escribir en EDICIÓN la línea `Títulos: edita POR MÍ · solo PÍDELO · …` (en mayúsculas lo grande): el Centro los pone solo, en orden.

### Lugar o paseo
Tomas sin voz de un sitio: calles, murales, viajes.
- Skills: `dc-frontend-design`, `dc-theme-factory`, `dc-animate-edit`.
- Diseño: Pantalla completa.
- Centro: cada toma en su mejor parte (unos 3 s), zoom lento y destello al cambiar, el guion como texto en pantalla, titular editorial.
- Para las agentes: guion corto, una frase por toma; pedir tomas de detalle, de lejos y con movimiento; sugerir música o voz encima.

### Diario o vlog
Su día, su proceso, algo cercano.
- Skills: `dc-split-journal`, `dc-animation-styles`, `dc-herk-edit-kit`.
- Centro: movimiento suave, texto palabra a palabra, estilo Libreta.
- Diseño: Diario con fotos y papel. Cada toma en una polaroid con cinta sobre hoja de libreta y la toma anterior detrás.
- Para las agentes: contar en orden del día; frases honestas, sin promesas.

### Producto o anuncio
Producto o app para una marca.
- Skills: `dc-motion-studio`, `dc-theme-factory`, `dc-remotion`.
- Centro: tomas cortas con acercamiento al producto, subtítulos con rebote, título en cursiva azul marino (`FIRMA.md`).
- Diseño: Producto en tarjeta animada sobre fondo en movimiento, con la palabra clave en etiqueta arriba.
- Para las agentes: respetar colores y características reales del producto; nada de resultados inventados.

### Lista o datos
«3 errores», «5 apps», pasos o números.
- Skills: `dc-hyperframes`, `dc-herk-edit-kit`, `dc-remotion`.
- Centro: un corte por punto, números grandes con marcador, plano abierto y cerca.
- Diseño: Tarjetas de datos. Cada frase que empieza con «primero», «número dos», «3.» o «por último» sube el número y la barra; «de 3» sale si el título o gancho dice «3 errores».
- Para las agentes: decir el número en el gancho («3 errores»); empezar cada punto con «primero», «segundo», «por último»; un punto por toma; cerrar con el más fuerte.

### Detrás de cámaras
Enseña cómo graba algo y después cómo quedó.
- Skills: `dc-herk-edit-kit`, `dc-frontend-design`, `dc-theme-factory`.
- Centro: titular pequeño y fijo arriba todo el video, corte directo del proceso al resultado, movimiento muy suave.
- Diseño: Pantalla completa.
- Para las agentes: elegir una fórmula de `shared/REFERENCIAS-HOOKS.md`; pedir la toma del proceso (abierta, de lado) además del resultado.

## Movimiento (Biblioteca de Motion)
Montaje también tiene transiciones entre tomas, texturas, cierre con tu usuario y efectos de texto. Cada tipo trae los suyos:
- Hablando a cámara: corte directo (los saltos de plano ya dan ritmo).
- Tutorial: deslizar. Lugar: corte limpio (solo el cierre entra con fundido), sin textura, frases completas en blanco con sombra suave y luz corregida. Producto: corte limpio y luces desenfocadas.
- Diario: cortina y grano de película. Producto: zoom hacia adentro, luces desenfocadas y texto que sube.
- Lista: persianas entre puntos. Los números del guion cuentan desde cero al aparecer: escríbelos en cifras («3 errores»).
Nova puede pedir otra transición o textura en el plan de edición con su nombre exacto.

## Siempre
- `video-editing` es el flujo general (de la grabación al final).
- Los ganchos y formas de grabar que le gustan a Dailin están en `shared/REFERENCIAS-HOOKS.md`.
- Junto con esta guía aplica `shared/EDICION-Y-RETENCION.md`.
- Plan, zonas que tapa Instagram y sonidos: `shared/PLAN-Y-SONIDO.md` (Skill `dc-plan-y-sonido`).

# The UGC Delusion: así se edita

Estilo que Dailin aprobó el 2026-12-25 con el capítulo 2 («Me encanta así»). Se usa en los próximos capítulos.

## Cómo se ve
- **Gancho:** desde el primer cuadro, su cara de susto cerca y el chiste ya escrito. En el 2, «MY BANK ACCOUNT $0.00» gigante; los montos y la lluvia de $ salen detrás de ella (recorte). Su voz empieza a los 0,5 s y el título de la serie va después.
- **Título:** solo letras, sin ella. Rayos azules que giran; U, G y C caen una por una; «Delusion» entra letra por letra con doble rosa y amarillo; sello «Episode N»; el nombre palabra por palabra y el remate en rosa, con el fondo que cambia a rosa. 2,25 s.
- **Dinero:** letras gigantes sueltas que cuentan, tiemblan o se caen. Nunca en cuadrados, tarjetas ni etiquetas.
- **Subtítulos «Cine»:** palabras chicas en mayúsculas (Barlow Condensed 900) y la importante gigante en cursiva (Instrument Serif), cada una cuando la dice. Amarillo o rosa; blanco en la parte emocional.
- **Un chiste visual por frase:** sello, visto azul, clic, golpe de zoom. Las pausas se recortan, menos la de antes del remate.
- **Final:** el mensaje se escribe letra por letra, «To be continued» y el nombre del próximo capítulo.
- No lleva la estrella ni la firma de Dailin.

## Cómo suena
- Nada de swipe. Cada cosa lo suyo: golpe, tecla, moneda, nota que baja, pop, clic, vibración.
- Parte emocional: solo música suave.
- La voz se entiende igual con sonidos y sin ellos (transcribir y comparar). Encima de sus palabras, los sonidos a 10 dB o más por debajo.
- Al final se sube el volumen de todo el video (cerca de -15 LUFS), sin comprimir la voz aparte.

## Lo que no le gusta
- Swipe en todo · dinero en cuadros · ella cortada o tapada en un recuadro · títulos quietos.

## Archivos
`sonidos.mjs` saca los sonidos de `apps/web/src/lib/sfx.ts`; `base.py` tiene subtítulos y ayudas; `episodio2.py` arma el video; `unir-tomas-4-5.py` une dos tomas y recorta a Dailin; `historia2.py` hace la historia. Las tomas limpias y su audio están en su Drive; las letras vienen de `@fontsource/barlow-condensed` y `@fontsource/instrument-serif`. Para otro capítulo se copian y se cambian tiempos y frases.

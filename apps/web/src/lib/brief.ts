/** El pedido de edición de Dailin, ya lleno con lo que Montaje sabe de su video. Se copia y se pega en Claude junto con el video. */
import { FONT_LABELS } from './substyle';
import type { Brand } from './design';

/** Lo que Instagram tapa en 1080 × 1920: arriba, los botones de la derecha y el caption. */
export const COVERED = [
  { id: 'arriba', x: 0, y: 0, w: 1080, h: 90 },
  { id: 'botones', x: 950, y: 960, w: 130, h: 576 },
  { id: 'caption', x: 0, y: 1536, w: 1080, h: 384 }
];
export type Moment = { at: number; text: string; does: string };
export function editBrief(o: { name: string; secs: number; w: number; h: number; brand: Brand; motion: string; moments: Moment[]; calm: { from: string; to: string } | null; rules: string[] }): string {
  const colors = [...new Set([o.brand.bg, o.brand.ink, o.brand.accent])].join(', ');
  const m = o.moments.filter((x) => x.does.trim());
  return `Eres mi editor de video. Te adjunto mi video «${o.name}»: reel de Instagram, vertical, ${o.w} x ${o.h}, de ${Math.round(o.secs)} segundos. No cortes mi toma ni toques mi voz.

ANTES DE EDITAR
1. Transcribe el video con el tiempo de cada palabra y enséñame la transcripción para corregirla.
2. Dame tres ideas para cada parte y espera a que escoja. No crees el video todavía.

LO QUE PASA EN CADA MOMENTO
${m.length ? m.map((x) => `- En «${x.text}»: ${x.does.trim()}`).join('\n') : '- Propónmelo tú con la transcripción.'}

MI ESTILO
Colores: ${colors}. Fuentes: ${FONT_LABELS[o.brand.titleFont as keyof typeof FONT_LABELS] ?? o.brand.titleFont} en títulos y ${FONT_LABELS[o.brand.bodyFont as keyof typeof FONT_LABELS] ?? o.brand.bodyFont} en el resto. Movimiento: ${o.motion}.

LO QUE NO SE TOCA
Nada encima de mi cara. Nada que se tenga que leer en los primeros 90 px, desde los 1536 px hacia abajo (ahí va el caption) ni, de la mitad para abajo, desde los 950 px a la derecha (ahí van los botones).

SONIDO
Uno distinto en cada cosa que se mueve. ${o.calm ? `Ninguno en la parte emocional, de «${o.calm.from}» a «${o.calm.to || o.calm.from}».` : 'Este video no tiene parte emocional.'} Que se oigan en el teléfono y nunca tapen mi voz.
${o.rules.length ? `\nMIS REGLAS DE SIEMPRE\n${o.rules.map((r) => `- ${r}`).join('\n')}\n` : ''}
CÓMO ME LO ENTREGAS
Primero una prueba de 10 segundos. Cuando te diga que sí, el video completo, la capa de sonidos aparte y la lista de cada sonido con su segundo. Antes de entregármelo, transcribe mi voz con los sonidos encima y comprueba que se entiende igual. Si te corrijo algo, guárdalo como regla para los próximos videos.`;
}

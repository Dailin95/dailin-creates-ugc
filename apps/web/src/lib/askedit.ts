/** Órdenes en palabras normales para el editor. Reglas fijas en el dispositivo: sin IA de pago y sin mandar nada fuera. */
export type Order =
  | { do: 'fx'; v: 'in' | 'out' | 'punch' | 'none' }
  | { do: 'speed'; k: number }
  | { do: 'split' | 'drop' | 'silence' | 'calm' | 'undo' | 'sharp' | 'mute' | 'nocaps' | 'caps' | 'play' | 'cover' | 'export' }
  | { do: 'vol'; k: number }
  | { do: 'music'; k: number }
  | { do: 'capsize'; k: number }
  | { do: 'capy'; k: number }
  | { do: 'trans'; v: 'none' | 'fade' | 'push' | 'zoom' | 'circle' | 'curtain' | 'blinds' };
export type Asked = { order: Order; all: boolean };

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const EXAMPLES = ['Acércate en esta toma', 'Todo más lento', 'Quita los silencios', 'Subtítulos más grandes', 'Baja la música', 'Divide aquí'];

export function parseOrder(raw: string): Asked | null {
  const t = plain(raw);
  const has = (r: RegExp) => r.test(t);
  const all = has(/\btod[oa]s?\b|\bel video\b|\bvideo entero\b|\ball\b/);
  const less = has(/\bbaja|menos|mas (bajo|baja|suave|pequen|chic)|\breduce|lower/);
  const of = (order: Order): Asked => ({ order, all });
  if (has(/deshac|regresa|undo/)) return of({ do: 'undo' });
  if (has(/silencio|pausas? muert|aire muerto/)) return of({ do: 'silence' });
  if (has(/portada|cover/)) return of({ do: 'cover' });
  if (has(/exporta|descarga/)) return of({ do: 'export' });
  if (has(/musica|cancion/)) return of({ do: 'music', k: has(/quita|sin |apaga/) ? 0 : less ? 0.6 : 1.5 });
  if (has(/transicion|entra con/)) return of({ do: 'trans', v: has(/fundid|suave/) ? 'fade' : has(/desliz/) ? 'push' : has(/zoom/) ? 'zoom' : has(/circul/) ? 'circle' : has(/cortina/) ? 'curtain' : has(/persiana/) ? 'blinds' : has(/quita|sin |directo/) ? 'none' : 'fade' });
  if (has(/subtitul|texto|letra|caption/)) {
    if (has(/quita|sin |esconde|oculta/)) return of({ do: 'nocaps' });
    if (has(/arriba|sube/)) return of({ do: 'capy', k: -10 });
    if (has(/abajo|baja/)) return of({ do: 'capy', k: 10 });
    if (has(/pequen|chic|menos|reduce/)) return of({ do: 'capsize', k: 0.85 });
    if (has(/grand|aumenta|mas/)) return of({ do: 'capsize', k: 1.18 });
    return of({ do: 'caps' });
  }
  if (has(/silenci|sin sonido|mute|calla/)) return of({ do: 'mute' });
  if (has(/volumen|sonido|voz|audio/)) return of({ do: 'vol', k: less ? 0.7 : 1.35 });
  if (has(/nitid|borros|definicion|sharp/)) return of({ do: 'sharp' });
  if (has(/divid|corta (aqui|ahi|esta)|parte (esta|en dos)|split/)) return of({ do: 'split' });
  if (has(/calma|tranquil|muy rapido|va rapido|esta rapido/)) return of(all ? { do: 'calm' } : { do: 'speed', k: 0.8 });
  if (has(/lent|despacio|slow/)) return of({ do: 'speed', k: 0.8 });
  if (has(/rapid|aceler|fast/)) return of({ do: 'speed', k: 1.25 });
  if (has(/golpe|punch/)) return of({ do: 'fx', v: 'punch' });
  if (has(/alej|zoom out/)) return of({ do: 'fx', v: 'out' });
  if (has(/quiet|sin movimiento|sin zoom/)) return of({ do: 'fx', v: 'none' });
  if (has(/acerc|zoom/)) return of({ do: 'fx', v: 'in' });
  if (has(/quita|borra|elimina|saca/)) return of({ do: 'drop' });
  if (has(/^(ver|play|reproduc)/)) return of({ do: 'play' });
  return null;
}

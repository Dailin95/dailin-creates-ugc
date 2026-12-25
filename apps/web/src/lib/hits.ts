/** El sonido de cada cosa que se mueve en una toma animada: uno distinto en cada golpe, nunca swipe.
 *  Va bajito porque encima va su voz. Los renglones chicos son subtítulos y no suenan. */
import type { Layer } from './design';
import { RATE, makeSound, type Sfx } from './sfx';

const VOL = 0.2;
const SOUND: Partial<Record<string, Sfx>> = { stamp: 'golpe', drop: 'golpe', pop: 'pop', spin: 'pop', flip: 'clic', stop: 'clic', zoom: 'logro', type: 'tecla' };
export type Hit = { at: number; kind: Sfx; rate: number };
export function hitList(layers: Layer[], dur: number): Hit[] {
  const out: Hit[] = [];
  const seen = new Map<Sfx, number>();
  for (const l of [...layers].sort((a, b) => (a.fx?.at ?? 0) - (b.fx?.at ?? 0))) {
    const fx = l.fx;
    const kind = fx ? SOUND[fx.in] : undefined;
    // El golpe suena cuando cae, no cuando empieza a bajar.
    const at = (fx?.at ?? 0) + (fx?.in === 'drop' ? 0.38 : fx?.in === 'stamp' ? 0.2 : 0.03);
    if (!kind || at >= dur - 0.1 || out.some((x) => Math.abs(x.at - at) < 0.06)) continue;
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    out.push({ at, kind, rate: [1, 1.19, 0.84, 1.33][n % 4] });
    if (kind === 'tecla' && l.type === 'text') for (let k = 1; k < Math.min(14, l.text.length); k++) out.push({ at: at + k * 0.05, kind, rate: 1 + k * 0.03 });
  }
  return out;
}
export function hitsOf(ctx: BaseAudioContext, layers: Layer[], dur: number, from = 0) {
  for (const h of hitList(layers, dur)) {
    const s = makeSound(h.kind, false, 0);
    const buf = ctx.createBuffer(1, s.data.length, RATE);
    buf.getChannelData(0).set(s.data);
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = VOL;
    src.buffer = buf;
    src.playbackRate.value = h.rate;
    src.connect(g).connect(ctx.destination);
    src.start(Math.max(0, from + h.at - s.lead / h.rate));
  }
}

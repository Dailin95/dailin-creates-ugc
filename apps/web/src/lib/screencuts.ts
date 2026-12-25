// Una grabación de pantalla entra completa y en su orden: se parte donde cambia la pantalla y se le quitan las esperas.
import type { RenderItem } from './render';
import type { Seg } from './segments';

const STEP = 0.2;
/** Lo que se deja ver quieto en cada espera: antes de tocar y después del cambio. */
const REST = 0.9;
const MIN = 1.4;

/** `diff[i]`: cuánto cambió la pantalla (0 a 1) entre el cuadro i y el siguiente, cada `step` segundos. */
export function planScreen(diff: number[], total: number, step = STEP): Seg[] {
  const still = diff.map((d) => d < 0.004);
  const parts: { start: number; end: number }[] = [];
  let from = 0;
  for (let i = 0; i < still.length; ) {
    if (!still[i]) { i++; continue; }
    let j = i;
    while (j < still.length && still[j]) j++;
    const a = i * step;
    const b = Math.min(total, j * step);
    if (b - a > REST * 2 + 0.3) {
      const head = a <= 0.001 ? 0 : a + REST;
      const tail = b >= total - step ? total : b - REST;
      if (a > 0.001) parts.push({ start: from, end: head });
      from = b >= total - step ? total : tail;
    }
    i = j;
  }
  if (total - from > 0.2) parts.push({ start: from, end: total });
  if (!parts.length) parts.push({ start: 0, end: total });
  // Dentro de cada parte, una toma nueva cuando la pantalla cambia casi entera.
  const segs: Seg[] = [];
  for (const p of parts) {
    let s = p.start;
    for (let i = Math.ceil(p.start / step); i * step < p.end; i++) {
      const t = i * step;
      if ((diff[i] ?? 0) < 0.13 || t - s < MIN || p.end - t < MIN) continue;
      segs.push({ start: s, end: t, text: '', keep: true });
      s = t;
    }
    segs.push({ start: s, end: p.end, text: '', keep: true });
  }
  return segs.map((s) => ({ ...s, start: Math.round(s.start * 100) / 100, end: Math.round(s.end * 100) / 100 }));
}

export async function screenCuts(it: Pick<RenderItem, 'blob' | 'url' | 'name'>, total: number): Promise<Seg[]> {
  const [w, h] = [36, 72];
  const { openClip } = await import('./render');
  const src = await openClip({ ...it, segs: [] }, 90, 180, 'cover');
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const diff: number[] = [];
  let prev: Uint8ClampedArray | null = null;
  try {
    for await (const f of src.at(Array.from({ length: Math.floor(total / STEP) }, (_, i) => i * STEP))) {
      if (!f) continue;
      g.drawImage(f, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data;
      if (prev) {
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += Math.abs(px[i] - prev[i]) + Math.abs(px[i + 1] - prev[i + 1]) + Math.abs(px[i + 2] - prev[i + 2]);
        diff.push(sum / (w * h * 765));
      }
      prev = px;
    }
  } finally {
    src.close();
  }
  return planScreen(diff, total);
}

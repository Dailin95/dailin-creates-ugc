/** Lee el ritmo de un video de inspiración: dónde corta y cuánto dura cada toma. Se mira en el dispositivo; el video no se guarda ni se copia. */
import { openClip } from './render';

const W = 32;
const H = 56;
export async function readPace(file: Blob, dur: number, onP: (p: number) => void): Promise<number[]> {
  const url = URL.createObjectURL(file);
  const src = await openClip({ blob: file, url, name: 'inspiración', segs: [] }, W * 4, H * 4, 'cover');
  const end = Math.min(dur, 90);
  const step = 1 / 8;
  const times: number[] = [];
  for (let t = 0.02; t < end - 0.03; t += step) times.push(+t.toFixed(3));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const diff: number[] = [];
  let prev: Uint8ClampedArray | null = null;
  try {
    let k = 0;
    for await (const f of src.at(times)) {
      if (f) {
        g.drawImage(f, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        let s = 0;
        if (prev) for (let i = 0; i < d.length; i += 4) s += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]);
        diff.push(prev ? s / (W * H * 765) : 0);
        prev = d;
      } else diff.push(0);
      if (++k % 8 === 0) {
        onP(k / times.length);
        await new Promise((r) => setTimeout(r));
      }
    }
  } finally {
    src.close();
    URL.revokeObjectURL(url);
  }
  // Un corte es un cambio mucho más grande que el movimiento de alrededor.
  const cuts: number[] = [0];
  for (let i = 1; i < diff.length; i++) {
    const near = [...diff.slice(Math.max(1, i - 5), i), ...diff.slice(i + 1, i + 6)].sort((a, b) => a - b);
    const mid = near[Math.floor(near.length / 2)] ?? 0;
    if (diff[i] > 0.09 && diff[i] > mid * 3 && times[i] - cuts[cuts.length - 1] > 0.4) cuts.push(times[i]);
  }
  return cuts.map((t, i) => Math.round(((cuts[i + 1] ?? end) - t) * 100) / 100).filter((x) => x > 0.2);
}

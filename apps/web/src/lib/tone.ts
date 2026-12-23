/**
 * Luz y color de cada toma: se mide el clip en cuadros pequeños (en el dispositivo) y se corrige lo justo para que
 * todas las tomas se vean del mismo video. No suaviza la piel ni cambia lo que se ve: solo luz, contraste y color.
 */
import { openClip } from './render';

/** [negro, blanco, gamma, color, rojo, azul] */
export type Tone = [number, number, number, number, number, number];

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Suma los cuadros de una toma para medirla entera y no por un solo instante. */
export class ToneMeter {
  private hist = new Float64Array(256);
  private n = 0;
  private sat = 0;
  private mid = [0, 0, 0, 0];
  add(d: Uint8ClampedArray) {
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      this.hist[Math.round(y)]++;
      this.n++;
      const mx = Math.max(r, g, b);
      const s = mx ? (mx - Math.min(r, g, b)) / mx : 0;
      this.sat += s;
      // Para el tono general solo cuentan los grises: un carrito rojo no debe volver verde el video.
      if (s < 0.22 && y > 50 && y < 225) {
        this.mid[0] += r;
        this.mid[1] += g;
        this.mid[2] += b;
        this.mid[3]++;
      }
    }
  }
  private at(p: number) {
    let a = 0;
    for (let i = 0; i < 256; i++) {
      a += this.hist[i];
      if (a >= this.n * p) return i / 255;
    }
    return 1;
  }
  tone(): Tone | undefined {
    if (!this.n) return undefined;
    const lo = clamp(this.at(0.01) * 0.7, 0, 0.07);
    const hi = clamp(this.at(0.99) * 1.01, 0.82, 1);
    const mid = clamp((this.at(0.5) - lo) / (hi - lo), 0.12, 0.88);
    // Se acerca a una luz media sin forzarla: una toma de noche sigue siendo de noche.
    const want = mid + (0.48 - mid) * 0.5;
    const gamma = clamp(Math.log(want) / Math.log(mid), 0.74, 1.06);
    const sat = clamp(1.14 + (0.34 - this.sat / this.n) * 0.4, 1.04, 1.26);
    let red = 1;
    let blue = 1;
    if (this.mid[3] > this.n * 0.08) {
      red = clamp(1 + (this.mid[1] / this.mid[0] - 1) * 0.55, 0.92, 1.09);
      blue = clamp(1 + (this.mid[1] / this.mid[2] - 1) * 0.4, 0.93, 1.08);
    }
    return [r3(lo), r3(hi), r3(gamma), r3(sat), r3(red), r3(blue)];
  }
}

/** Mide una toma que no se analizó antes (las que tienen voz, o un montaje hecho antes de esta mejora). */
export async function toneOf(it: { blob: Blob; url: string; name: string }, from: number, to: number): Promise<Tone | undefined> {
  const src = await openClip({ ...it, segs: [] }, 72, 128, 'cover');
  const c = document.createElement('canvas');
  c.width = 72;
  c.height = 128;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const m = new ToneMeter();
  try {
    for await (const f of src.at([0.15, 0.4, 0.65, 0.9].map((k) => from + (to - from) * k))) {
      if (!f) continue;
      g.drawImage(f, 0, 0, 72, 128);
      m.add(g.getImageData(0, 0, 72, 128).data);
    }
  } finally {
    src.close();
  }
  return m.tone();
}

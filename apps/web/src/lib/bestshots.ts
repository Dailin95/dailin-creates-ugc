// Mejores momentos de cada toma: se miran cuadros pequeños del clip (en el dispositivo, gratis) y se puntúa
// nitidez, luz, color y movimiento. Se queda el tramo con mejor puntaje y se descartan las tomas movidas u oscuras.
import { openClip } from './render';
import { ToneMeter, type Tone } from './tone';

/** Lo que se ve en vivo mientras se analiza un cuadro. */
export type Look = { t: number; sharp: number; light: number; steady: number; score: number };
export type Watch = (frame: CanvasImageSource, look: Look, all: Look[]) => void | Promise<void>;

export type Moment = { start: number; end: number; score: number; quality: number; why: string; /** Puntaje de cada instante. */ at: { t: number; score: number }[]; /** Colores por zonas, para comparar tomas. */ sig: number[]; color: number; shake: number; tone?: Tone };
const BLANK = { at: [], sig: [], color: 0.3, shake: 0.03 };

const SW = 72;
const SH = 128;

/** Tamaño al que se mide el enfoque: en miniatura una toma borrosa parece nítida. */
const FW = 270;
const FH = 480;
let big: HTMLCanvasElement | null = null;
/**
 * Enfoque real, de 0 (borrosa) a 1 (nítida). Se vuelve a desenfocar el cuadro: si casi no cambia, ya estaba borroso.
 */
function focusOf(c: CanvasImageSource): number {
  big ??= document.createElement('canvas');
  big.width = FW;
  big.height = FH;
  const g = big.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(c, 0, 0, FW, FH);
  const d = g.getImageData(0, 0, FW, FH).data;
  const y = new Float32Array(FW * FH);
  for (let i = 0, p = 0; p < y.length; i += 4, p++) y[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const R = 4;
  const along = (step: number, len: number, rows: number, jump: number) => {
    let all = 0;
    let lost = 0;
    for (let r = 0; r < rows; r++) {
      const o = r * jump;
      let sum = 0;
      for (let k = 0; k <= 2 * R; k++) sum += y[o + k * step];
      for (let k = R + 1; k < len - R; k++) {
        const next = sum + y[o + (k + R) * step] - y[o + (k - R - 1) * step];
        const e = Math.abs(y[o + k * step] - y[o + (k - 1) * step]);
        all += e;
        lost += Math.max(0, e - Math.abs(next - sum) / (2 * R + 1));
        sum = next;
      }
    }
    return all ? (all - lost) / all : 1;
  };
  const blur = Math.max(along(1, FW, FH, FW), along(FW, FH, FW, 1));
  return Math.min(1, Math.max(0, (0.44 - blur) / 0.14));
}

type Sample = { focus: number; t: number; sharp: number; expo: number; sat: number; motion: number; dark: boolean };

function measure(c: CanvasImageSource, prev: Float32Array | null): { s: Omit<Sample, 't'>; gray: Float32Array; d: Uint8ClampedArray } {
  const cv = document.createElement('canvas');
  cv.width = SW;
  cv.height = SH;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(c, 0, 0, SW, SH);
  const d = g.getImageData(0, 0, SW, SH).data;
  const gray = new Float32Array(SW * SH);
  let sum = 0;
  let clip = 0;
  let sat = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i] / 255;
    const gg = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const y = 0.299 * r + 0.587 * gg + 0.114 * b;
    gray[p] = y;
    sum += y;
    if (y < 0.05 || y > 0.96) clip++;
    const mx = Math.max(r, gg, b);
    sat += mx ? (mx - Math.min(r, gg, b)) / mx : 0;
  }
  const n = SW * SH;
  const mean = sum / n;
  // Nitidez: cuánto cambia cada punto respecto a sus vecinos (laplaciano).
  let lap = 0;
  for (let y = 1; y < SH - 1; y++)
    for (let x = 1; x < SW - 1; x++) {
      const i = y * SW + x;
      lap += Math.abs(4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - SW] - gray[i + SW]);
    }
  let motion = 0;
  if (prev) {
    for (let i = 0; i < n; i++) motion += Math.abs(gray[i] - prev[i]);
    motion /= n;
  }
  return {
    gray,
    d,
    s: {
      focus: focusOf(c),
      sharp: lap / ((SW - 2) * (SH - 2)),
      expo: Math.max(0, 1 - Math.abs(mean - 0.5) * 1.6 - (clip / n) * 2),
      sat: sat / n,
      motion,
      dark: mean < 0.08
    }
  };
}

/** Puntaje de cada cuadro, con la nitidez relativa a la toma. */
function scoreOf(s: Sample, maxSharp: number): number {
  if (s.dark) return 0;
  const sharp = maxSharp > 0 ? s.sharp / maxSharp : 0;
  // Movimiento: algo de movimiento da vida; mucho es temblor o paneo brusco.
  const mv = s.motion < 0.015 ? 0.7 : s.motion < 0.07 ? 1 : Math.max(0, 1 - (s.motion - 0.07) * 8);
  return 0.2 * sharp + 0.25 * s.focus + 0.3 * s.expo + 0.1 * Math.min(1, s.sat * 2) + 0.15 * mv;
}

/**
 * Busca el mejor tramo de `len` segundos del clip. `quality` sirve para comparar tomas entre sí
 * (nitidez absoluta, luz y estabilidad); `why` explica en palabras por qué se eligió.
 */
export async function bestMoment(it: { blob: Blob; url: string; name: string }, dur: number, len: number, watch?: Watch): Promise<Moment> {
  const edge = Math.min(0.35, dur * 0.08);
  // Una toma corta entra completa, pero también se mira: si está borrosa o movida, no debe colarse.
  const whole = dur <= len + edge * 2;
  if (dur < 0.6) return { ...BLANK, start: 0, end: Math.max(0.2, dur), score: 0.5, quality: 0.3, why: 'muy corta' };
  const step = Math.max(whole ? 0.12 : 0.2, (dur - edge * 2) / 50);
  const times: number[] = [];
  for (let t = edge; t <= dur - edge; t += step) times.push(+t.toFixed(3));
  const src = await openClip({ ...it, segs: [] }, FW, FH, 'cover');
  const samples: Sample[] = [];
  let prev: Float32Array | null = null;
  const meter = new ToneMeter();
  const zones = new Float64Array(4 * 6 * 3);
  try {
    let k = 0;
    for await (const c of src.at(times)) {
      const t = times[k++];
      if (!c) continue;
      const m = measure(c, prev);
      prev = m.gray;
      meter.add(m.d);
      for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
        const z = (Math.floor((y * 6) / SH) * 4 + Math.floor((x * 4) / SW)) * 3;
        const p = (y * SW + x) * 4;
        zones[z] += m.d[p];
        zones[z + 1] += m.d[p + 1];
        zones[z + 2] += m.d[p + 2];
      }
      samples.push({ t, ...m.s });
      if (watch) {
        const mx = Math.max(...samples.map((x) => x.sharp));
        const looks = samples.map((x) => ({ t: x.t, sharp: Math.min(1, x.sharp / 0.1) * x.focus, light: x.expo, steady: Math.max(0, 1 - Math.max(0, x.motion - 0.07) * 8), score: scoreOf(x, mx) }));
        await watch(c, looks[looks.length - 1], looks);
      }
    }
  } finally {
    src.close();
  }
  if (samples.length < 3) return { ...BLANK, start: edge, end: Math.min(dur, edge + len), score: 0.5, quality: 0.5, why: 'no pude analizarla, tomé el inicio' };
  const maxSharp = Math.max(...samples.map((s) => s.sharp));
  const sc = samples.map((s) => scoreOf(s, maxSharp));
  const win = whole ? samples.length : Math.max(1, Math.round(len / step));
  let best = 0;
  let bestAvg = -1;
  for (let i = 0; i + win <= sc.length; i++) {
    let a = 0;
    for (let j = i; j < i + win; j++) a += sc[j];
    a /= win;
    if (a > bestAvg) {
      bestAvg = a;
      best = i;
    }
  }
  const part = samples.slice(best, best + win);
  const avg = (f: (s: Sample) => number) => part.reduce((x, s) => x + f(s), 0) / part.length;
  const focus = avg((s) => s.focus);
  const sharpAbs = Math.min(1, avg((s) => s.sharp) / 0.06) * focus;
  const shake = avg((s) => s.motion);
  // Fuera de foco no se salva con buena luz: queda para descartar.
  const quality = part.some((s) => s.dark) ? 0.1 : focus < 0.25 ? 0.2 : 0.5 * sharpAbs + 0.3 * avg((s) => s.expo) + 0.2 * Math.max(0, 1 - Math.max(0, shake - 0.07) * 8);
  const why = [sharpAbs > 0.6 ? 'nítida' : sharpAbs < 0.3 ? 'borrosa' : '', avg((s) => s.expo) > 0.6 ? 'buena luz' : 'poca luz', shake > 0.1 ? 'se mueve mucho' : 'estable']
    .filter(Boolean)
    .join(', ');
  const start = whole ? 0 : part[0].t;
  const per = (samples.length * SW * SH * 255) / 24;
  return { start, end: whole ? dur : Math.min(dur, start + len), score: bestAvg, quality, why, at: samples.map((s, i) => ({ t: s.t, score: sc[i] })), sig: [...zones].map((v) => Math.round((v / per) * 1000) / 1000), color: avg((s) => s.sat), shake, tone: meter.tone() };
}

/** Segundos que toma decir un texto con calma (unas 2,6 palabras por segundo). */
export const speakSecs = (text: string) => Math.max(1.2, text.split(/\s+/).filter(Boolean).length / 2.6);

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

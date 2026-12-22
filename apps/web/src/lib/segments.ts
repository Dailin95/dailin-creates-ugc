import type { Transcript } from './transcribe';
import type { SubStyle } from './substyle';
import type { Transition } from './vmotion';

/** Movimiento de cámara elegido para una sola toma. */
export type ShotFx = 'none' | 'in' | 'out' | 'left' | 'right' | 'punch';
/** `start` y `end` son segundos del clip original. Lo demás es lo que ajustas en cada toma; vacío = lo del video. */
export type Seg = {
  start: number;
  end: number;
  text: string;
  keep: boolean;
  /** 1 = normal, 0.5 = mitad de rápido. */
  speed?: number;
  fx?: ShotFx;
  /** Transición con la que entra esta toma. */
  trans?: Transition;
  /** Nitidez, de 0 a 1. */
  sharp?: number;
  /** Efecto del subtítulo solo en esta toma. */
  capFx?: SubStyle['effect'];
  /** Segundos mínimos de cada grupo de palabras. */
  hold?: number;
  capOff?: boolean;
  /** Volumen de esta toma (1 = igual que el clip, 0 = sin sonido). */
  vol?: number;
};

export const speedOf = (s: Seg) => Math.min(2, Math.max(0.5, s.speed ?? 1));
/** Lo que dura la toma en el video final, ya con su velocidad. */
export const segLen = (s: Seg) => (s.end - s.start) / speedOf(s);
/** Segundos para leer un texto con calma (unas 2,6 palabras por segundo más un respiro). */
export const readSecs = (text: string) => {
  const n = text.split(/\s+/).filter(Boolean).length;
  return n ? Math.max(2.2, n / 2.6 + 0.5) : 0;
};

/** Alarga la toma (y si no alcanza, la pone más lenta, nunca menos de 0,7×) para que dure `want` segundos. */
export function giveTime(s: Seg, want: number, min: number, max: number): Seg {
  if (segLen(s) >= want - 0.05) return s;
  const sp = Math.min(1, speedOf(s));
  let { start, end } = s;
  const more = want * sp - (end - start);
  const after = Math.min(Math.max(0, more), Math.max(0, max - end));
  end += after;
  start = Math.max(min, start - Math.max(0, more - after));
  const speed = Math.max(0.7, Math.min(sp, (end - start) / want));
  return { ...s, start, end, speed: speed > 0.99 ? undefined : Math.round(speed * 100) / 100 };
}

/** Parte un texto donde quepan `n` palabras, de preferencia después de una coma o un punto. */
export function splitWords(text: string, n: number): [string, string] {
  const w = text.split(/\s+/).filter(Boolean);
  if (w.length <= n) return [text, ''];
  let cut = Math.max(1, n);
  for (let i = cut; i >= Math.max(2, Math.ceil(n / 2)); i--)
    if (/[.,;:!?…]$/.test(w[i - 1])) {
      cut = i;
      break;
    }
  // Que no quede una sola palabra suelta para la toma que sigue.
  if (w.length - cut === 1 && cut > 2) cut--;
  return [w.slice(0, cut).join(' '), w.slice(cut).join(' ')];
}

/** Cortes automáticos: solo se conservan las frases con voz; los silencios largos quedan fuera. */
export function autoSegments(t: Transcript, total: number | null): Seg[] {
  const raw = t.chunks.filter((c) => c.text.trim());
  return raw.map((c, i) => {
    const next = raw[i + 1];
    const start = Math.max(0, c.start - 0.12);
    let end = c.end + 0.2;
    if (next) end = Math.min(end, next.start - 0.02);
    if (total) end = Math.min(end, total);
    return { start, end: Math.max(end, start + 0.2), text: c.text.trim(), keep: true };
  });
}

/** Clip sin voz (b-roll): entra completo, sin texto. */
export const wholeClip = (total: number): Seg[] => [{ start: 0, end: Math.max(0.2, total), text: '', keep: true }];

const p2 = (n: number) => String(n).padStart(2, '0');
export const stamp = (t: number) =>
  `${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}:${p2(Math.floor(t % 60))},${String(Math.round((t % 1) * 1000)).padStart(3, '0')}`;

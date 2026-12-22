// Cortes limpios: ajusta cada frase al sonido real, quita tomas repetidas y acorta las tomas sin voz.
// Todo en el dispositivo, sin servicios externos.
import type { Seg } from './segments';
import { extractAdts } from './audiotrack';

const words = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean);

/** Volumen en ventanas de 10 ms del audio de un clip, o null si no tiene sonido legible. */
export async function loudness(blob: Blob): Promise<{ step: number; rms: Float32Array } | null> {
  const buf = await blob.arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    const adts = extractAdts(buf);
    let a: AudioBuffer | null = null;
    for (const b of adts ? [adts, buf] : [buf]) {
      try {
        a = await ctx.decodeAudioData(b.slice(0));
        break;
      } catch { /* sin sonido o formato raro */ }
    }
    if (!a) return null;
    const ch = a.getChannelData(0);
    const n = Math.max(1, Math.round(a.sampleRate * 0.01));
    const rms = new Float32Array(Math.ceil(ch.length / n));
    for (let w = 0; w < rms.length; w++) {
      let s = 0;
      const end = Math.min(ch.length, (w + 1) * n);
      for (let i = w * n; i < end; i += 4) s += ch[i] * ch[i];
      rms[w] = Math.sqrt(s / Math.max(1, (end - w * n) / 4));
    }
    return { step: 0.01, rms };
  } finally {
    void ctx.close();
  }
}

/** Mueve el inicio y el final de cada frase al primer y último sonido real: sin aire muerto ni palabras cortadas. */
export function snapToSound(segs: Seg[], l: { step: number; rms: Float32Array } | null): Seg[] {
  if (!l || !segs.some((s) => s.text.trim())) return segs;
  const sorted = Array.from(l.rms).sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)] ?? 0;
  const peak = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const thr = Math.max(0.01, floor + (peak - floor) * 0.12);
  const loud = (t: number) => (l.rms[Math.max(0, Math.min(l.rms.length - 1, Math.round(t / l.step)))] ?? 0) > thr;
  const out = segs.map((s) => {
    if (!s.text.trim()) return s;
    let a = s.start;
    const aMax = Math.min(s.end - 0.3, s.start + 0.6);
    while (a < aMax && !loud(a)) a += l.step;
    let b = s.end;
    const bMin = Math.max(a + 0.3, s.end - 0.8);
    while (b > bMin && !loud(b)) b -= l.step;
    return { ...s, start: Math.max(0, a - 0.06), end: Math.max(a + 0.3, b + 0.14) };
  });
  // Frases casi pegadas se unen en una sola toma: sin microcortes que se ven como saltos.
  for (let i = 1; i < out.length; i++) {
    const gap = out[i].start - out[i - 1].end;
    if (out[i].text && out[i - 1].text && gap > 0 && gap < 0.22) out[i - 1] = { ...out[i - 1], end: out[i].start };
    if (gap < 0) out[i] = { ...out[i], start: out[i - 1].end };
  }
  return out;
}

/** Si repetiste una frase (otra toma), se queda la última y la anterior se quita. Devuelve cuántas quitó. */
export function dropRetakes(lists: Seg[][]): number {
  const flat: { i: number; k: number; w: string[] }[] = [];
  lists.forEach((l, i) => l.forEach((s, k) => s.keep && s.text.trim() && flat.push({ i, k, w: words(s.text) })));
  let n = 0;
  for (let a = 0; a < flat.length - 1; a++) {
    const A = flat[a].w;
    for (const B of [flat[a + 1]?.w, flat[a + 2]?.w]) {
      if (!B || A.length < 3) continue;
      const same = A.filter((w) => B.includes(w)).length / Math.max(A.length, 1);
      const sameStart = A.slice(0, 3).join(' ') === B.slice(0, 3).join(' ');
      if (same >= 0.6 || sameStart) {
        const s = lists[flat[a].i][flat[a].k];
        lists[flat[a].i][flat[a].k] = { ...s, keep: false };
        n++;
        break;
      }
    }
  }
  return n;
}

/** Toma sin voz: se salta el movimiento del inicio y se deja la parte buena, de 1,5 a 3 segundos. */
export function trimBroll(total: number): Seg[] {
  if (total <= 3.2) return [{ start: 0, end: Math.max(0.2, total), text: '', keep: true }];
  const start = Math.min(0.5, total * 0.12);
  return [{ start, end: Math.min(total, start + 2.8), text: '', keep: true }];
}

/** Saca los silencios largos de una toma: queda partida en pedazos con sonido, sin cortar palabras. */
export function cutSilences(s: Seg, l: { step: number; rms: Float32Array }, gap = 0.45): Seg[] {
  const all = Array.from(l.rms).sort((a, b) => a - b);
  const floor = all[Math.floor(all.length * 0.15)] ?? 0;
  const peak = all[Math.floor(all.length * 0.95)] ?? 0;
  const thr = Math.max(0.008, floor + (peak - floor) * 0.1);
  const runs: { a: number; b: number }[] = [];
  for (let t = s.start; t < s.end; t += l.step) {
    if ((l.rms[Math.round(t / l.step)] ?? 0) <= thr) continue;
    const last = runs[runs.length - 1];
    if (last && t - last.b < gap) last.b = t;
    else runs.push({ a: t, b: t });
  }
  // Un ruidito suelto no es una frase.
  const good = runs.filter((r) => r.b - r.a > 0.12);
  if (!good.length) return [s];
  const cuts = good.map((r) => ({ a: Math.max(s.start, r.a - 0.08), b: Math.min(s.end, r.b + 0.16) }));
  const total = cuts.reduce((x, r) => x + r.b - r.a, 0);
  if (cuts.length === 1 && s.end - s.start - total < 0.2) return [s];
  const w = s.text.split(/\s+/).filter(Boolean);
  let used = 0;
  let done = 0;
  return cuts.map((r, i) => {
    done += r.b - r.a;
    const upTo = i === cuts.length - 1 ? w.length : Math.round((w.length * done) / total);
    const text = w.slice(used, upTo).join(' ');
    used = upTo;
    return { ...s, start: r.a, end: r.b, text, ...(i ? { trans: undefined } : {}) };
  });
}

/**
 * Comprueba que lo que dice Dailin se entienda igual con los sonidos encima. Transcribe cada pedazo dos veces,
 * su voz sola (el control) y con sonidos, y compara palabra por palabra. Si algo cambia, busca qué sonido la tapa y lo baja.
 */
import { RATE, buildLayer, silences, type Cue, type Ears } from './sfx';

type Range = { from: number; to: number };
export type VoiceReport = { pieces: number; /** Lo que se oía distinto y qué se hizo. */ fixed: { at: number; was: string; now: string; what: string; how: 'bajado' | 'apagado' }[]; trim: Record<string, number> };

/** Pedazos de 5 a 8 segundos cortados a la mitad de un silencio. */
export function pieces(e: Ears, total: number): Range[] {
  const mid = silences(e).map((g) => (g.from + g.to) / 2);
  const out: Range[] = [];
  let a = 0;
  while (total - a > 8) {
    const fit = mid.filter((m) => m >= a + 5 && m <= a + 8);
    // Sin silencio entre 5 y 8 segundos, se usa el que sigue: nunca se corta una palabra.
    const b = fit.length ? fit[fit.length - 1] : mid.find((m) => m > a + 5) ?? total;
    out.push({ from: a, to: b });
    a = b;
  }
  if (total - a > 0.3) out.push({ from: a, to: total });
  return out;
}
/** Palabras sin puntuación, acentos ni mayúsculas. */
export const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
/** Lo distinto entre dos frases, sin lo que tienen igual al inicio y al final. */
function apart(a: string[], b: string[]): [string, string] {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return [a.slice(i, a.length - j).join(' '), b.slice(i, b.length - j).join(' ')];
}
/** De 48 a 16 kHz, lo que pide Whisper: promedia de tres en tres. */
function to16(d: Float32Array, add: Float32Array | null, r: Range): Float32Array {
  const a = Math.round(r.from * RATE);
  const out = new Float32Array(Math.floor((Math.min(d.length, Math.round(r.to * RATE)) - a) / 3));
  for (let i = 0; i < out.length; i++) for (let k = 0; k < 3; k++) out[i] += (d[a + i * 3 + k] + (add?.[a + i * 3 + k] ?? 0)) / 3;
  return out;
}

export async function checkVoice(o: { make: Parameters<typeof buildLayer>[0]; listen: (d: Float32Array) => Promise<string>; onStep: (s: string) => void; stop: () => boolean }): Promise<VoiceReport | null> {
  const trim: Record<string, number> = { ...o.make.trim };
  const first = buildLayer({ ...o.make, trim });
  const list = pieces(first.ears, o.make.voice.length / RATE).filter((p) => first.ears.on.subarray(Math.round(p.from * 100), Math.round(p.to * 100)).some(Boolean) && inside(first.cues, p).length);
  const fixed: VoiceReport['fixed'] = [];
  for (const [i, p] of list.entries()) {
    if (o.stop()) return null;
    o.onStep(`Escuchando tu voz: pedazo ${i + 1} de ${list.length}…`);
    const want = plain(await o.listen(to16(o.make.voice, null, p)));
    /** Lo que se oye con estos sonidos, o null si es igual que tu voz sola. */
    const hears = async (t: Record<string, number>): Promise<string[] | null> => {
      const got = plain(await o.listen(to16(o.make.voice, buildLayer({ ...o.make, trim: t }).layer, p)));
      return got.join('') === want.join('') ? null : got;
    };
    let bad = await hears(trim);
    // Cada vuelta arregla un sonido; con tantas vueltas como sonidos siempre termina.
    for (const cues = inside(first.cues, p); bad && cues.length; ) {
      if (o.stop()) return null;
      o.onStep(`Algo tapa una palabra en ${p.from.toFixed(0)} s. Busco cuál sonido es…`);
      const over = cues.filter((c) => c.mode === 'short').concat(cues.filter((c) => c.mode !== 'short'));
      let who = over[0];
      for (const c of over) if (!(await hears({ ...trim, [c.id]: 99 }))) { who = c; break; }
      const [now, was] = apart(bad, want);
      trim[who.id] = (trim[who.id] ?? 0) + 6;
      bad = await hears(trim);
      let how: 'bajado' | 'apagado' = 'bajado';
      if (bad) {
        trim[who.id] = 99;
        bad = await hears(trim);
        how = 'apagado';
      }
      fixed.push({ at: who.at, was, now, what: who.what, how });
      cues.splice(cues.indexOf(who), 1);
    }
  }
  return { pieces: list.length, fixed, trim };
}
const inside = (cues: Cue[], p: Range) => cues.filter((c) => (c.mode === 'full' || c.mode === 'short') && c.to > p.from && c.from < p.to);

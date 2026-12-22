/** Tiempos del teleprompter para grabar tu voz sobre el video: cuándo empieza cada frase, cada palabra y cada pausa. */

/** `at` = segundo de su toma en el video; `pause` = silencio antes de la frase, si lo elegiste tú. */
export type ScriptLine = { text: string; at?: number; pause?: number };
export type TimedLine = { from: number; to: number; text: string; words: { t: string; from: number; to: number }[] };

/** Palabras por segundo al hablar con calma. */
export const TALK = 2.6;
export const TALKS: { v: number; label: string }[] = [
  { v: 2.1, label: 'Despacio' },
  { v: TALK, label: 'Normal' },
  { v: 3.2, label: 'Rápido' }
];

const BREATH = 0.35;
/** Las comas y los puntos piden un respiro chiquito dentro de la frase. */
const rest = (w: string) => (/[.!?…]$/.test(w) ? 0.3 : /[,;:]$/.test(w) ? 0.18 : 0);

export function timeline(lines: ScriptLine[], total: number, talk: number): TimedLine[] {
  const list = lines.filter((l) => l.text.trim()).map((l) => {
    const words = l.text.trim().split(/\s+/);
    const len = words.reduce((a, w) => a + w.length + 2, 0);
    const say = Math.max(0.6, words.length / talk);
    let at = 0;
    const ws = words.map((t, i) => {
      const from = at;
      const to = from + (say * (t.length + 2)) / len;
      at = to + (i < words.length - 1 ? rest(t) : 0);
      return { t, from, to };
    });
    return { ...l, ws, dur: at };
  });
  // Sin tomas que manden, las pausas se reparten para que la voz llene el video sin correr.
  const free = list.filter((l) => l.at == null && l.pause == null).length;
  const used = list.reduce((a, l) => a + l.dur + (l.pause ?? 0), 0);
  const gap = free ? Math.min(1.6, Math.max(BREATH, (total - used - 0.4) / free)) : BREATH;
  let now = 0;
  return list.map((l, i) => {
    const soonest = now + (l.pause ?? (l.at != null ? (i ? BREATH : 0) : i ? gap : Math.min(gap, 0.5)));
    const from = l.at != null ? Math.max(l.at + 0.25, soonest) : soonest;
    now = from + l.dur;
    return { from, to: now, text: l.text.trim(), words: l.ws.map((w) => ({ t: w.t, from: from + w.from, to: from + w.to })) };
  });
}

import type { Transcript } from './transcribe';

export type Seg = { start: number; end: number; text: string; keep: boolean };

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

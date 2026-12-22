/** Qué guiones tocan en un evento del calendario: por su pieza, por los nombres que trae su nota o por su título. */
import { flat } from './match';

export type ScriptRow = { id: string; title: string; hook: string | null; body: string; cta: string | null };
const words = (t: string) => new Set(flat(t).trim().split(' ').filter(Boolean));
/** Parecido entre dos títulos (0 a 1), para que «Llevo una semana» encuentre «Llevo [N] días». */
export function alike(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  x.forEach((w) => y.has(w) && n++);
  return n / Math.max(x.size, y.size);
}
export const cleanTitle = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación|Edición):\s*/i, '');
const quoted = (t: string) => [...t.matchAll(/["“«]([^"”»\n]{6,140})["”»]/g)].map((m) => m[1].trim());

export function scriptsFor(title: string, notes: string | null, pieceTitle: string | null, all: ScriptRow[]): ScriptRow[] {
  const out: ScriptRow[] = [];
  const add = (name: string, min: number) => {
    const best = all.map((s) => ({ s, n: s.title === name ? 2 : alike(s.title, name) })).sort((a, b) => b.n - a.n)[0];
    if (best && best.n >= min && !out.includes(best.s)) out.push(best.s);
  };
  if (pieceTitle) add(pieceTitle, 0.75);
  quoted(notes ?? '').forEach((q) => add(q, 0.6));
  if (!out.length) add(cleanTitle(title), 0.75);
  return out;
}
/** La nota sin la línea que solo nombra los guiones. */
export const tipsOf = (notes: string | null) => (notes ?? '').split('\n').filter((l) => l.trim() && !/^Gui[oó]n(es)?:/i.test(l.trim()) && !/^La hora es una sugerencia/i.test(l.trim())).join('\n');

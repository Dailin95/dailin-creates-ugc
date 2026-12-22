/** Cómo se comparan las palabras al buscar: sin acentos, sin importar plural, número en cifra o en letra, ni una letra equivocada. */
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Texto en palabras sueltas, con un espacio a cada lado para poder pedir palabras completas. */
export const flat = (s: string) => ` ${norm(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

const STOP = new Set('a al con de del el en es la las le lo los mi mis o para por que se su sus tu tus un una unos unas y the of to for and my in on with'.split(' '));
const NUMS = ['cero zero', '', 'dos two', 'tres three', 'cuatro four', 'cinco five', 'seis six', 'siete seven', 'ocho eight', 'nueve nine', 'diez ten', 'once eleven', 'doce twelve'];
const NUM = new Map<string, string[]>();
NUMS.forEach((ws, n) => {
  if (!ws) return;
  const all = [String(n), ...ws.split(' ')];
  all.forEach((w) => NUM.set(w, all));
});

export type Term = { raw: string; stem: string; whole?: string[] };
const stem = (w: string) => {
  if (/\d/.test(w)) return w;
  if (w.length >= 6 && /(es|ar|er|ir)$/.test(w)) return w.slice(0, -2);
  return w.length >= 4 && w.endsWith('s') ? w.slice(0, -1) : w;
};

/** Palabras que cuentan de lo escrito. «guion para grabar 3 perfumes» → guion, grab, 3|tres, perfum. */
export function terms(text: string): Term[] {
  const ws = flat(text).trim().split(' ').filter(Boolean);
  const main = ws.filter((w) => !STOP.has(w));
  return (main.length ? main : ws).map((raw) => ({ raw, stem: stem(raw), whole: NUM.get(raw) }));
}

export const hasTerm = (hay: string, t: Term): boolean =>
  t.whole ? t.whole.some((w) => hay.includes(` ${w} `)) : t.stem.length < 3 ? hay.includes(` ${t.stem}`) : hay.includes(t.stem);

/** Para los buscadores de cada sección: ¿este texto tiene todo lo que escribiste? */
export function matches(text: string, query: string): boolean {
  const ts = terms(query);
  if (!ts.length) return true;
  const hay = flat(text);
  return ts.every((t) => hasTerm(hay, t));
}

/** Letras de diferencia entre dos palabras (contando dos letras cambiadas de lugar como una). */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two: number[] = [];
  let one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(one[j] + 1, cur[j - 1] + 1, one[j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], two[j - 2] + 1);
    }
    two = one;
    one = cur;
  }
  return one[b.length];
}
/** Igual que hasTerm, pero perdona errores de escritura. */
export function nearTerm(hay: string, t: Term): boolean {
  if (hasTerm(hay, t)) return true;
  if (t.whole || t.raw.length < 4 || /\d/.test(t.raw)) return false;
  const max = t.raw.length >= 8 ? 2 : 1;
  return hay.split(' ').some((w) => w.length >= 3 && (distance(t.raw, w, max) <= max || distance(t.stem, stem(w), 1) <= 1));
}

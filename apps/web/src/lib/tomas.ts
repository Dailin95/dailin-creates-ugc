/** Lo del tablero que no toca la red ni el dispositivo, para poder probarlo solo. */
import { uid } from './mediastore';
import { parseScript } from './scriptSections';
import type { Take } from './record';

export type Cell = { id: string; text: string; time?: string; img?: string; url?: string; done?: boolean };
export type Row = { id: string; title: string; /** La pieza de la que salen sus tomas. */ piece?: string; cells: Cell[] };
export type Board = { id: string; name: string; day?: string; rows: Row[]; at: number; gone?: boolean };

// ---------- De un guion a sus tomas ----------
export function toCell(line: string): Cell {
  const m = /^\(([^)]*\bs)\)\s*/.exec(line);
  return { id: uid(), text: (m ? line.slice(m[0].length) : line).trim(), ...(m ? { time: m[1] } : {}) };
}
/** Las animaciones ya están hechas: no se graban. */
function toFilm(body: string): string[] {
  const lines = (parseScript(body).sections.find((x) => x.label === 'Tomas')?.text ?? '').split('\n').map((l) => l.trim());
  // Con tomas numeradas, lo demás («Letras: …», avisos) son notas, no tomas.
  const num = lines.filter((l) => /^\d+[.)]/.test(l));
  return (num.length ? num : lines).map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter((s) => s && !/^(\([^)]*\)\s*)?animaci[oó]n\b/i.test(s));
}
export const rowOf = (t: Take): Row => ({ id: uid(), title: t.title, piece: t.id, cells: toFilm(t.script?.body ?? '').map(toCell) });
export type Day = { day: string; takes: Take[]; shots: number };
/** Los días de grabar que ya tienen guiones con tomas, del más cercano al más lejano. */
export function daysOf(takes: Take[]): Day[] {
  const by = new Map<string, Take[]>();
  for (const t of takes) if (t.day && t.script && toFilm(t.script.body).length) by.set(t.day, [...(by.get(t.day) ?? []), t]);
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([day, l]) => ({ day, takes: l, shots: l.reduce((n, t) => n + toFilm(t.script?.body ?? '').length, 0) }));
}
export const dayName = (day: string) => {
  const t = new Date(`${day}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  return t[0].toUpperCase() + t.slice(1);
};
export const newBoard = (name: string, rows: Row[] = [], day?: string): Board => ({ id: uid(), name, rows, at: Date.now(), ...(day ? { day } : {}) });

// ---------- Tipo de toma ----------
export type Kind = 'camara' | 'manos' | 'pantalla' | 'otras';
export const KINDS: readonly (readonly [Kind, string])[] = [['camara', 'Tú en cámara'], ['manos', 'Manos y producto'], ['pantalla', 'Pantallas'], ['otras', 'Otras']];
export function kindOf(text: string): Kind {
  const t = text.toLowerCase();
  if (/^(a c[aá]mara|abiert|frente al espejo|tú\b|muy cerca|m[aá]s cerca)/.test(t)) return 'camara';
  if (/\b(pantalla|app|calendario|portafolio|lista de)\b/.test(t)) return 'pantalla';
  if (/\b(manos?|dedos?|producto|textura|envase|caja|crema|gel|agua|espuma|dispensador|aplicaci[oó]n)\b/.test(t)) return 'manos';
  return /\b(cara|sonr[ií]es|piel|sentada|c[aá]mara)\b/.test(t) ? 'camara' : 'otras';
}

// ---------- Qué buscar ----------
const TOPIC: [RegExp, string][] = [[/skincare|crema?\b|cream|foam|espuma|piel|\bgel\b|acn[eé]|parche/i, 'skincare'], [/perfum|fragancia/i, 'perfume'], [/deli|food ?truck|comida/i, 'food'], [/\bapp\b|tech|iphone|tel[eé]fono|\bIA\b/i, 'tech']];
const WORDS: [RegExp, string][] = [
  [/parche/i, 'pimple patch'], [/textura/i, 'texture'], [/espuma/i, 'foam'], [/\bgel\b/i, 'gel'], [/crema\b/i, 'cream'], [/dispensador|aprietas/i, 'squeeze'], [/agua|enjuag/i, 'water'],
  [/caja|envase|producto/i, 'product in hand'], [/espejo/i, 'mirror'], [/tr[ií]pode/i, 'tripod setup'], [/calendario/i, 'planner'], [/sientas|sentada/i, 'sitting on couch'], [/ventana/i, 'window light'],
  [/pantalla|tel[eé]fono|\bapp\b/i, 'phone'], [/muy cerca|de cerca/i, 'close up'], [/manos?\b|dedos?\b/i, 'hands'], [/a c[aá]mara|abiert/i, 'talking to camera']
];
/** En inglés salen muchas más fotos. Ella puede cambiar las palabras. */
export function searchWords(text: string, title = ''): string {
  const topic = (TOPIC.find(([r]) => r.test(text)) ?? TOPIC.find(([r]) => r.test(title)))?.[1] ?? 'ugc creator';
  return [topic, ...WORDS.filter(([r]) => r.test(text)).slice(0, 2).map(([, w]) => w), 'aesthetic'].join(' ');
}
export const SEARCH: readonly (readonly [string, (q: string) => string])[] = [
  ['Pinterest', (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`],
  ['TikTok', (q) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`],
  ['Instagram', (q) => `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(q)}`]
];

// ---------- Cambios ----------
export const eachCell = (b: Board, fn: (c: Cell) => Cell): Board => ({ ...b, rows: b.rows.map((r) => ({ ...r, cells: r.cells.map(fn) })) });
export const patchCell = (b: Board, id: string, p: Partial<Cell>) => eachCell(b, (c) => (c.id === id ? { ...c, ...p } : c));
export const dropCell = (b: Board, id: string): Board => ({ ...b, rows: b.rows.map((r) => ({ ...r, cells: r.cells.filter((c) => c.id !== id) })) });
export function shift<T extends { id: string }>(l: T[], id: string, by: number): T[] {
  const i = l.findIndex((x) => x.id === id);
  const to = i + by;
  if (i < 0 || to < 0 || to >= l.length) return l;
  const out = [...l];
  out.splice(to, 0, ...out.splice(i, 1));
  return out;
}
export function moveCell(b: Board, id: string, row: string): Board {
  const cell = b.rows.flatMap((r) => r.cells).find((c) => c.id === id);
  if (!cell || !b.rows.some((r) => r.id === row)) return b;
  return { ...b, rows: dropCell(b, id).rows.map((r) => (r.id === row ? { ...r, cells: [...r.cells, cell] } : r)) };
}

// ---------- Cuando cambia el día de grabar ----------
/** El video ya estaba en el tablero de ese día: solo pasan las tomas con foto o ya grabadas. */
function joinRow(b: Board, row: Row): Board {
  const had = b.rows.find((r) => r.piece === row.piece);
  if (!had) return { ...b, rows: [...b.rows, row] };
  const mine = row.cells.filter((c) => (c.img || c.done) && !had.cells.some((x) => x.id === c.id));
  return { ...b, rows: b.rows.map((r) => (r === had ? { ...r, cells: [...r.cells.filter((c) => c.img || c.done || !mine.some((m) => m.text === c.text)), ...mine] } : r)) };
}
/** Cada video se va al tablero de su día nuevo, con sus fotos y marcas. Devuelve solo los tableros que cambian.
 *  Lo que ya no tiene día, las filas propias y los tableros sin fecha se quedan donde están. */
export function followDays(list: Board[], takes: Take[]): Board[] {
  const day = new Map(takes.flatMap((t) => (t.day ? [[t.id, t.day] as const] : [])));
  const now = new Map(list.filter((b) => !b.gone).map((b) => [b.id, b]));
  const changed = new Set<string>();
  const set = (b: Board) => { now.set(b.id, b); changed.add(b.id); };
  const on = (d: string) => [...now.values()].find((b) => b.day === d && !b.gone);
  for (const id of [...now.keys()]) {
    const b = now.get(id) as Board;
    if (!b.day || b.gone) continue;
    const to = (r: Row) => { const d = r.piece && day.get(r.piece); return d && d !== b.day ? d : null; };
    const going = b.rows.filter(to);
    if (!going.length) continue;
    const dest = new Set(going.map(to));
    const first = to(going[0]) as string;
    // Se movió el día completo: es el mismo tablero con otra fecha.
    if (dest.size === 1 && !on(first) && b.rows.every((r) => !r.piece || to(r))) {
      set({ ...b, day: first, name: b.name === dayName(b.day) ? dayName(first) : b.name });
      continue;
    }
    for (const r of going) {
      const d = to(r) as string;
      const there = on(d);
      // El id sale de la fecha: si dos dispositivos lo arman a la vez, queda uno.
      if (there) set(joinRow(there, r));
      else set({ ...newBoard(dayName(d), takes.filter((t) => t.day === d && (t.id === r.piece || (t.script && toFilm(t.script.body).length))).map((t) => (t.id === r.piece ? r : rowOf(t))), d), id: `dia-${d}` });
    }
    const rows = b.rows.filter((r) => !to(r));
    set(rows.length ? { ...b, rows } : { ...b, rows, gone: true });
  }
  return [...changed].map((id) => now.get(id) as Board);
}

// ---------- Tableros que llegan armados ----------
export type Drop = { boards: Board[]; /** Días viejos que se quitan, solo si no tienen fotos ni tomas marcadas. */ retire: string[] };
const noNote = (c: Cell) => Boolean(c.img || c.done) || !/^letras:/i.test(c.text);
/** Une lo que llega con lo que ella ya tiene: sus fotos, marcas y cambios mandan. Devuelve solo los tableros que cambian. */
export function applyDrop(list: Board[], d: Drop): Board[] {
  const out: Board[] = [];
  for (const n of d.boards) {
    const mine = list.find((b) => b.id === n.id) ?? list.find((b) => !b.gone && n.day && b.day === n.day);
    if (!mine) { out.push(n); continue; }
    if (mine.gone) continue;
    const left = [...n.rows];
    const rows = mine.rows.map((r) => {
      const i = left.findIndex((x) => (r.piece ? x.piece === r.piece : x.id === r.id));
      if (i < 0) return r;
      const cells = [...left.splice(i, 1)[0].cells];
      const had = r.cells.filter(noNote).map((c) => {
        const j = cells.findIndex((x) => x.id === c.id || (x.text && x.text === c.text));
        const x = j < 0 ? undefined : cells.splice(j, 1)[0];
        return x?.img && !c.img ? { ...c, img: x.img } : c;
      });
      return { ...r, cells: [...had, ...cells] };
    });
    out.push({ ...mine, rows: [...rows, ...left] });
  }
  for (const b of list) if (!b.gone && b.day && d.retire.includes(b.day) && !b.rows.some((r) => r.cells.some((c) => c.img || c.done))) out.push({ ...b, rows: [], gone: true });
  return out;
}

// ---------- Leer y juntar ----------
const isBoard = (x: unknown): x is Board => {
  const b = x as Board | null;
  return Boolean(b && typeof b.id === 'string' && typeof b.at === 'number' && Array.isArray(b.rows) && b.rows.every((r) => r && Array.isArray(r.cells)));
};
export const onlyBoards = (x: unknown): Board[] => (Array.isArray(x) ? x.filter(isBoard) : []);
export function parseBoards(v: string | null): Board[] {
  try {
    return onlyBoards(JSON.parse(v ?? '[]'));
  } catch {
    return [];
  }
}
/** De cada tablero se queda el más nuevo; lo borrado queda anotado para que otro dispositivo no lo traiga de vuelta. */
export function merge(a: Board[], b: Board[]): Board[] {
  const by = new Map(a.map((x) => [x.id, x]));
  for (const x of b) if ((by.get(x.id)?.at ?? -1) < x.at) by.set(x.id, x);
  return [...by.values()].sort((x, y) => (x.id < y.id ? 1 : -1));
}

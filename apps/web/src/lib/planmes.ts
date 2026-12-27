/**
 * Plan del mes: son notas de «Mi estrategia» (brand_notes) cuya primera línea dice de qué mes son: «ENERO 2027 · Mi horario».
 * Así el equipo las lee con lo demás de Mi cerebro y no hace falta otra tabla.
 */
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const HEAD = new RegExp(`^(${MONTHS.join('|')}) (\\d{4}) · ([^\\n]+)\\n?`, 'i');

export type PlanPart = { id: string; month: string; title: string; text: string };

/** «2027-01» del día que le pases. */
export const monthOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export function monthName(m: string): string {
  const [y, n] = m.split('-').map(Number);
  return `${MONTHS[n - 1]} ${y}`;
}
export function shiftMonth(m: string, by: number): string {
  const [y, n] = m.split('-').map(Number);
  return monthOf(new Date(y, n - 1 + by, 1));
}
export function readPart(note: { id: string; body: string }): PlanPart | null {
  const x = HEAD.exec(note.body);
  if (!x) return null;
  const n = MONTHS.indexOf(x[1].toLowerCase()) + 1;
  return { id: note.id, month: `${x[2]}-${String(n).padStart(2, '0')}`, title: x[3].trim(), text: note.body.slice(x[0].length).trim() };
}
export const partBody = (month: string, title: string, text: string) => `${monthName(month).toUpperCase()} · ${title.replace(/\s*\n\s*/g, ' ').trim()}\n${text.trim()}`;
export const isPlanNote = (body: string) => HEAD.test(body);

/** Un reel va como trial cuando sus notas lo dicen en una línea propia. */
const TRIAL = 'Trial reel: sí';
export const isTrial = (notes: string | null) => (notes ?? '').split('\n').some((l) => l.trim().startsWith(TRIAL));
export function setTrial(notes: string | null, on: boolean): string | null {
  const rest = (notes ?? '').split('\n').filter((l) => !l.trim().startsWith(TRIAL)).join('\n').trim();
  return (on ? `${TRIAL}\n${rest}`.trim() : rest) || null;
}

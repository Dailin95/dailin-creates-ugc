/** Fechas de seguimiento, sin tocar la base de datos. */
export type Contact = { last: string | null; due: string | null; count: number; auto?: boolean };
const OPEN = ['contacted', 'negotiating'];
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const parse = (d: string) => new Date(`${d}T12:00:00`);
/** Siguiente día hábil. Del 24 de diciembre al 1 de enero casi nadie contesta: pasa a enero. */
export function workday(d: Date): Date {
  const x = new Date(d);
  for (;;) {
    const md = (x.getMonth() + 1) * 100 + x.getDate();
    if (x.getDay() !== 0 && x.getDay() !== 6 && !(md >= 1224 || md === 101)) return x;
    x.setDate(x.getDate() + 1);
  }
}

export const isDue = (stage: string, c?: Contact, today = localDay()): boolean => OPEN.includes(stage) && !!c?.due && c.due <= today;
export const isOpen = (stage: string): boolean => OPEN.includes(stage);
export const dayText = (d: string) => parse(d).toLocaleDateString('es', { day: 'numeric', month: 'short' });

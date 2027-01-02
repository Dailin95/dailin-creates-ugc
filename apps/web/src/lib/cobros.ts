// Cuentas del tablero de Cobros. Todo sale de sus facturas: lo que no hay, no se dibuja.
import { today, type Doc } from './docs';

export type Tab = 'all' | 'sent' | 'late' | 'paid';
const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export const isLate = (d: Doc, now = today()) => d.status === 'sent' && Boolean(d.due_on && d.due_on < now);
export const inTab = (d: Doc, t: Tab, now = today()) => t === 'all' || (t === 'late' ? isLate(d, now) : d.status === t);
export const clientOf = (d: Doc) => d.data.client.company || d.data.client.name || d.data.client.email || 'Sin cliente';
export const initials = (name: string) => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/** La moneda en la que más factura: las barras no suman monedas distintas. */
export function mainCurrency(list: Doc[]): string {
  const n = new Map<string, number>();
  for (const d of list) n.set(d.currency, (n.get(d.currency) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'USD';
}

/** Cuántos días tardan en pagarle, en promedio. Sin pagos no hay número. */
export function daysToPay(list: Doc[]): number | null {
  const t = list.filter((d) => d.status === 'paid' && d.paid_on).map((d) => Math.max(0, days(d.issued_on, d.paid_on as string)));
  return t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null;
}

export type Month = { key: string; label: string; billed: number; paid: number; got: number; who: string[] };
/** Los últimos meses: lo facturado en cada uno (y cuánto de eso ya se pagó) y lo que entró ese mes. */
export function months(list: Doc[], cur: string, n = 4, now = today()): Month[] {
  const [y, m] = now.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - 1 - (n - 1 - i), 1, 12);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const own = list.filter((x) => x.currency === cur && (x.status === 'sent' || x.status === 'paid') && x.issued_on.startsWith(key));
    const sum = (l: Doc[]) => l.reduce((a, x) => a + Number(x.total), 0);
    return {
      key,
      label: d.toLocaleDateString('es', { month: 'short' }).replace('.', '').replace(/^./, (c) => c.toUpperCase()),
      billed: sum(own),
      paid: sum(own.filter((x) => x.status === 'paid')),
      got: sum(list.filter((x) => x.currency === cur && x.status === 'paid' && (x.paid_on ?? '').startsWith(key))),
      who: [...new Set(own.map(clientOf))]
    };
  });
}

/** Lo que dice cada factura en la lista: cuándo vence o cuándo se pagó. */
export function whenOf(d: Doc, now = today()): string {
  const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' });
  if (d.status === 'paid') return d.paid_on ? `Pagada el ${short(d.paid_on)}` : 'Pagada';
  if (d.status !== 'sent') return 'Sin enviar';
  if (!d.due_on) return 'Sin fecha límite';
  const n = days(now, d.due_on);
  return n < 0 ? `Venció hace ${-n} ${n === -1 ? 'día' : 'días'}` : n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : `Vence en ${n} días`;
}

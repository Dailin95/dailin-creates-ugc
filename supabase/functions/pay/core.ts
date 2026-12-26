// Lógica de cobros sin dependencias de Deno (se prueba con Node): validación, link de pago y firma del webhook.
import { centsOf, itemsOf, type DocRow } from './mail.ts';
export * from './mail.ts';

export const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export function problem(d: DocRow): string | null {
  if (d.kind !== 'invoice') return 'Solo se cobran facturas';
  if (d.status === 'paid') return 'Esta factura ya está pagada';
  if (d.status === 'void') return 'Esta factura está anulada';
  if (!['USD', 'EUR', 'MXN'].includes(d.currency)) return 'Moneda no disponible para cobrar';
  const items = itemsOf(d);
  if (!items.length || items.some((i) => !i.desc)) return 'Escribe el nombre de cada servicio';
  if (items.some((i) => i.price < 0 || i.qty <= 0)) return 'Revisa la cantidad y el precio de cada servicio';
  if (centsOf(d) < (d.currency === 'MXN' ? 1000 : 50)) return 'El total es muy bajo para cobrarlo con tarjeta';
  return null;
}

/** Lo que impide mandar una cotización, o null. `today` = fecha de hoy (AAAA-MM-DD). */
export function quoteProblem(d: DocRow, today: string): string | null {
  if (d.kind !== 'quote') return 'Esto no es una cotización';
  if (d.status === 'accepted') return 'La marca ya aceptó esta cotización';
  if (d.status === 'declined') return 'La marca rechazó esta cotización. Haz una nueva.';
  const items = itemsOf(d);
  if (!items.length || items.some((i) => !i.desc)) return 'Escribe el nombre de cada servicio';
  if (items.some((i) => i.price < 0 || i.qty <= 0) || centsOf(d) <= 0) return 'Revisa la cantidad y el precio de cada servicio';
  if (d.due_on && d.due_on < today) return 'La fecha de esta cotización ya pasó. Cambia «Válida hasta» antes de enviarla.';
  return null;
}

/** Cambia cuando cambia lo que se cobra: entonces hace falta un link nuevo. */
export const fingerprint = (d: DocRow, account: string) => sha(JSON.stringify([account, d.number, d.title, d.currency, centsOf(d), itemsOf(d), d.lang]));

export function linkParams(d: DocRow): Record<string, string> {
  const es = d.lang === 'es';
  const desc = itemsOf(d).map((i) => (i.qty === 1 ? i.desc : `${i.qty} × ${i.desc}`)).join(' · ').slice(0, 480);
  return {
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': d.currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(centsOf(d)),
    'line_items[0][price_data][product_data][name]': `${es ? 'Factura' : 'Invoice'} ${d.number}${d.title ? ` · ${d.title}` : ''}`.slice(0, 240),
    'line_items[0][price_data][product_data][description]': desc,
    // Un solo pago por factura.
    'restrictions[completed_sessions][limit]': '1',
    'after_completion[type]': 'hosted_confirmation',
    'after_completion[hosted_confirmation][custom_message]': es ? '¡Gracias! Tu pago quedó registrado.' : 'Thank you! Your payment has been received.',
    'metadata[document_id]': d.id,
    'payment_intent_data[description]': `${es ? 'Factura' : 'Invoice'} ${d.number}`,
    'payment_intent_data[metadata][document_id]': d.id
  };
}

/** Firma de Stripe: HMAC-SHA256 de "t.cuerpo", con 5 minutos de tolerancia. */
export async function validSignature(body: string, header: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1] ?? '';
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? '');
  if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const s of sigs) {
    if (!/^[0-9a-f]{64}$/i.test(s)) continue;
    const raw = Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16));
    if (await crypto.subtle.verify('HMAC', key, raw, enc.encode(`${t}.${body}`))) return true;
  }
  return false;
}

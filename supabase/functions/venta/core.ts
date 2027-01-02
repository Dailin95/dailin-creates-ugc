// Lo que no toca la base ni la red: el pago, los correos y las revisiones. Se prueba aparte.
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const TOKEN = /^[0-9a-f]{48}$/;
export const cleanEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 200) : '');
export const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/[<>\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
export const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency }).format(cents / 100);

export function sessionParams(o: { id: string; token: string; email: string }, cents: number, site: string, now = Date.now()): Record<string, string> {
  return {
    mode: 'payment', 'payment_method_types[0]': 'card', locale: 'es', submit_type: 'pay', customer_email: o.email,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': 'Mi Centro · para creadoras de contenido',
    'line_items[0][price_data][product_data][description]': 'Pago único. Acceso con tu correo, sin mensualidad.',
    'custom_text[submit][message]': 'Al pagar se abre tu Centro y te llega un correo con tu entrada.',
    success_url: `${site}/mi-centro/listo/?t=${o.token}`, cancel_url: `${site}/mi-centro/?pago=cancelado#comprar`,
    expires_at: String(Math.floor(now / 1000) + 3600),
    'metadata[center_order]': o.id, 'payment_intent_data[metadata][center_order]': o.id,
    'payment_intent_data[description]': 'Mi Centro'
  };
}

const enc = new TextEncoder();
/** Firma de Stripe: HMAC-SHA256 de "t.cuerpo", con 5 minutos de tolerancia. */
export async function validSignature(body: string, header: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1] ?? '';
  if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const [k, s] of parts) {
    if (k !== 'v1' || !/^[0-9a-f]{64}$/i.test(s ?? '')) continue;
    if (await crypto.subtle.verify('HMAC', key, Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16)), enc.encode(`${t}.${body}`))) return true;
  }
  return false;
}
export const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');

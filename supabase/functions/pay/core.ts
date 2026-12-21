// Lógica de cobros sin dependencias de Deno (se prueba con Node): totales, firma del webhook y correo de la factura.
export type Item = { desc: string; qty: number; price: number };
export type DocRow = {
  id: string; owner_id: string; kind: string; number: string; status: string; lang: 'es' | 'en'; title: string | null; currency: string;
  data: { client?: { name?: string; company?: string; email?: string }; items?: Item[]; tax?: number; notes?: string };
  issued_on: string; due_on: string | null; brand_id: string | null; campaign_id: string | null; transaction_id: string | null;
  stripe_link_id: string | null; stripe_link_url: string | null; stripe_fingerprint: string | null; emailed_at: string | null;
};
export type Biz = { legalName?: string; email?: string; phone?: string; address?: string; payment?: string; logo?: string; logoWidth?: number };

export const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export const itemsOf = (d: DocRow) => (d.data.items ?? []).filter((i) => i.desc?.trim() || Number(i.price)).map((i) => ({ desc: String(i.desc ?? '').trim(), qty: Number(i.qty) || 0, price: Number(i.price) || 0 }));
export const subtotalOf = (d: DocRow) => itemsOf(d).reduce((s, i) => s + i.qty * i.price, 0);
/** Total en centavos, igual que totalOf en la app (USD, EUR y MXN tienen dos decimales). */
export const centsOf = (d: DocRow) => Math.round(Number((subtotalOf(d) * (1 + (Number(d.data.tax) || 0) / 100) * 100).toFixed(4)));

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

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const br = (t: string) => esc(t).replace(/\n/g, '<br>');
export const money = (n: number, cur: string, lang: string) => new Intl.NumberFormat(lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: cur }).format(n);
const date = (iso: string, lang: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export function invoiceMail(d: DocRow, biz: Biz, url: string | null, logo = ''): { subject: string; html: string; text: string } {
  const es = d.lang === 'es';
  const m = (n: number) => money(n, d.currency, d.lang);
  const total = m(centsOf(d) / 100);
  const c = d.data.client ?? {};
  const first = (c.name ?? '').trim().split(/\s+/)[0];
  const t = es
    ? { inv: 'Factura', hi: first ? `Hola ${first},` : 'Hola,', intro: 'Aquí tienes tu factura. ' + (url ? 'Puedes pagarla en línea con el botón, de forma segura con Stripe.' : 'Más abajo están las formas de pago.'), due: 'Vence', date: 'Fecha', from: 'De', to: 'Para', sub: 'Subtotal', tax: 'Impuesto', pay: `Pagar ${total}`, other: url ? 'Otras formas de pago' : 'Formas de pago', notes: 'Notas', link: 'Si el botón no abre, copia este enlace:', q: '¿Alguna pregunta? Responde a este correo.', bye: 'Gracias,\nDailin' }
    : { inv: 'Invoice', hi: first ? `Hi ${first},` : 'Hi,', intro: 'Here is your invoice. ' + (url ? 'You can pay it online with the button below, securely through Stripe.' : 'You will find how to pay below.'), due: 'Due', date: 'Date', from: 'From', to: 'Bill to', sub: 'Subtotal', tax: 'Tax', pay: `Pay ${total}`, other: url ? 'Other ways to pay' : 'How to pay', notes: 'Notes', link: 'If the button does not open, copy this link:', q: 'Any questions? Just reply to this email.', bye: 'Thank you,\nDailin' };
  const lw = Math.min(280, Math.max(60, Number(biz.logoWidth) || 140));
  const items = itemsOf(d);
  const tax = Number(d.data.tax) || 0;
  const sub = subtotalOf(d);
  const from = [biz.legalName, 'Dailin Creates UGC', biz.email, biz.phone, biz.address].filter(Boolean).join('\n');
  const to = [c.company, c.name, c.email].filter(Boolean).join('\n');
  const notes = (d.data.notes ?? '').trim();
  const other = (biz.payment ?? '').trim();
  const cell = 'padding:12px 0;border-bottom:1px solid #EEE8DC;vertical-align:top';
  const row = (a: string, b: string, bold = false) => `<tr><td style="padding:8px 0;${bold ? 'font-size:19px;font-weight:700' : ''}">${a}</td><td align="right" style="padding:8px 0 8px 12px;white-space:nowrap;${bold ? 'font-size:19px;font-weight:700' : ''}">${b}</td></tr>`;
  const html = `<!doctype html><html lang="${d.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#F9F7F2"><div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#1B1B17">
${logo ? `<p style="margin:0 0 20px"><img src="${esc(logo)}" alt="Dailin Creates UGC" width="${lw}" style="display:block;width:${lw}px;max-width:100%;height:auto;border:0"></p>` : '<p style="margin:0 0 20px;font-family:Georgia,serif;font-size:22px;color:#33452F">Dailin <i>Creates</i> UGC</p>'}
<p style="margin:0 0 12px">${esc(t.hi)}</p><p style="margin:0 0 20px">${esc(t.intro)}</p>
<div style="background:#ffffff;border-radius:14px;padding:22px 20px">
<p style="margin:0;font-size:19px;font-weight:700">${t.inv} ${esc(d.number)}</p>
<p style="margin:2px 0 16px;color:#5E5648;font-size:14px">${t.date}: ${date(d.issued_on, d.lang)}${d.due_on ? `<br>${t.due}: ${date(d.due_on, d.lang)}` : ''}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px"><tr><td width="50%" style="vertical-align:top;padding-right:12px"><b>${t.from}</b><br>${br(from)}</td><td style="vertical-align:top"><b>${t.to}</b><br>${br(to)}</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">
${items.map((i) => `<tr><td style="${cell}">${esc(i.desc)}${i.qty !== 1 ? `<br><span style="color:#5E5648;font-size:14px">${i.qty} × ${m(i.price)}</span>` : ''}</td><td align="right" style="${cell};padding-left:12px;white-space:nowrap">${m(i.qty * i.price)}</td></tr>`).join('')}
${tax ? row(t.sub, m(sub)) + row(`${t.tax} (${tax}%)`, m(centsOf(d) / 100 - Math.round(sub * 100) / 100)) : ''}${row('Total', total, true)}
</table>
${url ? `<p style="margin:18px 0 0"><a href="${esc(url)}" style="display:block;text-align:center;padding:16px 20px;border-radius:999px;background:#33452F;color:#ffffff;font-weight:700;text-decoration:none">${esc(t.pay)}</a></p>` : ''}
</div>
${notes ? `<p style="margin:20px 0 0"><b>${t.notes}</b><br>${br(notes)}</p>` : ''}${other ? `<p style="margin:20px 0 0"><b>${t.other}</b><br>${br(other)}</p>` : ''}
${url ? `<p style="margin:20px 0 0;font-size:13px;color:#5E5648">${t.link}<br><a href="${esc(url)}" style="color:#33452F;word-break:break-all">${esc(url)}</a></p>` : ''}
<p style="margin:20px 0 0">${t.q}</p><p style="margin:14px 0 0">${br(t.bye)}</p>
</div></body></html>`;
  const text = [t.hi, t.intro, `${t.inv} ${d.number}${d.due_on ? `\n${t.due}: ${date(d.due_on, d.lang)}` : ''}`, items.map((i) => `${i.qty !== 1 ? `${i.qty} × ` : ''}${i.desc}: ${m(i.qty * i.price)}`).join('\n') + (tax ? `\n${t.tax} (${tax}%)` : '') + `\nTotal: ${total}`, url ? `${t.pay}: ${url}` : '', notes, other ? `${t.other}:\n${other}` : '', t.q, t.bye].filter(Boolean).join('\n\n');
  return { subject: `${t.inv} ${d.number} · Dailin Creates UGC`, html, text };
}

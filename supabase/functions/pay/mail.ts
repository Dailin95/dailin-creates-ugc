// Correos de cobro: factura y «gracias por tu pago». Sin dependencias: lo usan la Edge Function "pay" y la vista previa del Centro.
export type Item = { desc: string; qty: number; price: number };
export type DocRow = {
  id: string; owner_id: string; kind: string; number: string; status: string; lang: 'es' | 'en'; title: string | null; currency: string;
  data: { client?: { name?: string; company?: string; email?: string }; items?: Item[]; tax?: number; notes?: string };
  issued_on: string; due_on: string | null; brand_id: string | null; campaign_id: string | null; transaction_id: string | null;
  stripe_link_id: string | null; stripe_link_url: string | null; stripe_fingerprint: string | null; emailed_at: string | null; thanks_at: string | null; paid_on: string | null;
};
export type Biz = { legalName?: string; email?: string; phone?: string; address?: string; payment?: string; logo?: string; logoWidth?: number };

export const itemsOf = (d: DocRow) => (d.data.items ?? []).filter((i) => i.desc?.trim() || Number(i.price)).map((i) => ({ desc: String(i.desc ?? '').trim(), qty: Number(i.qty) || 0, price: Number(i.price) || 0 }));
export const subtotalOf = (d: DocRow) => itemsOf(d).reduce((s, i) => s + i.qty * i.price, 0);
/** Total en centavos, igual que totalOf en la app (USD, EUR y MXN tienen dos decimales). */
export const centsOf = (d: DocRow) => Math.round(Number((subtotalOf(d) * (1 + (Number(d.data.tax) || 0) / 100) * 100).toFixed(4)));


export type Lang = 'es' | 'en';
export type MailKind = 'quote' | 'contract' | 'signed' | 'invoice' | 'paid';
export type MailText = { subject: string; hello: string; message: string; button: string; closing: string; signature: string };
export type MailLook = { accent: string; bg: string; photo: string };
/** Lo que guarda settings.pay_mails: solo lo que Dailin cambió; lo demás usa el texto original. */
export type PayMails = { look?: Partial<MailLook> } & Partial<Record<MailKind, Partial<Record<Lang, Partial<MailText>>>>>;

export const LOOK: MailLook = { accent: '#33452F', bg: '#F9F7F2', photo: '' };
export const VARS = ['nombre', 'numero', 'total', 'servicio', 'vence'] as const;
export const MAIL_TEXT: Record<MailKind, Record<Lang, MailText>> = {
  quote: {
    es: { subject: 'Tu cotización de contenido UGC · {numero}', hello: 'Hola {nombre},', message: 'Aquí tienes la cotización con todo lo que incluye. El precio se mantiene hasta el {vence}.', button: '', closing: '¿Te parece bien o quieres cambiar algo? Responde a este correo y lo dejamos listo.', signature: 'Gracias,\nDailin' },
    en: { subject: 'Your UGC content quote · {numero}', hello: 'Hi {nombre},', message: 'Here is your quote with everything it includes. The price is valid until {vence}.', button: '', closing: 'Does this work for you, or would you like to change something? Just reply to this email and we will get it ready.', signature: 'Thank you,\nDailin' }
  },
  contract: {
    es: { subject: 'Tu contrato para revisar y firmar · {numero}', hello: 'Hola {nombre},', message: 'Aquí tienes el contrato de nuestro proyecto. Léelo con calma y, si todo está bien, fírmalo en línea desde el botón. Toma un par de minutos.', button: 'Leer y firmar el contrato', closing: '¿Quieres cambiar algo? Responde a este correo antes de firmar.', signature: 'Gracias,\nDailin' },
    en: { subject: 'Your contract to review and sign · {numero}', hello: 'Hi {nombre},', message: 'Here is the contract for our project. Please read it carefully and, if everything looks good, sign it online with the button below. It takes a couple of minutes.', button: 'Read and sign the contract', closing: 'Would you like to change something? Reply to this email before signing.', signature: 'Thank you,\nDailin' }
  },
  signed: {
    es: { subject: 'Contrato firmado · {numero}', hello: '¡Listo, {nombre}!', message: 'El contrato quedó firmado por las dos partes. Puedes abrir tu copia y guardarla en PDF desde el botón.', button: 'Ver mi copia firmada', closing: '¿Alguna pregunta? Responde a este correo.', signature: 'Con ganas de empezar,\nDailin' },
    en: { subject: 'Signed contract · {numero}', hello: 'All set, {nombre}!', message: 'The contract is now signed by both parties. You can open your copy and save it as a PDF with the button below.', button: 'View my signed copy', closing: 'Any questions? Just reply to this email.', signature: 'Excited to get started,\nDailin' }
  },
  invoice: {
    es: { subject: 'Factura {numero} · Dailin Creates UGC', hello: 'Hola {nombre},', message: 'Aquí tienes tu factura. Abajo está todo lo que necesitas para pagarla.', button: 'Pagar {total}', closing: '¿Alguna pregunta? Responde a este correo.', signature: 'Gracias,\nDailin' },
    en: { subject: 'Invoice {numero} · Dailin Creates UGC', hello: 'Hi {nombre},', message: 'Here is your invoice. Everything you need to pay it is below.', button: 'Pay {total}', closing: 'Any questions? Just reply to this email.', signature: 'Thank you,\nDailin' }
  },
  paid: {
    es: { subject: '¡Gracias! Recibí tu pago · Factura {numero}', hello: '¡Gracias, {nombre}!', message: 'Recibí tu pago de {total}. Gracias por tu confianza y por apoyar mi trabajo.\n\nGuarda este correo como comprobante.', button: '', closing: '¿Alguna pregunta? Responde a este correo.', signature: 'Con cariño,\nDailin' },
    en: { subject: 'Thank you! Payment received · Invoice {numero}', hello: 'Thank you, {nombre}!', message: 'I received your payment of {total}. Thank you for your trust and for supporting my work.\n\nKeep this email as your receipt.', button: '', closing: 'Any questions? Just reply to this email.', signature: 'Warmly,\nDailin' }
  }
};

/** Texto final de una plantilla. Asunto y botón vacíos vuelven al original; lo demás vacío se omite. */
export function mailText(kind: MailKind, lang: Lang, mails: PayMails | null | undefined): MailText {
  const base = MAIL_TEXT[kind][lang];
  const own = mails?.[kind]?.[lang] ?? {};
  const out = { ...base };
  for (const k of Object.keys(base) as (keyof MailText)[]) if (typeof own[k] === 'string') out[k] = (own[k] as string).slice(0, 4000);
  if (!out.subject.trim()) out.subject = base.subject;
  if (!out.button.trim()) out.button = base.button;
  return out;
}
export const mailLook = (mails: PayMails | null | undefined): MailLook => {
  const l = mails?.look ?? {};
  const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
  return { accent: color(l.accent, LOOK.accent), bg: color(l.bg, LOOK.bg), photo: typeof l.photo === 'string' ? l.photo : '' };
};

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const br = (t: string) => esc(t).replace(/\n/g, '<br>');
const paras = (t: string, style: string) => t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p style="${style}">${br(x)}</p>`).join('');
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Texto claro u oscuro según el fondo, para que siempre se lea. */
const on = (h: string) => (lum(h) > 0.32 ? '#1B1B17' : '#ffffff');
export const money = (n: number, cur: string, lang: string) => new Intl.NumberFormat(lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: cur }).format(n);
const date = (iso: string, lang: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Factura de ejemplo para la vista previa y el correo de prueba. */
export const sampleDoc = (lang: Lang, day: string, kind?: MailKind): DocRow => ({
  id: 'ejemplo', owner_id: '', kind: 'invoice', number: kind === 'quote' ? 'Q-0000-000' : 'INV-0000-000', status: 'sent', lang, title: null, currency: 'USD',
  data: { client: { name: lang === 'es' ? 'Nombre' : 'Name', email: 'cliente@ejemplo.com' }, items: [{ desc: lang === 'es' ? 'Servicio de ejemplo' : 'Sample service', qty: 1, price: 100 }] },
  issued_on: day, due_on: day, paid_on: day, brand_id: null, campaign_id: null, transaction_id: null, stripe_link_id: null, stripe_link_url: null, stripe_fingerprint: null, emailed_at: null, thanks_at: null
});

/** `url`: link de pago (factura) o del contrato. `paid`: lo que se cobró de verdad (solo gracias). `file` convierte una ruta guardada en URL pública. */
export function payMail(kind: MailKind, d: DocRow, biz: Biz, mails: PayMails | null | undefined, o: { url?: string | null; paid?: { amount: number; currency: string }; /** Condiciones de la cotización: [nombre, texto]. */ terms?: [string, string][]; file: (path: string) => string }): { subject: string; html: string; text: string } {
  const es = d.lang === 'es';
  const deal = kind === 'contract' || kind === 'signed';
  const quote = kind === 'quote';
  const url = kind === 'paid' || quote ? null : o.url ?? null;
  const tx = mailText(kind, d.lang, mails);
  const look = mailLook(mails);
  const m = (n: number) => money(n, d.currency, d.lang);
  const total = kind === 'paid' && o.paid ? money(o.paid.amount, o.paid.currency, d.lang) : m(centsOf(d) / 100);
  const c = d.data.client ?? {};
  const items = itemsOf(d);
  const first = (c.name ?? '').trim().split(/\s+/)[0];
  const vars: Record<string, string> = { nombre: first, numero: d.number, total, servicio: items.map((i) => i.desc).join(', '), vence: d.due_on ? date(d.due_on, d.lang) : '' };
  // Sin nombre de cliente, «Hola {nombre},» queda «Hola,».
  const fill = (t: string) => (first ? t : t.replace(/,?[ \t]*\{nombre\}/g, '')).replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all);
  const L = es
    ? { inv: deal ? 'Contrato' : quote ? 'Cotización' : 'Factura', due: quote ? 'Válida hasta' : 'Vence', date: 'Fecha', paidOn: 'Pagada el', from: 'De', to: 'Para', sub: 'Subtotal', tax: 'Impuesto', total: 'Total', got: 'Total pagado', other: url ? 'Otras formas de pago' : 'Formas de pago', notes: 'Notas', terms: 'Condiciones', link: 'Si el botón no abre, copia este enlace:', badge: deal ? 'FIRMADO' : 'PAGADA' }
    : { inv: deal ? 'Contract' : quote ? 'Quote' : 'Invoice', due: quote ? 'Valid until' : 'Due', date: 'Date', paidOn: 'Paid on', from: 'From', to: quote ? 'For' : 'Bill to', sub: 'Subtotal', tax: 'Tax', total: 'Total', got: 'Total paid', other: url ? 'Other ways to pay' : 'How to pay', notes: 'Notes', terms: 'Terms', link: 'If the button does not open, copy this link:', badge: deal ? 'SIGNED' : 'PAID' };
  const tax = Number(d.data.tax) || 0;
  const sub = subtotalOf(d);
  const from = [biz.legalName, 'Dailin Creates UGC', biz.email, biz.phone, biz.address].filter(Boolean).join('\n');
  const to = [c.company, c.name, c.email].filter(Boolean).join('\n');
  const terms = quote ? o.terms ?? [] : [];
  const notes = kind === 'invoice' || quote ? (d.data.notes ?? '').trim() : '';
  const other = kind === 'invoice' ? (biz.payment ?? '').trim() : '';
  const lw = Math.min(280, Math.max(60, Number(biz.logoWidth) || 140));
  const ink = on(look.bg);
  const accentInk = Math.abs(lum(look.accent) - lum(look.bg)) < 0.2 ? ink : look.accent;
  const when = kind === 'paid' ? (d.paid_on ? `${L.paidOn}: ${date(d.paid_on, d.lang)}` : '') : `${L.date}: ${date(d.issued_on, d.lang)}${d.due_on && !deal ? `<br>${L.due}: ${date(d.due_on, d.lang)}` : ''}`;
  const cell = 'padding:12px 0;border-bottom:1px solid #EEE8DC;vertical-align:top';
  const row = (a: string, b: string, bold = false) => `<tr><td style="padding:8px 0;${bold ? 'font-size:19px;font-weight:700' : ''}">${a}</td><td align="right" style="padding:8px 0 8px 12px;white-space:nowrap;${bold ? 'font-size:19px;font-weight:700' : ''}">${b}</td></tr>`;
  const p = 'margin:0 0 14px';
  const html = `<!doctype html><html lang="${d.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:${look.bg}"><div style="background:${look.bg}"><div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:${ink}">
${biz.logo ? `<p style="margin:0 0 20px"><img src="${esc(o.file(biz.logo))}" alt="Dailin Creates UGC" width="${lw}" style="display:block;width:${lw}px;max-width:100%;height:auto;border:0"></p>` : `<p style="margin:0 0 20px;font-family:Georgia,serif;font-size:22px;color:${accentInk}">Dailin <i>Creates</i> UGC</p>`}
${look.photo ? `<p style="margin:0 0 20px"><img src="${esc(o.file(look.photo))}" alt="" width="520" style="display:block;width:100%;height:auto;border:0;border-radius:14px"></p>` : ''}
${paras(fill(tx.hello), kind === 'paid' ? 'margin:0 0 14px;font-family:Georgia,serif;font-size:26px;line-height:1.2' : p)}${paras(fill(tx.message), p)}
<div style="margin-top:20px;background:#ffffff;color:#1B1B17;border-radius:14px;padding:22px 20px">
${kind === 'paid' || kind === 'signed' ? `<p style="margin:0 0 8px"><span style="display:inline-block;padding:3px 10px;border:2px solid #3F7A3A;border-radius:7px;color:#3F7A3A;font-size:12px;font-weight:700;letter-spacing:1.5px">${L.badge}</span></p>` : ''}
<p style="margin:0;font-size:19px;font-weight:700">${L.inv} ${esc(d.number)}</p>
<p style="margin:2px 0 16px;color:#5E5648;font-size:14px">${when}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px"><tr><td width="50%" style="vertical-align:top;padding-right:12px"><b>${L.from}</b><br>${br(from)}</td><td style="vertical-align:top"><b>${L.to}</b><br>${br(to)}</td></tr></table>
${deal ? `<p style="margin:16px 0 0">${items.map((i) => esc(`${i.qty !== 1 ? `${i.qty} × ` : ''}${i.desc}`)).join('<br>')}</p>` : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">
${items.map((i) => `<tr><td style="${cell}">${esc(i.desc)}${i.qty !== 1 ? `<br><span style="color:#5E5648;font-size:14px">${i.qty} × ${m(i.price)}</span>` : ''}</td><td align="right" style="${cell};padding-left:12px;white-space:nowrap">${m(i.qty * i.price)}</td></tr>`).join('')}
${tax ? row(L.sub, m(sub)) + row(`${L.tax} (${tax}%)`, m(centsOf(d) / 100 - Math.round(sub * 100) / 100)) : ''}${row(kind === 'paid' ? L.got : L.total, total, true)}
</table>`}
${url ? `<p style="margin:18px 0 0"><a href="${esc(url)}" style="display:block;text-align:center;padding:16px 20px;border-radius:999px;background:${look.accent};color:${on(look.accent)};font-weight:700;text-decoration:none">${esc(fill(tx.button))}</a></p>` : ''}
</div>
${terms.length ? `<p style="margin:20px 0 0"><b>${L.terms}</b></p>${terms.map(([k, v]) => `<p style="margin:6px 0 0">${esc(k)}: ${esc(v)}</p>`).join('')}` : ''}
${notes ? `<p style="margin:20px 0 0"><b>${L.notes}</b><br>${br(notes)}</p>` : ''}${other ? `<p style="margin:20px 0 0"><b>${L.other}</b><br>${br(other)}</p>` : ''}
${url ? `<p style="margin:20px 0 0;font-size:13px">${L.link}<br><a href="${esc(url)}" style="color:${accentInk};word-break:break-all">${esc(url)}</a></p>` : ''}
<div style="margin-top:20px">${paras(fill(tx.closing), p)}${paras(fill(tx.signature), p)}</div>
</div></div></body></html>`;
  const text = [fill(tx.hello), fill(tx.message), `${L.inv} ${d.number}\n${when.replace('<br>', '\n')}`, deal ? items.map((i) => `${i.qty !== 1 ? `${i.qty} × ` : ''}${i.desc}`).join('\n') : items.map((i) => `${i.qty !== 1 ? `${i.qty} × ` : ''}${i.desc}: ${m(i.qty * i.price)}`).join('\n') + (tax ? `\n${L.tax} (${tax}%)` : '') + `\n${kind === 'paid' ? L.got : L.total}: ${total}`, url ? `${fill(tx.button)}: ${url}` : '', terms.length ? `${L.terms}:\n${terms.map(([k, v]) => `${k}: ${v}`).join('\n')}` : '', notes, other ? `${L.other}:\n${other}` : '', fill(tx.closing), fill(tx.signature)].filter((x) => x.trim()).join('\n\n');
  return { subject: fill(tx.subject).replace(/\s+/g, ' ').trim().slice(0, 200), html, text };
}

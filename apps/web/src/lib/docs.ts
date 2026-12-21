// Cotizaciones, facturas y contratos: tipos, numeración, totales y textos ES/EN.
import { supabase } from './supabase';

export type Kind = 'quote' | 'invoice' | 'contract';
export type Lang = 'es' | 'en';
export type Status = 'draft' | 'approved' | 'sent' | 'accepted' | 'declined' | 'signed' | 'paid' | 'void';
export type Item = { desc: string; qty: number; price: number };
export type Client = { name: string; company: string; email: string; address: string };
export type Usage = 'organic' | 'paid30' | 'paid90' | 'paid180' | 'paid365' | 'perpetual';
export type DocData = {
  client: Client;
  items: Item[];
  tax: number;
  deposit: number;
  usage: Usage;
  revisions: number;
  deliveryDays: number;
  validDays: number;
  netDays: number;
  exclusivity: string;
  rawFootage: boolean;
  killFee: number;
  law: string;
  notes: string;
};
export type Doc = {
  id: string;
  kind: Kind;
  number: string;
  status: Status;
  lang: Lang;
  title: string | null;
  brand_id: string | null;
  opportunity_id: string | null;
  campaign_id: string | null;
  source_id: string | null;
  transaction_id: string | null;
  currency: string;
  total: number;
  data: DocData;
  issued_on: string;
  due_on: string | null;
  paid_on: string | null;
  stripe_link_id: string | null;
  stripe_link_url: string | null;
  emailed_at: string | null;
  thanks_at: string | null;
  created_at: string;
  updated_at: string;
};
export type Business = { legalName: string; email: string; phone: string; address: string; website: string; payment: string; logo: string; logoWidth: number };

export const EMPTY_BUSINESS: Business = { legalName: '', email: '', phone: '', address: '', website: 'creates.thelaunchera.com', payment: '', logo: '', logoWidth: 140 };
export const logoUrl = (path: string) => supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl;
export const EMPTY_DATA: DocData = {
  client: { name: '', company: '', email: '', address: '' },
  items: [{ desc: '', qty: 1, price: 0 }],
  tax: 0,
  deposit: 50,
  usage: 'organic',
  revisions: 1,
  deliveryDays: 10,
  validDays: 14,
  netDays: 15,
  exclusivity: '',
  rawFootage: false,
  killFee: 50,
  law: '',
  notes: ''
};

export const KIND_ES: Record<Kind, string> = { quote: 'Cotización', invoice: 'Factura', contract: 'Contrato' };
export const KIND_PLURAL: Record<Kind, string> = { quote: 'Cotizaciones', invoice: 'Facturas', contract: 'Contratos' };
const PREFIX: Record<Kind, string> = { quote: 'Q', invoice: 'INV', contract: 'C' };

export const STATUS_ES: Record<Status, string> = { draft: 'Borrador', approved: 'Aprobada por ti', sent: 'Enviada', accepted: 'Aceptada', declined: 'Rechazada', signed: 'Firmado', paid: 'Pagada', void: 'Anulada' };
/** Estados posibles por tipo, en orden. */
export const FLOW: Record<Kind, Status[]> = {
  quote: ['draft', 'approved', 'sent', 'accepted', 'declined'],
  invoice: ['draft', 'approved', 'sent', 'paid', 'void'],
  contract: ['draft', 'approved', 'sent', 'signed']
};

export const USAGE: Record<Usage, { es: string; en: string }> = {
  organic: { es: 'Uso orgánico en las redes y web de la marca (sin anuncios pagados)', en: "Organic use on the brand's own social channels and website (no paid ads)" },
  paid30: { es: 'Uso orgánico + anuncios pagados por 30 días', en: 'Organic use + paid ads for 30 days' },
  paid90: { es: 'Uso orgánico + anuncios pagados por 90 días', en: 'Organic use + paid ads for 90 days' },
  paid180: { es: 'Uso orgánico + anuncios pagados por 6 meses', en: 'Organic use + paid ads for 6 months' },
  paid365: { es: 'Uso orgánico + anuncios pagados por 12 meses', en: 'Organic use + paid ads for 12 months' },
  perpetual: { es: 'Uso orgánico y pagado sin límite de tiempo', en: 'Organic and paid use, in perpetuity' }
};

export const subtotal = (d: DocData) => d.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.price) || 0), 0);
export const taxAmount = (d: DocData) => (subtotal(d) * (Number(d.tax) || 0)) / 100;
export const totalOf = (d: DocData) => subtotal(d) + taxAmount(d);

export const money = (n: number, cur: string, lang: Lang) =>
  new Intl.NumberFormat(lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 2 }).format(n || 0);

export const fmtDate = (iso: string | null, lang: Lang) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(lang === 'es' ? 'es' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Lee data guardada (puede venir incompleta) y la completa con los valores por defecto. */
export function readData(v: unknown): DocData {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<DocData>;
  return {
    ...EMPTY_DATA,
    ...o,
    client: { ...EMPTY_DATA.client, ...(o.client ?? {}) },
    items: Array.isArray(o.items) && o.items.length ? o.items.map((i) => ({ desc: String(i.desc ?? ''), qty: Number(i.qty) || 0, price: Number(i.price) || 0 })) : [...EMPTY_DATA.items]
  };
}

/** Siguiente número: Q-2026-001, INV-2026-001, C-2026-001. */
export async function nextNumber(kind: Kind): Promise<string> {
  const y = new Date().getFullYear();
  const pre = `${PREFIX[kind]}-${y}-`;
  const { data } = await supabase.from('documents').select('number').eq('kind', kind).like('number', `${pre}%`);
  const max = Math.max(0, ...((data ?? []) as { number: string }[]).map((r) => Number(r.number.slice(pre.length)) || 0));
  return `${pre}${String(max + 1).padStart(3, '0')}`;
}

/** "Contacto: Nombre <correo>" en las notas de una oportunidad que llegó por el formulario. */
export function contactFromNotes(notes: string | null): { name: string; email: string } {
  const m = /Contacto:\s*(.+?)\s*<([^>]+)>/.exec(notes ?? '');
  return m ? { name: m[1], email: m[2] } : { name: '', email: '' };
}

export async function loadBusiness(): Promise<Business> {
  const { data } = await supabase.from('settings').select('business').maybeSingle();
  return { ...EMPTY_BUSINESS, ...(((data as { business?: Partial<Business> } | null)?.business) ?? {}) };
}

export async function saveBusiness(b: Business): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return 'Sesión vencida';
  const { data: row } = await supabase.from('settings').select('owner_id').maybeSingle();
  const { error } = row
    ? await supabase.from('settings').update({ business: b }).eq('owner_id', u.user.id)
    : await supabase.from('settings').insert({ owner_id: u.user.id, business: b });
  return error ? error.message : null;
}

/** Antes de enviar: asegura que las formas de pago recién escritas ya estén guardadas. */
export async function flushPayment(payment: string): Promise<void> {
  if (!payment.trim()) return;
  const err = await saveBusiness({ ...(await loadBusiness()), payment });
  if (err) throw new Error(err);
}

// ── Textos del documento ──
export const TXT = {
  es: {
    quote: 'Cotización', invoice: 'Factura', contract: 'Contrato de creación de contenido UGC', number: 'N.º', date: 'Fecha', valid: 'Válida hasta', due: 'Vence',
    from: 'De', to: 'Para', desc: 'Descripción', qty: 'Cant.', price: 'Precio', amount: 'Importe', subtotal: 'Subtotal', tax: 'Impuesto', total: 'Total',
    terms: 'Condiciones', usage: 'Derechos de uso', revisions: 'Revisiones incluidas', delivery: 'Entrega', deliveryV: (n: number) => `${n} días hábiles después de recibir el producto y el brief aprobado`,
    deposit: 'Anticipo', depositV: (p: number) => `${p}% para reservar la fecha; el resto al entregar`, raw: 'Material en bruto', rawV: (b: boolean) => (b ? 'Incluido' : 'No incluido'),
    pay: 'Forma de pago', payTerms: (n: number) => `Pago a ${n} días desde la fecha de la factura.`, notes: 'Notas', thanks: '¡Gracias por crear conmigo!', paid: 'PAGADA'
  },
  en: {
    quote: 'Quote', invoice: 'Invoice', contract: 'UGC Content Creation Agreement', number: 'No.', date: 'Date', valid: 'Valid until', due: 'Due',
    from: 'From', to: 'Bill to', desc: 'Description', qty: 'Qty', price: 'Price', amount: 'Amount', subtotal: 'Subtotal', tax: 'Tax', total: 'Total',
    terms: 'Terms', usage: 'Usage rights', revisions: 'Revisions included', delivery: 'Delivery', deliveryV: (n: number) => `${n} business days after receiving the product and approved brief`,
    deposit: 'Deposit', depositV: (p: number) => `${p}% to book the date; balance due on delivery`, raw: 'Raw footage', rawV: (b: boolean) => (b ? 'Included' : 'Not included'),
    pay: 'Payment', payTerms: (n: number) => `Payment due within ${n} days of the invoice date.`, notes: 'Notes', thanks: 'Thank you for creating with me!', paid: 'PAID'
  }
} as const;

/** Cláusulas del contrato base (no es asesoría legal; se revisa antes de firmar). */
export function contractClauses(d: DocData, lang: Lang, ctx: { creator: string; brand: string; total: string; deliverables: string[] }): { h: string; p: string }[] {
  const u = USAGE[d.usage][lang];
  const list = ctx.deliverables.length ? ctx.deliverables.join('; ') : lang === 'es' ? 'según la cotización aprobada' : 'as described in the approved quote';
  if (lang === 'en')
    return [
      { h: '1. Parties', p: `This agreement is between ${ctx.creator} ("Creator") and ${ctx.brand} ("Brand").` },
      { h: '2. Deliverables', p: `Creator will produce the following content: ${list}.` },
      { h: '3. Fee and payment', p: `Total fee: ${ctx.total}. A ${d.deposit}% deposit is due upon signing to secure the production date; the balance is due within ${d.netDays} days of delivery. Content may not be published until payment is complete.` },
      { h: '4. Timeline', p: `Creator will deliver within ${d.deliveryDays} business days after receiving the product (if applicable) and the approved brief. Delays in product shipping or brief approval extend the timeline accordingly.` },
      { h: '5. Revisions', p: `The fee includes ${d.revisions} round${d.revisions === 1 ? '' : 's'} of revisions per deliverable, requested within 7 days of delivery. Additional revisions or new concepts are quoted separately.` },
      { h: '6. Usage rights', p: `Upon full payment, Brand receives a non-exclusive license for: ${u}. Any use beyond this scope (including whitelisting, extended paid usage or broadcast) requires written approval and an additional fee. Creator retains ownership and may display the content in their portfolio.` },
      { h: '7. Raw footage', p: d.rawFootage ? 'Raw footage is included and will be delivered with the final files.' : 'Raw footage is not included unless purchased separately.' },
      { h: '8. Exclusivity', p: d.exclusivity.trim() || 'No exclusivity applies. Creator may work with other brands, including in the same category.' },
      { h: '9. Cancellation', p: `If Brand cancels after signing, the deposit is non-refundable. If cancelled after production has started, a ${d.killFee}% kill fee of the total applies.` },
      { h: '10. Disclosure', p: 'If Creator posts content on their own channels, it will be clearly disclosed as sponsored, in line with FTC guidelines.' },
      { h: '11. General', p: `This agreement is the entire understanding between the parties and may only be changed in writing.${d.law.trim() ? ` It is governed by the laws of ${d.law.trim()}.` : ''}` }
    ];
  return [
    { h: '1. Partes', p: `Este acuerdo es entre ${ctx.creator} ("la Creadora") y ${ctx.brand} ("la Marca").` },
    { h: '2. Entregables', p: `La Creadora producirá el siguiente contenido: ${list}.` },
    { h: '3. Pago', p: `Total: ${ctx.total}. Al firmar se paga un anticipo del ${d.deposit}% para reservar la fecha de producción; el resto se paga dentro de ${d.netDays} días después de la entrega. El contenido no se publica hasta completar el pago.` },
    { h: '4. Plazos', p: `La Creadora entregará dentro de ${d.deliveryDays} días hábiles después de recibir el producto (si aplica) y el brief aprobado. Los retrasos en el envío del producto o en la aprobación del brief extienden el plazo.` },
    { h: '5. Revisiones', p: `Incluye ${d.revisions} ronda${d.revisions === 1 ? '' : 's'} de revisión por entregable, pedidas dentro de 7 días después de la entrega. Revisiones extra o conceptos nuevos se cotizan aparte.` },
    { h: '6. Derechos de uso', p: `Con el pago completo, la Marca recibe una licencia no exclusiva para: ${u}. Cualquier uso fuera de esto (whitelisting, más tiempo de anuncios o televisión) requiere aprobación por escrito y un pago adicional. La Creadora conserva la propiedad y puede mostrar el contenido en su portafolio.` },
    { h: '7. Material en bruto', p: d.rawFootage ? 'El material en bruto está incluido y se entrega con los archivos finales.' : 'El material en bruto no está incluido, salvo que se compre aparte.' },
    { h: '8. Exclusividad', p: d.exclusivity.trim() || 'No hay exclusividad. La Creadora puede trabajar con otras marcas, incluso de la misma categoría.' },
    { h: '9. Cancelación', p: `Si la Marca cancela después de firmar, el anticipo no se devuelve. Si cancela con la producción empezada, se cobra el ${d.killFee}% del total.` },
    { h: '10. Divulgación', p: 'Si la Creadora publica el contenido en sus propias redes, lo identificará claramente como patrocinado, según las normas de la FTC.' },
    { h: '11. General', p: `Este acuerdo es el entendimiento completo entre las partes y solo se cambia por escrito.${d.law.trim() ? ` Se rige por las leyes de ${d.law.trim()}.` : ''}` }
  ];
}

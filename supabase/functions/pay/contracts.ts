// Contratos: cuatro plantillas ES/EN, datos que se llenan solos y la copia exacta que se envía a firmar.
// Sin dependencias de Deno: lo usan la Edge Function "pay" y el Centro. No es asesoría legal.
import { money, type Biz, type Lang } from './mail.ts';

export type Clause = { h: string; p: string };
export type ContractType = 'project' | 'monthly' | 'ads' | 'gift';
export type Usage = 'organic' | 'paid30' | 'paid90' | 'paid180' | 'paid365' | 'perpetual';
export type ContractTemplates = Partial<Record<ContractType, Partial<Record<Lang, Clause[]>>>>;
export type ContractData = {
  ctype?: ContractType; clauses?: Clause[]; product?: string; months?: number;
  client?: { name?: string; company?: string; email?: string; address?: string }; items?: { desc: string; qty: number; price: number }[];
  tax?: number; deposit?: number; usage?: Usage; revisions?: number; deliveryDays?: number; netDays?: number; exclusivity?: string; rawFootage?: boolean; killFee?: number; law?: string; notes?: string;
};
export type ContractDoc = { number: string; lang: Lang; title: string | null; currency: string; issued_on: string; data: ContractData };
export type Snapshot = {
  lang: Lang; number: string; title: string; date: string; logo: string; logoWidth: number;
  creator: { name: string; email: string }; client: { company: string; name: string; email: string; address: string }; clauses: Clause[];
  /** Cuándo lo envió (y firmó) la Creadora. */
  sent?: string;
};

export const CTYPES: ContractType[] = ['project', 'monthly', 'ads', 'gift'];
export const CTYPE: Record<ContractType, { es: string; en: string; hint: string; defaults: Partial<ContractData> }> = {
  project: { es: 'Contrato de creación de contenido UGC', en: 'UGC Content Creation Agreement', hint: 'Un proyecto: uno o varios videos o fotos con precio fijo.', defaults: { usage: 'organic', deposit: 50, netDays: 0 } },
  monthly: { es: 'Contrato mensual de contenido UGC', en: 'Monthly UGC Content Agreement', hint: 'La marca te paga cada mes por una cantidad fija de contenido.', defaults: { usage: 'organic', deposit: 0, netDays: 5, months: 3 } },
  ads: { es: 'Contrato de contenido UGC para anuncios', en: 'UGC for Paid Ads Agreement', hint: 'La marca va a usar tus videos en anuncios pagados.', defaults: { usage: 'paid30', deposit: 50, netDays: 0 } },
  gift: { es: 'Acuerdo de colaboración por producto', en: 'Gifted Collaboration Agreement', hint: 'Recibes producto en vez de dinero.', defaults: { usage: 'organic', deposit: 0, netDays: 0 } }
};
export const CTYPE_SHORT: Record<ContractType, string> = { project: 'Proyecto UGC', monthly: 'Mensual', ads: 'Para anuncios', gift: 'Por producto' };

export const USAGE: Record<Usage, { es: string; en: string }> = {
  organic: { es: 'Uso orgánico en las redes y web de la marca (sin anuncios pagados)', en: "Organic use on the brand's own social channels and website (no paid ads)" },
  paid30: { es: 'Uso orgánico + anuncios pagados por 30 días', en: 'Organic use + paid ads for 30 days' },
  paid90: { es: 'Uso orgánico + anuncios pagados por 90 días', en: 'Organic use + paid ads for 90 days' },
  paid180: { es: 'Uso orgánico + anuncios pagados por 6 meses', en: 'Organic use + paid ads for 6 months' },
  paid365: { es: 'Uso orgánico + anuncios pagados por 12 meses', en: 'Organic use + paid ads for 12 months' },
  perpetual: { es: 'Uso orgánico y pagado sin límite de tiempo', en: 'Organic and paid use, in perpetuity' }
};

/** Condiciones de una cotización, tal como salen en el correo a la marca. */
export function quoteTerms(x: ContractData, lang: Lang): [string, string][] {
  const es = lang === 'es';
  const dep = Number(x.deposit) || 0;
  const days = Number(x.deliveryDays) || 0;
  return [
    [es ? 'Derechos de uso' : 'Usage rights', USAGE[x.usage ?? 'organic'][lang]],
    [es ? 'Revisiones incluidas' : 'Revisions included', String(Number(x.revisions) || 0)],
    ...(days ? [[es ? 'Entrega' : 'Delivery', es ? `${days} días hábiles después de recibir el producto y el brief aprobado` : `${days} business days after receiving the product and approved brief`] as [string, string]] : []),
    ...(dep ? [[es ? 'Anticipo' : 'Deposit', es ? `${dep}% para reservar la fecha; el resto al entregar` : `${dep}% to book the date; balance due on delivery`] as [string, string]] : []),
    [es ? 'Material en bruto' : 'Raw footage', x.rawFootage ? (es ? 'Incluido' : 'Included') : es ? 'No incluido' : 'Not included']
  ];
}

/** Datos que se llenan solos dentro de las cláusulas. */
export const CVARS: Record<string, string> = {
  creadora: 'tu nombre legal', marca: 'la marca o cliente', entregables: 'lo que entregas', total: 'el precio total', pago: 'anticipo y resto', dias_pago: 'días para pagar',
  dias_entrega: 'días hábiles de entrega', revisiones: 'rondas de revisión', uso: 'derechos de uso', bruto: 'material en bruto', exclusividad: 'exclusividad', cancelacion: '% por cancelación', meses: 'meses', producto: 'el producto', ley: 'leyes del estado'
};

const ES = {
  parties: { h: 'Partes', p: 'Este acuerdo es entre {creadora} ("la Creadora") y {marca} ("la Marca").' },
  time: { h: 'Entrega', p: 'La Creadora entrega todo el contenido junto, en una sola entrega, dentro de {dias_entrega} días hábiles después de recibir el producto (si aplica) y el brief aprobado. Si el producto o la aprobación del brief se atrasan, la fecha de entrega se mueve los mismos días.' },
  rev: { h: 'Revisiones', p: 'Rondas de revisión incluidas por entregable: {revisiones}. La Marca pide los cambios al recibir el contenido, en un solo mensaje. Pedir cambios no atrasa el pago. Las revisiones extra o los conceptos nuevos se cotizan aparte.' },
  raw: { h: 'Material en bruto', p: '{bruto}' },
  excl: { h: 'Exclusividad', p: '{exclusividad}' },
  disc: { h: 'Divulgación', p: 'Si la Creadora publica el contenido en sus propias redes, lo identificará claramente como patrocinado, según las normas de la FTC.' },
  gen: { h: 'General', p: 'Este acuerdo es el entendimiento completo entre las partes y solo se cambia por escrito. {ley}' },
  sign: { h: 'Firma electrónica', p: 'Las partes aceptan firmar este acuerdo de forma electrónica. Cada una puede guardar una copia.' }
};
const EN = {
  parties: { h: 'Parties', p: 'This agreement is between {creadora} ("Creator") and {marca} ("Brand").' },
  time: { h: 'Delivery', p: 'Creator delivers all content together, in a single delivery, within {dias_entrega} business days after receiving the product (if applicable) and the approved brief. If the product or the brief approval is late, the delivery date moves by the same number of days.' },
  rev: { h: 'Revisions', p: 'Rounds of revisions included per deliverable: {revisiones}. Brand requests changes upon receiving the content, in a single message. Requesting changes does not delay payment. Additional revisions or new concepts are quoted separately.' },
  raw: { h: 'Raw footage', p: '{bruto}' },
  excl: { h: 'Exclusivity', p: '{exclusividad}' },
  disc: { h: 'Disclosure', p: 'If Creator posts the content on their own channels, it will be clearly disclosed as sponsored, in line with FTC guidelines.' },
  gen: { h: 'General', p: 'This agreement is the entire understanding between the parties and may only be changed in writing. {ley}' },
  sign: { h: 'Electronic signature', p: 'The parties agree to sign this agreement electronically. Each party may keep a copy.' }
};

export const CONTRACTS: Record<ContractType, Record<Lang, Clause[]>> = {
  project: {
    es: [ES.parties, { h: 'Entregables', p: 'La Creadora producirá el siguiente contenido: {entregables}.' }, { h: 'Pago', p: 'Total: {total}. {pago} El contenido no se publica hasta completar el pago.' }, ES.time, ES.rev,
      { h: 'Derechos de uso', p: 'Con el pago completo, la Marca recibe una licencia no exclusiva para: {uso}. Cualquier uso fuera de esto requiere aprobación por escrito y un pago adicional. La Creadora conserva la propiedad y puede mostrar el contenido en su portafolio.' },
      ES.raw, ES.excl, { h: 'Cancelación', p: 'Si la Marca cancela después de firmar, el anticipo no se devuelve. Si cancela con la producción empezada, se cobra el {cancelacion}% del total.' }, ES.disc, ES.gen, ES.sign],
    en: [EN.parties, { h: 'Deliverables', p: 'Creator will produce the following content: {entregables}.' }, { h: 'Fee and payment', p: 'Total fee: {total}. {pago} Content may not be published until payment is complete.' }, EN.time, EN.rev,
      { h: 'Usage rights', p: 'Upon full payment, Brand receives a non-exclusive license for: {uso}. Any use beyond this scope requires written approval and an additional fee. Creator retains ownership and may display the content in their portfolio.' },
      EN.raw, EN.excl, { h: 'Cancellation', p: 'If Brand cancels after signing, the deposit is non-refundable. If cancelled after production has started, a {cancelacion}% kill fee of the total applies.' }, EN.disc, EN.gen, EN.sign]
  },
  monthly: {
    es: [ES.parties, { h: 'Contenido de cada mes', p: 'Cada mes la Creadora producirá: {entregables}. El contenido que la Marca no pida en un mes no se acumula para el siguiente, salvo acuerdo por escrito.' },
      { h: 'Duración', p: 'El acuerdo dura {meses} meses desde la firma. Cualquiera de las partes puede terminarlo avisando por escrito con 30 días de anticipación. Se paga el trabajo hecho hasta la fecha de cierre.' },
      { h: 'Pago mensual', p: 'La Marca paga {total} por mes, por adelantado, dentro de los primeros {dias_pago} días de cada mes. La producción del mes empieza cuando se recibe el pago.' },
      { h: 'Calendario', p: 'La Marca envía el brief y los productos al inicio de cada mes. La Creadora entrega dentro de {dias_entrega} días hábiles después de recibirlos. Los retrasos de la Marca extienden el plazo.' }, ES.rev,
      { h: 'Derechos de uso', p: 'Con el pago de cada mes, la Marca recibe una licencia no exclusiva del contenido de ese mes para: {uso}. Cualquier uso fuera de esto requiere aprobación por escrito y un pago adicional. La Creadora conserva la propiedad y puede mostrar el contenido en su portafolio.' },
      ES.raw, ES.excl, ES.disc, ES.gen, ES.sign],
    en: [EN.parties, { h: 'Monthly content', p: 'Each month Creator will produce: {entregables}. Content not requested by Brand in a given month does not roll over unless agreed in writing.' },
      { h: 'Term', p: 'This agreement lasts {meses} months from signing. Either party may end it with 30 days written notice. Work completed up to the end date is payable.' },
      { h: 'Monthly fee', p: 'Brand pays {total} per month, in advance, within the first {dias_pago} days of each month. Production for the month starts once payment is received.' },
      { h: 'Schedule', p: 'Brand sends the brief and products at the start of each month. Creator delivers within {dias_entrega} business days after receiving them. Delays by Brand extend the timeline.' }, EN.rev,
      { h: 'Usage rights', p: "Upon each month's payment, Brand receives a non-exclusive license to that month's content for: {uso}. Any use beyond this scope requires written approval and an additional fee. Creator retains ownership and may display the content in their portfolio." },
      EN.raw, EN.excl, EN.disc, EN.gen, EN.sign]
  },
  ads: {
    es: [ES.parties, { h: 'Entregables', p: 'La Creadora producirá el siguiente contenido para anuncios: {entregables}.' }, { h: 'Pago', p: 'Total: {total}. {pago} Los anuncios no pueden empezar hasta completar el pago.' }, ES.time, ES.rev,
      { h: 'Derechos para anuncios', p: 'Con el pago completo, la Marca recibe una licencia no exclusiva para: {uso}. El plazo empieza el día en que el contenido se usa por primera vez en un anuncio y, a más tardar, 30 días después de la entrega.' },
      { h: 'Renovación', p: 'Al terminar el plazo, la Marca deja de usar el contenido en anuncios o acuerda por escrito una renovación con un pago adicional.' },
      { h: 'Cuentas de la Creadora', p: 'Publicar anuncios desde las cuentas de la Creadora (whitelisting o Spark Ads) no está incluido. Requiere un permiso por escrito y un pago aparte.' },
      { h: 'Cambios al contenido', p: 'La Marca puede ajustar duración, formato, subtítulos y música, sin cambiar el sentido de lo que dice la Creadora. No puede usar su imagen o su voz para crear contenido con inteligencia artificial sin permiso por escrito.' },
      { h: 'Información del producto', p: 'La Marca es responsable de que lo que pide decir sobre su producto sea cierto y esté permitido. La Creadora puede rechazar frases que no reflejen su experiencia real.' },
      ES.raw, ES.excl, { h: 'Cancelación', p: 'Si la Marca cancela después de firmar, el anticipo no se devuelve. Si cancela con la producción empezada, se cobra el {cancelacion}% del total.' }, ES.gen, ES.sign],
    en: [EN.parties, { h: 'Deliverables', p: 'Creator will produce the following content for ads: {entregables}.' }, { h: 'Fee and payment', p: 'Total fee: {total}. {pago} Ads may not run until payment is complete.' }, EN.time, EN.rev,
      { h: 'Ad usage rights', p: 'Upon full payment, Brand receives a non-exclusive license for: {uso}. The term starts the day the content first runs in an ad and no later than 30 days after delivery.' },
      { h: 'Renewal', p: 'When the term ends, Brand stops using the content in ads or agrees in writing to a renewal with an additional fee.' },
      { h: "Creator's accounts", p: "Running ads through Creator's accounts (whitelisting or Spark Ads) is not included. It requires written permission and a separate fee." },
      { h: 'Changes to the content', p: "Brand may adjust length, format, captions and music without changing the meaning of what Creator says. Brand may not use Creator's image or voice to create content with artificial intelligence without written permission." },
      { h: 'Product claims', p: 'Brand is responsible for making sure that the claims it requests about its product are true and permitted. Creator may decline statements that do not reflect their real experience.' },
      EN.raw, EN.excl, { h: 'Cancellation', p: 'If Brand cancels after signing, the deposit is non-refundable. If cancelled after production has started, a {cancelacion}% kill fee of the total applies.' }, EN.gen, EN.sign]
  },
  gift: {
    es: [ES.parties, { h: 'Producto', p: 'La Marca envía a la Creadora, sin costo: {producto}. La Marca paga el envío y la Creadora se queda con el producto.' },
      { h: 'Lo que entrega la Creadora', p: 'A cambio, la Creadora producirá: {entregables}.' }, { h: 'Sin pago en dinero', p: 'El producto es la única compensación por lo descrito en este acuerdo. Cualquier contenido o uso adicional se cotiza aparte.' },
      { h: 'Opinión honesta', p: 'La Creadora comparte su experiencia real con el producto. La Marca no puede exigir una opinión positiva.' }, ES.time, ES.rev,
      { h: 'Derechos de uso', p: 'La Marca recibe una licencia no exclusiva para: {uso}. Los anuncios pagados no están incluidos, salvo que se indique aquí. La Creadora conserva la propiedad y puede mostrar el contenido en su portafolio.' },
      { h: 'Cancelación', p: 'Cualquiera de las partes puede cancelar antes de que se envíe el producto. Si el producto ya llegó y la Creadora no puede entregar, lo devuelve sin usar o acuerda otra fecha.' },
      { h: 'Divulgación', p: 'Si la Creadora publica el contenido, indicará claramente que recibió el producto gratis, según las normas de la FTC.' }, ES.gen, ES.sign],
    en: [EN.parties, { h: 'Product', p: 'Brand sends Creator, at no cost: {producto}. Brand covers shipping and Creator keeps the product.' },
      { h: 'What Creator delivers', p: 'In exchange, Creator will produce: {entregables}.' }, { h: 'No cash payment', p: 'The product is the only compensation for what is described in this agreement. Any additional content or usage is quoted separately.' },
      { h: 'Honest opinion', p: 'Creator shares their real experience with the product. Brand may not require a positive opinion.' }, EN.time, EN.rev,
      { h: 'Usage rights', p: 'Brand receives a non-exclusive license for: {uso}. Paid ads are not included unless stated here. Creator retains ownership and may display the content in their portfolio.' },
      { h: 'Cancellation', p: 'Either party may cancel before the product ships. If the product has arrived and Creator cannot deliver, Creator returns it unused or agrees on a new date.' },
      { h: 'Disclosure', p: 'If Creator posts the content, they will clearly state that they received the product for free, in line with FTC guidelines.' }, EN.gen, EN.sign]
  }
};

export const typeOf = (d: ContractData): ContractType => (d.ctype && CTYPES.includes(d.ctype) ? d.ctype : 'project');
const clean = (v: unknown): Clause[] | null =>
  Array.isArray(v) && v.length ? v.slice(0, 60).map((c) => ({ h: String((c as Clause)?.h ?? '').slice(0, 200), p: String((c as Clause)?.p ?? '').slice(0, 6000) })) : null;
/** Plantilla de Dailin si la cambió; si no, la original. */
export const templateFor = (t: ContractType, lang: Lang, own: ContractTemplates | null | undefined): Clause[] => clean(own?.[t]?.[lang]) ?? CONTRACTS[t][lang];
/** Cláusulas de un contrato: las suyas si se editaron, o las de su plantilla. */
export const clausesOf = (d: ContractDoc, own: ContractTemplates | null | undefined): Clause[] => clean(d.data.clauses) ?? templateFor(typeOf(d.data), d.lang, own);

const listOf = (d: ContractData) => (d.items ?? []).filter((i) => i.desc?.trim()).map((i) => (Number(i.qty) > 1 ? `${i.qty} × ${i.desc.trim()}` : i.desc.trim()));
/** Cuándo se paga: 0 días = el mismo día de la entrega. */
const dueText = (days: number, es: boolean): string =>
  days > 0 ? (es ? `dentro de ${days} ${days === 1 ? 'día' : 'días'} después de la entrega` : `within ${days} ${days === 1 ? 'day' : 'days'} of delivery`)
    : es ? 'el mismo día en que la Creadora entrega todo el contenido' : 'the same day Creator delivers all the content';
export function contractVars(d: ContractDoc, biz: Biz): Record<string, string> {
  const x = d.data;
  const es = d.lang === 'es';
  const sub = (x.items ?? []).reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.price) || 0), 0);
  const dep = Math.min(100, Math.max(0, Number(x.deposit) || 0));
  const days = Math.max(0, Number(x.netDays) || 0);
  const blank = '________';
  return {
    creadora: biz.legalName?.trim() || 'Dailin Creates UGC',
    marca: x.client?.company?.trim() || x.client?.name?.trim() || blank,
    entregables: listOf(x).join('; ') || blank,
    total: money(sub * (1 + (Number(x.tax) || 0) / 100), d.currency, d.lang),
    pago: dep >= 100 ? (es ? 'El total se paga al firmar.' : 'The total is due upon signing.')
      : dep > 0 ? (es ? `Al firmar se paga un anticipo del ${dep}% para reservar la fecha de producción; el resto se paga ${dueText(days, es)}.` : `A ${dep}% deposit is due upon signing to secure the production date; the balance is due ${dueText(days, es)}.`)
        : es ? `El total se paga ${dueText(days, es)}.` : `The total is due ${dueText(days, es)}.`,
    dias_pago: String(days), dias_entrega: String(Number(x.deliveryDays) || 0), revisiones: String(Number(x.revisions) || 0),
    uso: USAGE[x.usage ?? 'organic'][d.lang],
    bruto: x.rawFootage ? (es ? 'El material en bruto está incluido y se entrega con los archivos finales.' : 'Raw footage is included and will be delivered with the final files.') : es ? 'El material en bruto no está incluido, salvo que se compre aparte.' : 'Raw footage is not included unless purchased separately.',
    exclusividad: x.exclusivity?.trim() || (es ? 'No hay exclusividad. La Creadora puede trabajar con otras marcas, incluso de la misma categoría.' : 'No exclusivity applies. Creator may work with other brands, including in the same category.'),
    cancelacion: String(Number(x.killFee) || 0), meses: String(Number(x.months) || 0), producto: x.product?.trim() || blank,
    ley: x.law?.trim() ? (es ? `Se rige por las leyes de ${x.law.trim()}.` : `It is governed by the laws of ${x.law.trim()}.`) : ''
  };
}

export function buildSnapshot(d: ContractDoc, biz: Biz, raw: Clause[]): Snapshot {
  const v = contractVars(d, biz);
  const fill = (t: string) => t.replace(/\{(\w+)\}/g, (all, k: string) => v[k] ?? all).trim();
  const clauses = raw.map((c) => ({ h: fill(c.h), p: fill(c.p) })).filter((c) => c.h || c.p);
  if (d.data.notes?.trim()) clauses.push({ h: d.lang === 'es' ? 'Notas' : 'Notes', p: d.data.notes.trim() });
  const c = d.data.client ?? {};
  return {
    lang: d.lang, number: d.number, title: d.title?.trim() || CTYPE[typeOf(d.data)][d.lang], date: d.issued_on, logo: biz.logo ?? '', logoWidth: Number(biz.logoWidth) || 140,
    creator: { name: v.creadora, email: biz.email ?? '' }, client: { company: c.company?.trim() ?? '', name: c.name?.trim() ?? '', email: c.email?.trim() ?? '', address: c.address?.trim() ?? '' }, clauses
  };
}

/** Texto siempre igual para el mismo contenido (Postgres reordena las llaves de un jsonb). */
export const stable = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(stable).join(',')}]`
    : v && typeof v === 'object' ? `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${stable(x)}`).join(',')}}`
      : JSON.stringify(v ?? null);

/** Qué falta para poder enviarlo a firmar. */
export function contractProblem(d: ContractDoc, biz: Biz, raw: Clause[]): string | null {
  if (!biz.legalName?.trim()) return 'Pon tu nombre legal en Documentos → «Mis datos en los documentos»';
  if (!d.data.client?.company?.trim() && !d.data.client?.name?.trim()) return 'Escribe el nombre de la marca o del cliente';
  if (!listOf(d.data).length) return 'Escribe qué vas a entregar';
  const t = typeOf(d.data);
  if (t === 'gift' && !d.data.product?.trim()) return 'Escribe qué producto vas a recibir';
  if (t !== 'gift' && !(d.data.items ?? []).some((i) => Number(i.price) > 0)) return 'Ponle precio a lo que entregas';
  if (t === 'monthly' && !(Number(d.data.months) > 0)) return 'Escribe cuántos meses dura';
  const left = /_{4,}|\{\w+\}|\[[^\]]{1,60}\]/.exec(buildSnapshot(d, biz, raw).clauses.map((c) => `${c.h} ${c.p}`).join(' '));
  return left ? `Queda una parte sin llenar: ${left[0]}` : null;
}

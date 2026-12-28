import { me } from './yo';
/**
 * Compara el contrato de una marca con las reglas de Dailin. `Review` guarda solo lo que dice el contrato (hechos y su frase);
 * el juicio se hace aquí, con reglas fijas: si ella cambia una regla, todo se vuelve a medir. Es una guía, no consejo legal.
 */
import type { Check } from './offer';

type Said = { /** La frase del contrato. */ said?: string };
export type Review = {
  at?: string; source?: string;
  signed?: boolean; /** La marca no acepta cambios al texto por la plataforma. */ closed?: boolean;
  ads?: Said & { kind: 'si' | 'no'; forever?: boolean; days?: number | null; paid?: boolean; /** Se quedan con los derechos del video. */ owns?: boolean; note?: string };
  exclusive?: Said & { kind: 'si' | 'no'; days?: number | null; paid?: boolean; who?: string };
  revisions?: Said & { n?: number | null };
  raw?: Said & { paid?: boolean };
  pay?: Said & { text?: string; days?: number | null; upfront?: number | null };
  delivery?: Said & { days: number };
  exit?: Said & { text: string; ok: boolean };
  other?: (Said & { what: string; hard?: boolean })[];
};
/** `usage` = % por cada 3 meses de anuncios; `raw` = % por el material en bruto. 0 = todavía sin decidir. */
export type Rules = { revisions: number; deliveryDays: number; deposit: number; usage: number; raw: number };
export const RULES: Rules = { revisions: 1, deliveryDays: 10, deposit: 50, usage: 0, raw: 0 };
export function rulesOf(b: { quote?: { usage?: number; raw?: number }; rules?: Partial<Rules> } | null | undefined): Rules {
  const n = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 ? v : d);
  const r = b?.rules ?? {};
  return { revisions: n(r.revisions, 1), deliveryDays: n(r.deliveryDays, 10), deposit: n(r.deposit, 50), usage: n(b?.quote?.usage, 0), raw: n(b?.quote?.raw, 0) };
}

/** Meses que se cobran: de 3 en 3, hacia arriba. */
export const quarters = (days: number) => Math.max(1, Math.ceil(days / 92));
/** El cotizador ofrece 3, 6 o 12 meses. */
export const monthsFor = (days: number): 3 | 6 | 12 => (days <= 92 ? 3 : days <= 184 ? 6 : 12);
const span = (n: number) => (n >= 365 && n % 365 === 0 ? `${n / 365} año${n > 365 ? 's' : ''}` : n >= 60 && n % 30 === 0 ? `${n / 30} meses` : `${n} días`);
const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** `base` = lo que ella cobra por esos videos sin extras. Con él, el pedido lleva el monto. */
export function judge(r: Review, rules: Rules, base: number | null = null): Check[] {
  const out: Check[] = [];
  const a = r.ads;
  const fee = (days: number) => {
    const pct = rules.usage * quarters(days);
    const m = quarters(days) * 3;
    if (!pct) return { es: ' ¿Qué presupuesto tienen para eso?', en: ' What budget do you have for it?' };
    return base ? { es: ` Por ${m} meses son ${usd(Math.round(base * pct) / 100)}.`, en: ` For ${m} months it is ${usd(Math.round(base * pct) / 100)}.` } : { es: ` Por ${m} meses es un ${pct}% del precio de los videos.`, en: ` For ${m} months it is ${pct}% of the video price.` };
  };
  const limit = { es: `¿Podemos dejar el uso en anuncios en 3 meses, con opción de renovar? El uso para siempre lo cobro aparte.${rules.usage ? fee(90).es : ''}`, en: `Could we limit paid usage to 3 months, with the option to renew? I charge separately for perpetual use.${rules.usage ? fee(90).en : ''}` };
  if (!a) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'No lo dice', level: 'falta', chip: 'Pregunta', note: 'Si van a usar tu video como anuncio, es otro permiso y se cobra aparte.', on: true, ask: { es: '¿Usarán el video como anuncio pagado? Si es así, ¿por cuánto tiempo y en qué plataformas?', en: 'Will the video run as a paid ad? If so, for how long and on which platforms?' } });
  else if (a.owns) out.push({ key: 'anuncios', label: 'Derechos del video', value: a.paid ? 'Se los quedan, con pago aparte' : 'Se los quedan para siempre', level: a.paid ? 'ojo' : 'alto', chip: a.paid ? 'Revisa el pago' : 'Fuera de tus reglas', note: `${a.note ? `${a.note} ` : ''}El video deja de ser tuyo.${a.paid ? '' : ' Tu regla: nada para siempre sin cobrarlo aparte.'}`, said: a.said, on: !a.paid, ...(a.paid ? {} : { ask: { es: `¿Podemos cambiar la cesión de derechos por un permiso de uso de 3 meses, con opción de renovar? Los derechos para siempre los cobro aparte.${rules.usage ? fee(90).es : ''}`, en: `Could we replace the transfer of ownership with a 3-month usage license, with the option to renew? I charge separately for perpetual rights.${rules.usage ? fee(90).en : ''}` } }) });
  else if (a.kind === 'no') out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'No lo usarán en anuncios', level: 'bien', chip: 'Bien', note: a.note ?? 'Que quede igual en el contrato.', said: a.said });
  else if (a.forever && !a.paid) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'Para siempre, sin pago aparte', level: 'alto', chip: 'Fuera de tus reglas', note: `${a.note ? `${a.note} ` : ''}Podrían usar tu cara y tu video sin fecha de fin. Tu regla: nada para siempre sin cobrarlo aparte.`, said: a.said, on: true, ask: limit });
  else if (a.forever) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'Para siempre, con pago aparte', level: 'ojo', chip: 'Revisa el pago', note: 'Lo pagan aparte. Mira si el monto te alcanza para algo que no termina.', said: a.said });
  else if (!a.days && !a.paid) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'Sí, sin decir hasta cuándo', level: 'alto', chip: 'Pide un límite', note: 'Podrían usar tu cara y tu video sin fecha de fin.', said: a.said, on: true, ask: limit });
  else if (!a.paid) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: `${span(a.days!)}, sin pago aparte`, level: 'ojo', chip: 'Pide el pago', note: `${a.note ? `${a.note} ` : ''}${rules.usage ? `Tu regla: ${rules.usage}% por cada 3 meses. Aquí sería ${rules.usage * quarters(a.days!)}%${base ? `, o sea ${usd(Math.round(base * rules.usage * quarters(a.days!)) / 100)}` : ''}.` : 'Los anuncios son un permiso aparte. Pon tu porcentaje en Contratos › Tus reglas.'}`, said: a.said, on: true, ask: a.days! > 366 ? limit : { es: `El uso en anuncios lo cobro aparte de la creación del video.${fee(a.days!).es}`, en: `I charge paid usage separately from creating the video.${fee(a.days!).en}` } });
  else out.push({ key: 'anuncios', label: 'Uso en anuncios', value: `${a.days ? `${span(a.days)}, con` : 'Con'} pago aparte`, level: 'bien', chip: 'Bien', note: a.days ? 'Tiene fecha y se paga aparte.' : 'Se paga aparte. Pide que diga hasta cuándo.', said: a.said });

  const x = r.exclusive;
  if (x?.kind === 'no') out.push({ key: 'exclusiva', label: 'Exclusividad', value: 'No hay', level: 'bien', chip: 'Bien', note: 'Puedes trabajar con marcas parecidas.', said: x.said });
  else if (x) {
    const value = `${x.days ? span(x.days) : 'Sí, sin decir hasta cuándo'}${x.paid ? ', con pago aparte' : ''}`;
    const who = x.who ? ` No podrías trabajar con: ${x.who}.` : '';
    out.push(x.paid && x.days ? { key: 'exclusiva', label: 'Exclusividad', value, level: 'bien', chip: 'Pagada', note: `Mientras dure, no puedes trabajar con marcas parecidas.${who}`, said: x.said }
      : { key: 'exclusiva', label: 'Exclusividad', value, level: 'alto', chip: x.paid ? 'Pide un límite' : 'Fuera de tus reglas', note: `${x.paid ? 'La pagan, pero no dice hasta cuándo.' : 'Tu regla: la exclusividad siempre se paga.'}${who}`, said: x.said, on: true, ask: x.paid ? { es: '¿Hasta qué fecha es la exclusividad y qué marcas cuentan como competencia?', en: 'What is the end date of the exclusivity, and which brands count as competitors?' } : { es: 'La exclusividad la cobro aparte. ¿Qué presupuesto tienen para eso, por cuánto tiempo sería y qué marcas cuentan como competencia?', en: 'I charge separately for exclusivity. What budget do you have for it, how long would it last, and which brands count as competitors?' } });
  }

  const v = r.revisions;
  const mine = `${rules.revisions} ${rules.revisions === 1 ? 'revisión' : 'revisiones'}`;
  const more = { es: `¿Podemos dejar ${mine} por video? Las demás las cobro aparte.`, en: `Could we set it at ${rules.revisions} ${rules.revisions === 1 ? 'revision' : 'revisions'} per video? I charge separately for any others.` };
  if (!v) out.push({ key: 'revisiones', label: 'Revisiones', value: 'No dice cuántas', level: 'falta', chip: 'Pregunta', note: `Sin número, pueden pedirte cambios sin fin. Tu regla: ${mine}.`, on: false, ask: more });
  else if (v.n === null || v.n === undefined) out.push({ key: 'revisiones', label: 'Revisiones', value: 'Sin límite', level: 'ojo', chip: 'Pide un límite', note: `Pueden pedirte cambios hasta que les guste. Tu regla: ${mine}.`, said: v.said, on: true, ask: more });
  else out.push(v.n > rules.revisions ? { key: 'revisiones', label: 'Revisiones', value: String(v.n), level: 'ojo', chip: 'Más que las tuyas', note: `Tu regla: ${mine}.`, said: v.said, on: false, ask: more } : { key: 'revisiones', label: 'Revisiones', value: String(v.n), level: 'bien', chip: 'Bien', note: `Entra en tu regla: ${mine}.`, said: v.said });

  if (r.raw) out.push(r.raw.paid ? { key: 'bruto', label: 'Material sin editar', value: 'Lo piden, con pago aparte', level: 'bien', chip: 'Bien', note: 'Se paga aparte.', said: r.raw.said }
    : { key: 'bruto', label: 'Material sin editar', value: 'Lo piden', level: 'ojo', chip: 'Se cobra aparte', note: `Entregar tus tomas sin editar es un trabajo distinto.${rules.raw ? ` Tu regla: ${rules.raw}% más${base ? `, o sea ${usd(Math.round(base * rules.raw) / 100)}` : ''}.` : ''}`, said: r.raw.said, on: true, ask: { es: `El material sin editar lo cobro aparte${rules.raw ? (base ? `: ${usd(Math.round(base * rules.raw) / 100)}` : `: un ${rules.raw}% del precio de los videos`) : ''}. ¿Lo necesitan?`, en: `I charge separately for raw footage${rules.raw ? (base ? `: ${usd(Math.round(base * rules.raw) / 100)}` : `: ${rules.raw}% of the video price`) : ''}. Do you need it?` } });

  const p = r.pay;
  const half = { es: `¿Es posible recibir el ${rules.deposit}% al empezar y el resto al entregar?`, en: `Would it be possible to receive ${rules.deposit}% upfront and the rest on delivery?` };
  if (!p) out.push({ key: 'cobro', label: 'Cuándo pagan', value: 'No lo dice', level: 'falta', chip: 'Pregunta', note: 'Pide la fecha y la forma de pago por escrito.', on: true, ask: { es: '¿Cuándo y cómo se hace el pago?', en: 'When and how is payment made?' } });
  else {
    const value = p.text || [p.upfront ? `${p.upfront}% al empezar` : '', p.days != null ? `a los ${p.days} días` : ''].filter(Boolean).join(' · ');
    if ((p.upfront ?? 0) >= rules.deposit) out.push({ key: 'cobro', label: 'Cuándo pagan', value, level: 'bien', chip: 'Bien', note: 'Llega a tu anticipo.', said: p.said });
    else if ((p.days ?? 0) > 30) out.push({ key: 'cobro', label: 'Cuándo pagan', value, level: 'ojo', chip: 'Tarda', note: `Vas a esperar más de un mes. Tu regla: ${rules.deposit}% de anticipo.`, said: p.said, on: true, ask: half });
    else out.push({ key: 'cobro', label: 'Cuándo pagan', value, level: 'ojo', chip: p.upfront ? 'Menos anticipo' : 'Sin anticipo', note: `Tu regla: ${rules.deposit}% de anticipo.${(p.days ?? 99) <= 31 ? ' Como pagan seguido, pesa menos.' : ''}`, said: p.said, on: false, ask: half });
  }
  if (r.delivery) out.push(r.delivery.days < rules.deliveryDays ? { key: 'entrega', label: 'Tiempo para entregar', value: `${r.delivery.days} días`, level: 'ojo', chip: 'Menos que el tuyo', note: `Tu regla: ${rules.deliveryDays} días hábiles.`, said: r.delivery.said, on: false, ask: { es: `¿Podemos dejar la entrega en ${rules.deliveryDays} días hábiles desde que recibo el producto y el brief?`, en: `Could we set delivery at ${rules.deliveryDays} business days after I receive the product and the brief?` } }
    : { key: 'entrega', label: 'Tiempo para entregar', value: `${r.delivery.days} días`, level: 'bien', chip: 'Bien', note: `Tu regla: ${rules.deliveryDays} días hábiles.`, said: r.delivery.said });
  if (r.exit) out.push({ key: 'salida', label: 'Si quieres salirte', value: r.exit.text, level: r.exit.ok ? 'bien' : 'ojo', chip: r.exit.ok ? 'Puedes' : 'Con condiciones', note: r.exit.ok ? 'Lo que ya entregaste se sigue rigiendo por el contrato.' : 'Léelo antes de comprometerte.', said: r.exit.said });
  (r.other ?? []).forEach((o, i) => out.push({ key: `otro-${i}`, label: 'También dice', value: o.what, level: o.hard ? 'alto' : 'ojo', chip: o.hard ? 'Cuidado' : 'Tenlo en cuenta', note: '', said: o.said }));
  return out;
}
export const tally = (cs: Check[]) => ({ alto: cs.filter((c) => c.level === 'alto').length, ojo: cs.filter((c) => c.level === 'ojo' || c.level === 'falta').length, bien: cs.filter((c) => c.level === 'bien').length });

/** Mensaje para la marca, con solo lo que ella dejó marcado. */
export function askText(asks: { es: string; en: string }[], lang: 'es' | 'en', brand: string, signed: boolean): string {
  const list = asks.map((a) => `• ${a[lang]}`).join('\n');
  if (lang === 'en') return `Hi ${brand} team,\n\n${signed ? 'I reviewed the agreement again and' : 'Thank you for sending the agreement. Before I sign,'} I'd like to ask about ${asks.length > 1 ? 'a few points' : 'one point'}:\n\n${list}\n\nThank you!\n${me().first}`;
  return `Hola, equipo de ${brand}:\n\n${signed ? 'Volví a revisar el contrato y' : 'Gracias por enviarme el contrato. Antes de firmar,'} quiero preguntarles por ${asks.length > 1 ? 'estos puntos' : 'este punto'}:\n\n${list}\n\n¡Gracias!\n${me().first}`;
}

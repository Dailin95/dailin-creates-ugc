import { me } from './yo';
/**
 * Lee la oferta de una marca (correo, mensaje o contrato pegado) y la compara con los precios de Dailin.
 * Reglas fijas en español e inglés: sin IA ni costo, y nada sale del dispositivo. Lo que el texto no dice se marca
 * como «No lo dice», nunca se adivina. Es una guía para decidir, no consejo legal.
 */
import { judge, monthsFor, RULES, type Review, type Rules } from './review';

export type Found<T> = { value: T; /** La frase de la oferta de donde salió. */ said: string };
export type Terms = {
  total: Found<number> | null;
  perVideo: Found<[number, number]> | null;
  month: Found<number> | null;
  perThousand: Found<number> | null;
  videos: Found<number> | null;
  bonus: string;
  gifted: string;
  ads: Found<{ no: boolean; days: number | null; forever: boolean; paid: boolean; owns?: boolean }> | null;
  exclusive: Found<{ no: boolean; days: number | null; paid?: boolean }> | null;
  net: Found<{ days: number | null; upfront: number | null }> | null;
  due: Found<string> | null;
  raw: string;
  accounts: string;
  /** Lo que casi siempre sale solo en un contrato. */
  revisions: Found<number | null> | null;
  exit: string;
  cycle: Found<number> | null;
  fines: string[];
  alerts: string[];
};
/** Lo que Dailin corrige a mano manda sobre lo leído. */
export type Fix = { videos?: number; total?: number; perVideo?: number };
export type Offer = { text?: string; fix?: Fix; contact?: { name?: string; email?: string } };

const WORDS: Record<string, number> = { un: 1, una: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3, cuatro: 4, four: 4, cinco: 5, five: 5, seis: 6, six: 6, siete: 7, seven: 7, ocho: 8, eight: 8, diez: 10, ten: 10 };
const num = (s: string) => {
  const k = /k$/i.test(s);
  const n = Number(s.replace(/k$/i, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
  return k ? n * 1000 : n;
};
const AMOUNT = String.raw`(?:US|USD\s?)?\$\s?(\d[\d,.]*\d|\d)(k\b)?`;
const VIDEO = String.raw`(?:videos?|reels?|tiktoks?|clips?|v[ií]deos?)`;
const DAYS = String.raw`(\d+)\s*[- ]?(d[ií]as?|days?|semanas?|weeks?|mes(?:es)?|months?|a[ñn]os?|years?)`;
const toDays = (n: string, u: string) => Number(n) * (/^(sem|week)/i.test(u) ? 7 : /^(mes|month)/i.test(u) ? 30 : /^(a|y)/i.test(u) ? 365 : 1);
/** Renglones y frases, sin partir «$1.50» ni «1,000». */
export const linesOf = (t: string): string[] => t.split(/\n+|(?<=[.!?;])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"“•\-–])/).map((x) => x.replace(/^[\s•*\-–·]+/, '').trim()).filter(Boolean);
const isBonus = (l: string) => /\b(bonos?|bonus(?:es)?|incentiv\w+)\b/i.test(l);
const perViews = (l: string) => /(\bcpm\b|(?:por cada|per|cada)\s*(?:1[,.]?000|1k|mil)\b)/i.test(l);

export function readOffer(text: string, fix: Fix = {}): Terms {
  const ls = linesOf(text);
  const t: Terms = { total: null, perVideo: null, month: null, perThousand: null, videos: null, bonus: '', gifted: '', ads: null, exclusive: null, net: null, due: null, raw: '', accounts: '', revisions: null, exit: '', cycle: null, fines: [], alerts: [] };
  const hand = 'Lo corregiste tú';
  for (const l of ls) {
    const bonus = isBonus(l);
    if (bonus && !t.bonus) t.bonus = l;
    // Dinero
    if (!bonus) {
      const cpm = perViews(l) ? new RegExp(AMOUNT, 'i').exec(l) : null;
      if (cpm && !t.perThousand) t.perThousand = { value: num(cpm[1] + (cpm[2] ?? '')), said: l };
      const pv = new RegExp(`${AMOUNT}(?:\\s*(?:a|to|-|–)\\s*${AMOUNT})?\\s*(?:usd\\s*)?(?:por|per|\\/|each|cada|an?)\\s*(?:cada\\s*)?(?:approved\\s|aprobado\\s|ugc\\s)?${VIDEO}\\b`, 'i').exec(l);
      if (pv && !t.perVideo) t.perVideo = { value: [num(pv[1] + (pv[2] ?? '')), num((pv[3] ?? pv[1]) + (pv[3] ? pv[4] ?? '' : pv[2] ?? ''))], said: l };
      const mo = new RegExp(`${AMOUNT}\\s*(?:usd\\s*)?(?:al mes|por mes|mensual\\w*|(?:per|a|\\/)\\s*mo(?:nth)?\\b|monthly)`, 'i').exec(l);
      if (mo && !t.month) t.month = { value: num(mo[1] + (mo[2] ?? '')), said: l };
      if (!cpm && !mo && !t.total) {
        // El total: un monto en una frase de pago, que no sea el de cada video.
        const rest = pv ? l.replace(pv[0], ' ') : l;
        const m = new RegExp(AMOUNT, 'i').exec(rest);
        if (m && (pv ? /\(\s*(?:US|USD\s?)?\$/.test(rest) || /\btotal\b/i.test(rest) : /\b(pag\w*|pay\w*|fee|rate|tarifa|budget|presupuesto|total|flat|offer\w*|ofre\w*|compens\w*|honorarios|for|por)\b/i.test(l)) && !/\b(vale|worth|valued|valor|retail|gift card|envi[ea]|send us|deposit|m[ií]nimo de retiro|al llegar a|minimum payout)\b/i.test(l)) t.total = { value: num(m[1] + (m[2] ?? '')), said: l };
      }
    }
    // Cuántos videos. «2 videos al día» o el video de un pago no es el total del trabajo.
    if (!bonus) for (const m of l.matchAll(new RegExp(`(?:\\b(\\d+)|\\b(${Object.keys(WORDS).join('|')}))\\s*(?:x\\s*)?(?:[a-záéíóúñ-]+\\s){0,2}?${VIDEO}\\b(?=(.{0,14}))`, 'gi'))) {
      if (/^\s*(al d[ií]a|por d[ií]a|per day|a day|daily|diari)/i.test(m[3]) || /\$\s?[\d,.]*$/.test(l.slice(0, (m.index ?? 0) + (m[1]?.length ?? 0)))) continue;
      if (/\b(por|per|each|cada|m[aá]s|more|con)\s*$/i.test(l.slice(0, m.index)) && !m[1]) continue;
      const n = m[1] ? Number(m[1]) : WORDS[m[2].toLowerCase()];
      if (n > 0 && n < 400 && (!t.videos || (n > t.videos.value && m[1] && !/\b(siguen|continue|extra|adicional)/i.test(l)))) t.videos = { value: n, said: l };
    }
    if (!t.gifted && /\b(gifted|product (?:only|exchange)|in exchange for (?:free )?product|free product|producto gratis|a cambio de(?:l)? producto|canje|solo producto|no monetary)\b/i.test(l)) t.gifted = l;
    // Uso en anuncios
    if (/\b(paid (?:usage|ads?|advertis\w*|media|social)|usage rights|whitelist\w*|allowlist\w*|spark ads?|partnership ads?|boost(?:ed|ing)|derechos? de uso|anuncios?|pauta|publicidad pagada|in perpetuity|perpetu\w+|a perpetuidad|para siempre|full (?:ownership|rights)|all rights|work[- ]for[- ]hire|cesi[oó]n|(?:own|assigns?)\b.{0,60}\ball (?:right|deliverables|content|intellectual)\w*)\b/i.test(l)) {
      const d = new RegExp(DAYS, 'i').exec(l);
      const v = {
        no: /\b(no|sin|without|not|ning[uú]n)\s+(?:\w+\s){0,2}?(paid|usage|ads?|anuncios?|publicidad|pauta|derechos)/i.test(l) || /\b(?:shall|will|may|can)\s?not use\b.{0,60}\bpaid (?:ad|social|media)/i.test(l) || /\bno (?:usar[aá]n?|podr[aá]n?) .{0,50}(?:anuncios|publicidad)/i.test(l),
        days: d ? toDays(d[1], d[2]) : null,
        // El permiso para sus redes puede ser para siempre sin que lo sea el de anuncios.
        owns: !/licen[cs]e|\baccounts?\b/i.test(l) && /(work[- ]for[- ]hire|cesi[oó]n|full ownership|all rights|\bowns? all\b|\bassigns?\b.{0,60}\ball (?:right|intellectual)\w*)/i.test(l),
        forever: !(/\borganic|org[aá]nic/i.test(l) && !/paid ad|anuncio/i.test(l)) && /(perpetu|para siempre|forever|indefinid|unlimited|ilimitad|full (?:ownership|rights)|all rights|work[- ]for[- ]hire|cesi[oó]n|\bowns? all\b|\bassigns?\b.{0,60}\ball (?:right|intellectual)\w*)/i.test(l),
        paid: new RegExp(AMOUNT).test(l) && !/\b(no|without|sin)\s+(?:\w+\s)?(?:extra|additional|cost\w*)/i.test(l)
      };
      const old = t.ads?.value;
      // Si ya dice «sin anuncios», un permiso largo que no habla de anuncios no lo cambia (y al revés).
      const ADS = /\b(paid|ads?|advertis\w*|anuncios?|pauta|publicidad|spark|boost\w*|whitelist\w*)\b/i;
      if (old?.no && !v.no && !v.owns && !ADS.test(l)) { /* sigue siendo «sin anuncios» */ }
      else if (v.no && old && !old.no && !old.owns && !ADS.test(t.ads!.said)) t.ads = { value: v, said: l };
      else if (!old || (!old.forever && v.forever) || (!old.owns && v.owns) || (old.days === null && v.days !== null)) t.ads = { value: { ...v, paid: v.paid || Boolean(old?.paid) }, said: l };
      else if (v.paid) t.ads = { ...t.ads!, value: { ...old, paid: true } };
    }
    // «Non-exclusive license» habla del permiso, no de con quién puede trabajar.
    if ((/exclusiv/i.test(l) && !/exclusiv\w*\b.{0,80}\b(?:licen[cs]\w*|licencia|right to use)/i.test(l) || /\b(?:not|no)\b.{0,30}\b(?:work|create|promote|endorse|collaborat\w*|appear|trabaj\w*|promocion\w*|colabor\w*)\b.{0,60}\b(?:competitor|competing|competidor|competencia)/i.test(l)) && !/\b(exclusive (?:of|use|benefit)|exclusivity arrangement|exclusive (?:offer|content|access|deal|discount)|oferta exclusiva|contenido exclusivo)/i.test(l) && !t.exclusive) {
      const d = new RegExp(DAYS, 'i').exec(l);
      t.exclusive = { value: { no: /(non-?exclusiv|no (?:hay )?exclusiv|not exclusiv|sin exclusiv)/i.test(l), days: d ? toDays(d[1], d[2]) : null, paid: new RegExp(AMOUNT).test(l) }, said: l };
    }
    if (!t.revisions) {
      const m = new RegExp(`(?:\\b(\\d{1,2})|\\b(${Object.keys(WORDS).join('|')}))\\s*(?:\\(\\d+\\)\\s*)?(?:free\\s|included\\s)?(?:rounds? of\\s|rondas? de\\s)?(?:revisions?|revisi[oó]n(?:es)?|edits)\\b`, 'i').exec(l);
      if (m) t.revisions = { value: m[1] ? Number(m[1]) : WORDS[m[2].toLowerCase()], said: l };
      else if (/\b(unlimited (?:rounds? of )?(?:revisions?|edits)|(?:revisiones|cambios) ilimitad\w+|until (?:fully )?(?:approved|satisfied))\b/i.test(l)) t.revisions = { value: null, said: l };
    }
    if (!t.exit && /\b(?:either party|cualquiera de las partes)\b.{0,60}\b(?:end|terminate|terminar|cancelar)\b.{0,60}\b(?:at any time|with or without cause|days'? (?:written )?notice|en cualquier momento|d[ií]as de aviso)/i.test(l)) t.exit = l;
    if (t.fines.length < 3 && /\b(penalty|liquidated damages|multa|penalidad|penalizaci[oó]n)\b/i.test(l) && new RegExp(AMOUNT).test(l)) t.fines.push(l);
    // Cuándo pagan
    const net = /\b(unpaid|breach|terminat\w*|dispute|objection)\b/i.test(l) ? null : /\bnet[\s-]?(\d{1,3})\b/i.exec(l) ?? (/\b(pag\w*|pay\w*|cobr\w*|invoice|factura)\b/i.test(l) ? /(\d{1,3})\s*(?:business\s|calendar\s)?(?:days?|d[ií]as?)(?:\s\w+){0,2}\s(?:after|from|of|despu[eé]s|de(?:l)?|tras|following)/i.exec(l) : null);
    const up = /(\d{1,3})\s?%\s*(?:\w+\s){0,2}?(?:upfront|up front|in advance|deposit|por adelantado|adelanto|al (?:empezar|firmar)|on signing)/i.exec(l);
    // Cada cuánto pagan, si el contrato va por ciclos.
    if (!t.cycle && /\b(pay\w*|paid|pag\w*)\b/i.test(l) && !/\b(unpaid|breach|report|post\w* per)\b/i.test(l)) {
      const c = /\bevery (\d{1,2}) days\b|\bcada (\d{1,2}) d[ií]as\b/i.exec(l);
      const d = c ? Number(c[1] ?? c[2]) : /\b(weekly|every week|per week|cada semana|semanal\w*)\b/i.test(l) ? 7 : /\b(every two weeks|bi-?weekly|cada dos semanas|quincenal\w*)\b/i.test(l) ? 14 : /\b(each calendar month|every month|cada mes)\b/i.test(l) ? 30 : 0;
      if (d) t.cycle = { value: d, said: l };
    }
    if (net || up) t.net = { value: { days: net ? Number(net[1]) : t.net?.value.days ?? null, upfront: up ? Number(up[1]) : t.net?.value.upfront ?? null }, said: t.net?.said && !net ? `${t.net.said} ${l}` : l };
    // Fecha
    if (!t.due) {
      const m = /\b(?:due(?: date)?(?: by| on)?|deadline(?: is)?|no later than|live by|submit(?:ted)? by|deliver(?:ed)? by|desde el|a partir del|fecha l[ií]mite|entrega(?:r|s|do)?(?: antes)?(?: del?| el)?|antes del|para el)\s*:?\s*((?:\w+\s)?(?:\d{1,2}(?:st|nd|rd|th)?\s*(?:de\s*)?(?:ene|feb|mar|abr|apr|may|jun|jul|ago|aug|sep|oct|nov|dic|dec|jan)\w*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s*\d{1,2}(?:st|nd|rd|th)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?))/i.exec(l);
      if (m) t.due = { value: m[1].trim(), said: l };
    }
    if (!t.raw && /\b(raw (?:footage|files?|video)|material (?:en )?bruto|archivos originales|unedited)\b/i.test(l)) t.raw = l;
    if (!t.accounts && /\b(post(?:ed|ing|s)? (?:it |them )?(?:on|to) your|your (?:own )?(?:account|channel|profile|page)s?|cuentas? (?:nuevas?|propias?)|en tus? (?:cuentas?|redes|perfil)|new accounts?|publicad[oa]s? en|publicaciones)\b/i.test(l)) t.accounts = l;
    // Señales de estafa: casi siempre te piden dinero o sacarte de la plataforma.
    if (/\b(gift cards?|tarjetas? de regalo|cashier'?s? check|cheque|western union|crypto|bitcoin)\b/i.test(l) || /\b(pay|send|paga|env[ií]a|deposita)\w*\b.{0,40}\b(activation|registration|onboarding|processing|refundable|shipping|inscripci[oó]n|activaci[oó]n|registro|reembolsable|dep[oó]sito)\b/i.test(l)) t.alerts.push(l);
    else if (/\b(telegram|whats?app)\b/i.test(l) && /\b(contact|message|text|add|escr[ií]b\w*|cont[aá]cta\w*|continue|continuar)\b/i.test(l)) t.alerts.push(l);
  }
  if (fix.videos) t.videos = { value: fix.videos, said: hand };
  if (fix.perVideo) t.perVideo = { value: [fix.perVideo, fix.perVideo], said: hand };
  if (fix.total) t.total = { value: fix.total, said: hand };
  return t;
}
export const hasOffer = (t: Terms) => Boolean(t.total ?? t.perVideo ?? t.month ?? t.perThousand ?? t.gifted) || Boolean(t.ads ?? t.exclusive ?? t.net);

/** Lo que queda por cada video, sin contar bonos (no son seguros). */
export function eachVideo(t: Terms): [number, number] | null {
  if (t.perVideo) return t.perVideo.value;
  const all = t.total?.value ?? t.month?.value;
  const n = t.videos?.value;
  return all && n ? [all / n, all / n] : null;
}
/** Lo que pagan en total, si se puede saber. */
export const wholePay = (t: Terms): number | null => t.total?.value ?? t.month?.value ?? (t.perVideo && t.videos ? t.perVideo.value[0] * t.videos.value : null);

/** Precios de Dailin. `null` = todavía no lo ha decidido. */
export type Mine = { video: number | null; three: number | null };
export function mineOf(services: { name: string; base_rate: number | null; inputs?: { en?: string } | null }[]): Mine {
  const all = services.map((s) => ({ n: `${s.name} ${s.inputs?.en ?? ''}`.toLowerCase(), r: s.base_rate }));
  const get = (yes: RegExp, no = /^$/) => all.find((s) => yes.test(s.n) && !no.test(s.n))?.r ?? null;
  return {
    video: get(/\b1 (?:vertical )?(?:ugc )?video\b/, /guion|script|edici|editing|gancho|hook|versi/),
    three: get(/\b3 (?:ugc )?videos?\b/)
  };
}

export type Level = 'bien' | 'ojo' | 'alto' | 'falta';
export type Check = { key: string; label: string; value: string; level: Level; chip: string; note: string; said?: string; /** Lo que se le pide a la marca, listo para el correo. */ ask?: { es: string; en: string }; on?: boolean };
export const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const range = ([a, b]: [number, number]) => (a === b ? usd(Math.round(a * 100) / 100) : `${usd(a)} a ${usd(b)}`);

/** Lo que ella cobra por esos videos, sin extras. */
export const priceOf = (mine: Mine, n?: number): number | null => (!n || n > 60 || !mine.video ? null : n === 3 && mine.three ? mine.three : mine.video * n);
/** Lo leído del texto, en la misma forma que la revisión de un contrato. */
export function reviewOf(t: Terms): Review {
  const a = t.ads?.value;
  const x = t.exclusive?.value;
  return {
    ...(a ? { ads: { kind: a.no && !a.forever ? 'no' : 'si', forever: a.forever, days: a.days, paid: a.paid, owns: a.owns, said: t.ads!.said } } : {}),
    ...(x ? { exclusive: { kind: x.no ? 'no' : 'si', days: x.days, paid: x.paid, said: t.exclusive!.said } } : {}),
    ...(t.revisions ? { revisions: { n: t.revisions.value, said: t.revisions.said } } : {}),
    ...(t.raw ? { raw: { said: t.raw, paid: new RegExp(AMOUNT).test(t.raw) } } : {}),
    ...(t.net ? { pay: { days: t.net.value.days, upfront: t.net.value.upfront, said: t.net.said } } : t.cycle ? { pay: { days: t.cycle.value, text: `Cada ${t.cycle.value === 30 ? 'mes' : t.cycle.value === 7 ? 'semana' : `${t.cycle.value} días`}`, said: t.cycle.said } } : {}),
    ...(t.exit ? { exit: { text: 'Cualquiera de los dos puede terminarlo', ok: true, said: t.exit } } : {}),
    other: t.fines.map((said) => ({ what: 'Habla de una multa', hard: true, said }))
  };
}
/** El cotizador, ya lleno con lo que piden: videos, meses de anuncios y material sin editar. */
export function quoteUrl(opp: string, r: Review, n?: number): string {
  const q = new URLSearchParams({ opp });
  if (n) q.set('q', String(n));
  if (r.ads?.kind === 'si') q.set('m', String(r.ads.days && !r.ads.forever ? monthsFor(r.ads.days) : 3));
  if (r.raw) q.set('raw', '1');
  return `/centro/cotizar?${q}`;
}

export function checksOf(t: Terms, mine: Mine, rules: Rules = RULES): Check[] {
  const out: Check[] = [];
  if (t.alerts.length) out.push({ key: 'alerta', label: 'Señal de estafa', value: 'Léelo con cuidado', level: 'alto', chip: 'Alto', note: 'Una marca seria no te pide dinero, tarjetas de regalo ni cheques, y no te saca a otra app para pagarte. No envíes dinero ni datos.', said: t.alerts.join(' · ') });
  const each = eachVideo(t);
  const all = wholePay(t);
  const n = t.videos?.value;
  if (!all && !each) {
    if (t.perThousand) out.push({ key: 'pago', label: 'Pago', value: `${usd(t.perThousand.value)} por 1,000 vistas`, level: 'ojo', chip: 'Solo por vistas', note: `No hay pago fijo: con 10,000 vistas serían ${usd(t.perThousand.value * 10)}. Si el video no se ve, no cobras.`, said: t.perThousand.said, on: true, ask: { es: '¿Hay un pago base por video, además de lo que se paga por vistas?', en: 'Is there a base fee per video in addition to the pay per view?' } });
    else if (t.gifted) out.push({ key: 'pago', label: 'Pago', value: 'Solo producto', level: 'ojo', chip: 'Sin dinero', note: 'Te pagan con producto. Decide si te sirve como muestra para tu portafolio.', said: t.gifted, on: true, ask: { es: `¿Tienen presupuesto para una tarifa por video, además del producto?${mine.video ? ` Mi tarifa es de ${usd(mine.video)} por video.` : ''}`, en: `Do you have budget for a fee per video in addition to the product?${mine.video ? ` My rate is ${usd(mine.video)} per video.` : ''}` } });
    else out.push({ key: 'pago', label: 'Pago', value: 'No lo dice', level: 'falta', chip: 'Pregunta', note: 'Antes de hacer nada, pregunta cuánto pagan.', on: true, ask: { es: '¿Cuál es el presupuesto para esta colaboración?', en: 'What is the budget for this collaboration?' } });
  } else {
    const price = mine.three && n === 3 ? mine.three / 3 : mine.video;
    const low = each ? each[0] : null;
    const value = [all ? `${usd(all)}${t.month && !t.total ? ' al mes' : ''}` : '', each && (n ?? 2) > 1 ? `${range(each)} por video` : ''].filter(Boolean).join(' · ');
    const base = { key: 'pago', label: 'Pago', value, said: (t.total ?? t.month ?? t.perVideo)?.said };
    if (low === null) out.push({ ...base, level: 'falta', chip: 'Falta el número de videos', note: 'Sin saber cuántos videos son, no se puede comparar con tu precio.' });
    else if (price === null) out.push({ ...base, level: 'falta', chip: 'Pon tu precio', note: 'Escribe tu precio por video en Cobros › Precios y te digo si llega.' });
    else if (low >= price) out.push({ ...base, level: 'bien', chip: 'Llega a tu precio', note: `Tu precio es ${usd(Math.round(price))} por video.` });
    else out.push({ ...base, level: 'ojo', chip: 'Bajo tu precio', note: `Tu precio es ${usd(Math.round(price))} por video${n && n > 1 ? `. Por ${n} videos serían ${usd(Math.round(price * n))}` : ''}.${t.bonus ? ' El bono no cuenta: no es seguro.' : ''}`, on: false, ask: { es: `¿Hay espacio para subir la tarifa? Mi precio es de ${usd(Math.round(price))} por video.`, en: `Is there room to raise the rate? My price is ${usd(Math.round(price))} per video.` } });
  }
  if (t.bonus) out.push({ key: 'bono', label: 'Bono', value: 'Sí', level: 'bien', chip: 'Extra', note: 'Es un extra si el video se ve mucho. No lo cuentes como seguro.', said: t.bonus });
  out.push(n ? { key: 'videos', label: 'Trabajo', value: `${n} video${n > 1 ? 's' : ''}${t.month && !t.total ? ' al mes' : ''}`, level: n >= 15 ? 'ojo' : 'bien', chip: n >= 15 ? 'Es bastante' : 'Claro', note: n >= 15 ? 'Mira tu calendario antes de decir que sí.' : 'El número de videos está claro.', said: t.videos?.said }
    : { key: 'videos', label: 'Trabajo', value: 'No dice cuántos videos', level: 'falta', chip: 'Pregunta', note: 'El número tiene que quedar por escrito.', on: true, ask: { es: '¿Cuántos videos son en total y de qué duración?', en: 'How many videos are included in total, and how long should they be?' } });
  out.push(...judge(reviewOf(t), rules, priceOf(mine, n)));
  out.push(t.due ? { key: 'fecha', label: 'Fecha', value: t.due.value, level: 'bien', chip: 'Clara', note: 'Compárala con tu calendario antes de aceptar.', said: t.due.said } : { key: 'fecha', label: 'Fecha', value: 'No la dice', level: 'falta', chip: 'Pregunta', note: 'Sin fecha es difícil organizarte.', on: true, ask: { es: '¿Para qué fecha necesitan los videos?', en: 'When do you need the videos delivered?' } });
  if (t.accounts) out.push({ key: 'cuentas', label: 'Dónde se publica', value: 'En una cuenta tuya', level: 'ojo', chip: 'Más trabajo', note: 'Publicar, y a veces abrir una cuenta nueva, también toma tiempo.', said: t.accounts });
  return out;
}

/** Lo que piden, lo que no se puede y las menciones, con las palabras de la marca. */
export function briefOf(text: string): { todo: string[]; avoid: string[]; tags: string[] } {
  const ls = linesOf(text).filter((l) => l.length > 8 && l.length < 260 && !/^(hi|hello|hey|hola|dear|thanks|gracias|best|saludos|contacto:|tipo:|presupuesto:)/i.test(l));
  const avoid = ls.filter((l) => /\b(do not|don'?t|avoid|no (?:se )?(?:puede\w*|menciones|digas|uses|muestres)|evita\w*|prohibid\w*|never|nunca)\b/i.test(l));
  const todo = ls.filter((l) => !avoid.includes(l) && !isBonus(l) && !perViews(l) && !/\bnet[\s-]?\d/i.test(l) && /\b(videos?|reels?|tiktoks?|include|show|mention|film|record|post|publish|tag|link in bio|script|hook|language|seconds|vertical|muestra|mostrar|menciona\w*|nombra\w*|graba\w*|public\w*|incluye|usa|enlace|guion|gancho|idioma|en (?:español|inglés)|segundos|cuentas?)\b/i.test(l));
  const tags = [...new Set((text.match(/(^|\s)[#@][\p{L}\d_.]{2,}/gu) ?? []).map((x) => x.trim().replace(/\.$/, '')))].filter((x) => !/@(gmail|hotmail|yahoo|outlook|icloud)/i.test(x));
  return { todo: todo.slice(0, 10), avoid: avoid.slice(0, 6), tags: tags.slice(0, 12) };
}

export function contactOf(text: string): { name?: string; email?: string } {
  const email = /[\w.+-]+@[\w-]+\.[\w.-]*\w/.exec(text)?.[0];
  const name = /(?:contacto|from|de|contact)\s*:\s*([\p{L}][\p{L}' .-]{1,40}?)\s*(?:<|\n|$)/iu.exec(text)?.[1]?.trim();
  return { ...(name ? { name } : {}), ...(email ? { email } : {}) };
}
export const langOf = (text: string): 'es' | 'en' => ((text.match(/\b(the|and|you|your|for|with|we|our|will)\b/gi) ?? []).length > (text.match(/\b(el|la|los|que|de|para|con|tu|por|una?)\b/gi) ?? []).length ? 'en' : 'es');

/** El correo, con solo lo que Dailin dejó marcado. No lo envía. */
export function replyOf(asks: { es: string; en: string }[], lang: 'es' | 'en', brand: string, name = ''): { subject: string; greeting: string; body: string } {
  const list = asks.map((a) => `• ${a[lang]}`).join('\n');
  const who = name.split(' ')[0];
  if (lang === 'en') return {
    subject: `Re: ${brand} x ${me().brand}`, greeting: who ? `Hi ${who},` : `Hi ${brand} team,`,
    body: asks.length ? `Thank you for sending this over. I like the idea of working together, and I want to make sure we're on the same page before we start.\n\nCould you help me with ${asks.length > 1 ? 'a few details' : 'one detail'}?\n\n${list}\n\nOnce that's clear, I can confirm and get started. Thank you!` : 'Thank you for sending this over. Everything looks clear on my end. What would be the next step?'
  };
  return {
    subject: `Re: ${brand} x ${me().brand}`, greeting: who ? `Hola ${who}:` : `Hola, equipo de ${brand}:`,
    body: asks.length ? `Gracias por enviarme la propuesta. Me gusta la idea de trabajar juntos y quiero que todo quede claro antes de empezar.\n\n¿Me ayudan con ${asks.length > 1 ? 'estos detalles' : 'este detalle'}?\n\n${list}\n\nCon eso les confirmo y empiezo. ¡Gracias!` : 'Gracias por enviarme la propuesta. De mi parte está todo claro. ¿Cuál sería el siguiente paso?'
  };
}

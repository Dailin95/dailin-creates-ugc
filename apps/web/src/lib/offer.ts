/**
 * Lee la oferta de una marca (correo, mensaje o contrato pegado) y la compara con los precios de Dailin.
 * Reglas fijas en español e inglés: sin IA ni costo, y nada sale del dispositivo. Lo que el texto no dice se marca
 * como «No lo dice», nunca se adivina. Es una guía para decidir, no consejo legal.
 */
export type Found<T> = { value: T; /** La frase de la oferta de donde salió. */ said: string };
export type Terms = {
  total: Found<number> | null;
  perVideo: Found<[number, number]> | null;
  month: Found<number> | null;
  perThousand: Found<number> | null;
  videos: Found<number> | null;
  bonus: string;
  gifted: string;
  ads: Found<{ no: boolean; days: number | null; forever: boolean; paid: boolean }> | null;
  exclusive: Found<{ no: boolean; days: number | null }> | null;
  net: Found<{ days: number | null; upfront: number | null }> | null;
  due: Found<string> | null;
  raw: string;
  accounts: string;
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
  const t: Terms = { total: null, perVideo: null, month: null, perThousand: null, videos: null, bonus: '', gifted: '', ads: null, exclusive: null, net: null, due: null, raw: '', accounts: '', alerts: [] };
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
    if (/\b(paid (?:usage|ads?|media|social)|usage rights|whitelist\w*|allowlist\w*|spark ads?|partnership ads?|boost\w*|derechos? de uso|anuncios?|pauta|publicidad pagada|in perpetuity|perpetu\w+|a perpetuidad|para siempre|full (?:ownership|rights)|all rights|work[- ]for[- ]hire|cesi[oó]n)\b/i.test(l)) {
      const d = new RegExp(DAYS, 'i').exec(l);
      const v = {
        no: /\b(no|sin|without|not|ning[uú]n)\s+(?:\w+\s){0,2}?(paid|usage|ads?|anuncios?|publicidad|pauta|derechos)/i.test(l),
        days: d ? toDays(d[1], d[2]) : null,
        forever: /(perpetu|para siempre|forever|indefinid|unlimited|ilimitad|full (?:ownership|rights)|all rights|work[- ]for[- ]hire|cesi[oó]n)/i.test(l),
        paid: new RegExp(AMOUNT).test(l) && !/\b(no|without|sin)\s+(?:\w+\s)?(?:extra|additional|cost\w*)/i.test(l)
      };
      const old = t.ads?.value;
      if (!old || (!old.forever && v.forever) || (old.days === null && v.days !== null)) t.ads = { value: { ...v, paid: v.paid || Boolean(old?.paid) }, said: l };
      else if (v.paid) t.ads = { ...t.ads!, value: { ...old, paid: true } };
    }
    if (/exclusiv/i.test(l) && !/\b(exclusive (?:offer|content|access|deal|discount)|oferta exclusiva|contenido exclusivo)/i.test(l) && !t.exclusive) {
      const d = new RegExp(DAYS, 'i').exec(l);
      t.exclusive = { value: { no: /(non-?exclusiv|no (?:hay )?exclusiv|not exclusiv|sin exclusiv)/i.test(l), days: d ? toDays(d[1], d[2]) : null }, said: l };
    }
    // Cuándo pagan
    const net = /\bnet[\s-]?(\d{1,3})\b/i.exec(l) ?? (/\b(pag\w*|pay\w*|cobr\w*|invoice|factura)\b/i.test(l) ? /(\d{1,3})\s*(?:business\s|calendar\s)?(?:days?|d[ií]as?)(?:\s\w+){0,2}\s(?:after|from|of|despu[eé]s|de(?:l)?|tras|following)/i.exec(l) : null);
    const up = /(\d{1,3})\s?%\s*(?:\w+\s){0,2}?(?:upfront|up front|in advance|deposit|por adelantado|adelanto|al (?:empezar|firmar)|on signing)/i.exec(l);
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
export type Mine = { video: number | null; three: number | null; ads30: number | null };
export function mineOf(services: { name: string; base_rate: number | null; inputs?: { en?: string } | null }[]): Mine {
  const all = services.map((s) => ({ n: `${s.name} ${s.inputs?.en ?? ''}`.toLowerCase(), r: s.base_rate }));
  const get = (yes: RegExp, no = /^$/) => all.find((s) => yes.test(s.n) && !no.test(s.n))?.r ?? null;
  return {
    video: get(/\b1 (?:vertical )?(?:ugc )?video\b/, /guion|script|edici|editing|gancho|hook|versi/),
    three: get(/\b3 (?:ugc )?videos?\b/),
    ads30: get(/anuncios|paid ads|usage rights/)
  };
}

export type Level = 'bien' | 'ojo' | 'alto' | 'falta';
export type Check = { key: string; label: string; value: string; level: Level; chip: string; note: string; said?: string; /** Lo que se le pide a la marca, listo para el correo. */ ask?: { es: string; en: string }; on?: boolean };
export const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const range = ([a, b]: [number, number]) => (a === b ? usd(Math.round(a * 100) / 100) : `${usd(a)} a ${usd(b)}`);
const days = (n: number) => (n >= 365 && n % 365 === 0 ? `${n / 365} año${n > 365 ? 's' : ''}` : `${n} días`);

export function checksOf(t: Terms, mine: Mine): Check[] {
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
  const a = t.ads?.value;
  if (!a) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'No lo dice', level: 'falta', chip: 'Pregunta', note: 'Si van a usar tu video como anuncio, es otro permiso y suele cobrarse aparte.', on: true, ask: { es: '¿Usarán el video como anuncio pagado? Si es así, ¿por cuánto tiempo y en qué plataformas?', en: 'Will the video run as a paid ad? If so, for how long and on which platforms?' } });
  else if (a.no) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: 'No lo usarán en anuncios', level: 'bien', chip: 'Bien', note: 'Que quede igual en el contrato.', said: t.ads?.said });
  else {
    const value = a.forever ? 'Para siempre' : a.days ? days(a.days) : 'Sí, sin decir hasta cuándo';
    const fee = mine.ads30 ? { es: ` Mi tarifa es de ${usd(mine.ads30)} por 30 días.`, en: ` My rate is ${usd(mine.ads30)} per 30 days.` } : { es: '', en: '' };
    if (a.forever || (!a.days && !a.paid)) out.push({ key: 'anuncios', label: 'Uso en anuncios', value, level: 'alto', chip: 'Pide un límite', note: 'Podrían usar tu cara y tu video sin fecha de fin.', said: t.ads?.said, on: true, ask: { es: `¿Podemos limitar el uso en anuncios a 30 días, con opción de renovar?${fee.es}`, en: `Could we limit paid usage to 30 days, with the option to renew?${fee.en}` } });
    else if (!a.paid) out.push({ key: 'anuncios', label: 'Uso en anuncios', value: `${value}, sin pago aparte`, level: 'ojo', chip: 'Pide el pago', note: `Los anuncios son un permiso aparte.${mine.ads30 ? '' : ' Todavía no tienes precio para esto en Cobros › Precios.'}`, said: t.ads?.said, on: true, ask: { es: `El uso en anuncios lo cobro aparte de la creación del video.${fee.es || ' ¿Qué presupuesto tienen para eso?'}`, en: `I charge paid usage separately from creating the video.${fee.en || ' What budget do you have for it?'}` } });
    else out.push({ key: 'anuncios', label: 'Uso en anuncios', value: `${value}, con pago`, level: 'bien', chip: 'Bien', note: 'Tiene fecha y se paga aparte.', said: t.ads?.said });
  }
  const x = t.exclusive?.value;
  if (x && x.no) out.push({ key: 'exclusiva', label: 'Exclusividad', value: 'No hay', level: 'bien', chip: 'Bien', note: 'Puedes trabajar con marcas parecidas.', said: t.exclusive?.said });
  else if (x) out.push({ key: 'exclusiva', label: 'Exclusividad', value: x.days ? days(x.days) : 'Sí, sin decir hasta cuándo', level: x.days && x.days <= 30 ? 'ojo' : 'alto', chip: 'Pide menos', note: 'Mientras dure, no puedes trabajar con marcas parecidas.', said: t.exclusive?.said, on: true, ask: x.days && x.days <= 30 ? { es: '¿Podemos bajar la exclusividad a 14 días y dejar por escrito qué marcas cuentan como competencia?', en: 'Could we reduce exclusivity to 14 days and list which brands count as competitors?' } : { es: '¿Podemos limitar la exclusividad a 30 días y dejar por escrito qué marcas cuentan como competencia?', en: 'Could we limit exclusivity to 30 days and list which brands count as competitors?' } });
  const p = t.net?.value;
  if (!p) out.push({ key: 'cobro', label: 'Cuándo pagan', value: 'No lo dice', level: 'falta', chip: 'Pregunta', note: 'Pide la fecha y la forma de pago por escrito.', on: true, ask: { es: '¿Cuándo y cómo se hace el pago?', en: 'When and how is payment made?' } });
  else {
    const value = [p.upfront ? `${p.upfront} % al empezar` : '', p.days !== null ? `a los ${p.days} días` : ''].filter(Boolean).join(' · ');
    out.push((p.days ?? 0) > 30 && !p.upfront ? { key: 'cobro', label: 'Cuándo pagan', value, level: 'ojo', chip: 'Tarda', note: 'Vas a esperar más de un mes después de entregar.', said: t.net?.said, on: true, ask: { es: '¿Es posible recibir el 50 % al empezar y el resto al entregar?', en: 'Would it be possible to receive 50% upfront and the rest on delivery?' } } : { key: 'cobro', label: 'Cuándo pagan', value, level: 'bien', chip: 'Claro', note: 'Anota la fecha para no perderla.', said: t.net?.said });
  }
  out.push(t.due ? { key: 'fecha', label: 'Fecha', value: t.due.value, level: 'bien', chip: 'Clara', note: 'Compárala con tu calendario antes de aceptar.', said: t.due.said } : { key: 'fecha', label: 'Fecha', value: 'No la dice', level: 'falta', chip: 'Pregunta', note: 'Sin fecha es difícil organizarte.', on: true, ask: { es: '¿Para qué fecha necesitan los videos?', en: 'When do you need the videos delivered?' } });
  if (t.raw) out.push({ key: 'bruto', label: 'Material sin editar', value: 'Lo piden', level: 'ojo', chip: 'Se cobra aparte', note: 'Entregar tus tomas sin editar es un trabajo distinto.', said: t.raw, on: true, ask: { es: 'El material sin editar lo entrego como un servicio aparte. ¿Lo necesitan?', en: 'I provide raw footage as a separate service. Do you need it?' } });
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
    subject: `Re: ${brand} x Dailin Creates UGC`, greeting: who ? `Hi ${who},` : `Hi ${brand} team,`,
    body: asks.length ? `Thank you for sending this over. I like the idea of working together, and I want to make sure we're on the same page before we start.\n\nCould you help me with ${asks.length > 1 ? 'a few details' : 'one detail'}?\n\n${list}\n\nOnce that's clear, I can confirm and get started. Thank you!` : 'Thank you for sending this over. Everything looks clear on my end. What would be the next step?'
  };
  return {
    subject: `Re: ${brand} x Dailin Creates UGC`, greeting: who ? `Hola ${who}:` : `Hola, equipo de ${brand}:`,
    body: asks.length ? `Gracias por enviarme la propuesta. Me gusta la idea de trabajar juntos y quiero que todo quede claro antes de empezar.\n\n¿Me ayudan con ${asks.length > 1 ? 'estos detalles' : 'este detalle'}?\n\n${list}\n\nCon eso les confirmo y empiezo. ¡Gracias!` : 'Gracias por enviarme la propuesta. De mi parte está todo claro. ¿Cuál sería el siguiente paso?'
  };
}

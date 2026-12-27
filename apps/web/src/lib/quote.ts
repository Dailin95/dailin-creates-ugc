// Cotizador rápido: de unos toques salen los renglones de la cotización. Los precios vienen de «Servicios y precios».
import type { Item, Lang } from './docs';
import { EXTRAS, serviceName, unitName, usageName, type Service } from './services';

const cents = (n: number) => Math.round(n * 100) / 100;
/** El servicio de un solo video: «1 video…». */
export const singleOf = (xs: Service[]) => xs.find((s) => /^1\s+(v[ií]deo|vertical|ugc)/i.test(s.name.trim()));
/** Cuántos videos trae un paquete, o 0 si no es un paquete de videos. */
export const packSize = (s: Service) => { const n = Number(/^(?:paquete|pack|bundle)?\s*(?:de\s+)?(\d+)\s+v[ií]deos\b/i.exec(s.name.trim())?.[1] ?? 0); return n > 1 ? n : 0; };
/** Lo demás que ya tiene precio (fotos, guion…): se suma con un toque. */
export const othersOf = (xs: Service[]) => xs.filter((s) => s.base_rate && s.currency === 'USD' && s !== singleOf(xs) && !packSize(s) && !/derechos|material en bruto/i.test(s.name));

export type Pick = { qty: number; price: number; usage: boolean; usagePct: number; /** Meses de anuncios. El % es por cada 3. */ months: 3 | 6 | 12; raw: boolean; rawPct: number; others: string[] };

/** Videos: si no cambió el precio y tiene paquetes más baratos, los usa. */
export function videoLines(p: Pick, services: Service[], lang: Lang): Item[] {
  if (p.qty <= 0) return [];
  const one = singleOf(services);
  const name = one ? serviceName(one, lang) : lang === 'es' ? '1 video UGC vertical' : '1 vertical UGC video';
  const out: Item[] = [];
  let left = p.qty;
  if (one?.base_rate && one.currency === 'USD' && p.price === one.base_rate) {
    const packs = services.map((s) => ({ s, n: packSize(s) })).filter((x) => x.n && x.s.base_rate && x.s.currency === 'USD' && x.s.base_rate < x.n * p.price).sort((a, b) => b.n - a.n);
    for (const { s, n } of packs) {
      const k = Math.floor(left / n);
      if (k) { out.push({ desc: serviceName(s, lang), qty: k, price: s.base_rate! }); left -= k * n; }
    }
  }
  if (left) out.push({ desc: left > 1 ? unitName(name) : name, qty: left, price: p.price });
  return out;
}

export function quoteItems(p: Pick, services: Service[], lang: Lang): Item[] {
  const videos = videoLines(p, services, lang);
  const base = videos.reduce((s, i) => s + i.qty * i.price, 0);
  const pct = (on: boolean, n: number, label: string): Item[] => (on && base > 0 && n > 0 ? [{ desc: label, qty: 1, price: cents((base * n) / 100) }] : []);
  return [
    ...videos,
    ...pct(p.usage, (p.usagePct * p.months) / 3, usageName(p.months, lang)),
    ...pct(p.raw, p.rawPct, EXTRAS.raw[lang]),
    ...othersOf(services).filter((s) => p.others.includes(s.id)).map((s) => ({ desc: serviceName(s, lang), qty: 1, price: s.base_rate! }))
  ];
}

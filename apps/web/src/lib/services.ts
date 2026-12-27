// Mis servicios y lo que cobro (tabla rate_cards). Los usan Cobros, los documentos y Tarifas.
import type { Item, Lang } from './docs';
import { supabase } from './supabase';

export type Service = { id: string; name: string; base_rate: number | null; currency: string; inputs: { en?: string; order?: number } | null };

export async function loadServices(): Promise<Service[]> {
  const { data, error } = await supabase.from('rate_cards').select('id,name,base_rate,currency,inputs').order('created_at');
  if (error) throw new Error(error.message);
  return ((data ?? []) as Service[])
    .map((s) => ({ ...s, base_rate: s.base_rate === null ? null : Number(s.base_rate) }))
    .sort((a, b) => (a.inputs?.order ?? 999) - (b.inputs?.order ?? 999));
}

export const serviceName = (s: Service, lang: Lang) => (lang === 'en' && s.inputs?.en?.trim()) || s.name;

/** Suma un servicio a la factura: llena el primer renglón vacío, o sube la cantidad si ya estaba. */
export function addService(items: Item[], s: Service, lang: Lang, currency: string): Item[] {
  const desc = serviceName(s, lang);
  // Un precio en otra moneda no se copia: hay que escribirlo.
  const price = s.currency === currency ? s.base_rate ?? 0 : 0;
  const same = items.findIndex((i) => i.desc.trim() === desc);
  if (same >= 0) return items.map((i, k) => (k === same ? { ...i, qty: i.qty + 1 } : i));
  const empty = items.findIndex((i) => !i.desc.trim() && !i.price);
  const row = { desc, qty: 1, price };
  return empty >= 0 ? items.map((i, k) => (k === empty ? row : i)) : [...items, row];
}

/** «1 video UGC…» → «Video UGC…», para cuando van varios. */
export const unitName = (name: string) => { const t = name.trim().replace(/^1\s+/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
/** Extras del cotizador. */
export const EXTRAS = {
  raw: { es: 'Material en bruto', en: 'Raw footage' }
} as const;

export const usageName = (months: number, lang: Lang) => (lang === 'es' ? `Derechos de uso en anuncios por ${months} meses` : `Paid ads usage rights for ${months} months`);

/** Al cambiar el idioma de la factura, los servicios de la lista cambian de nombre. */
export const translateItems = (items: Item[], services: Service[], lang: Lang): Item[] =>
  items.map((i) => {
    const desc = i.desc.trim();
    if (!desc) return i;
    const ads = /^(?:Derechos de uso en anuncios por|Paid ads usage rights for) (\d+) (?:meses|months)$/.exec(desc);
    if (ads) return { ...i, desc: usageName(Number(ads[1]), lang) };
    const extra = Object.values(EXTRAS).find((x) => x.es === desc || x.en === desc);
    if (extra) return { ...i, desc: extra[lang] };
    const s = services.find((x) => [x.name, x.inputs?.en].includes(desc));
    if (s) return { ...i, desc: serviceName(s, lang) };
    const one = services.find((x) => [x.name, x.inputs?.en ?? ''].some((n) => /^1\s/.test(n) && unitName(n) === desc));
    return one ? { ...i, desc: unitName(serviceName(one, lang)) } : i;
  });

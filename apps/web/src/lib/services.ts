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

/** Al cambiar el idioma de la factura, los servicios de la lista cambian de nombre. */
export const translateItems = (items: Item[], services: Service[], lang: Lang): Item[] =>
  items.map((i) => {
    const s = services.find((x) => [x.name, x.inputs?.en].includes(i.desc.trim()) && i.desc.trim());
    return s ? { ...i, desc: serviceName(s, lang) } : i;
  });

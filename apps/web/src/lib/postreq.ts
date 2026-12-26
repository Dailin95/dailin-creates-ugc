// Cambios que Dailin pide para un post o un carrusel. Van en `resources` (etiqueta `cambio-post`) y el agente los hace en su próximo turno.
import { supabase } from './supabase';

const TAG = 'cambio-post';
export type Ask = { id: string; title: string; body: string };
const NAME = { post: 'Post', carousel: 'Carrusel' } as const;

/** Los que todavía no se han hecho: título de la pieza → pedido. */
export async function openAsks(): Promise<Ask[]> {
  const { data, error } = await supabase.from('resources').select('id,title,body,tags').contains('tags', [TAG]).order('created_at');
  if (error) throw new Error(error.message);
  return ((data ?? []) as (Ask & { tags: string[] })[]).filter((x) => x.tags?.includes(TAG) && !x.tags.includes('hecho')).map(({ id, title, body }) => ({ id, title, body }));
}
export async function askChange(title: string, part: 'post' | 'carousel', what: string): Promise<void> {
  const { error } = await supabase.from('resources').insert({ title, kind: 'note', body: `${NAME[part]}: ${what.trim()}`, tags: [TAG] });
  if (error) throw new Error(error.message);
}
export async function dropAsk(id: string): Promise<void> {
  const { error } = await supabase.from('resources').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Cuándo sale cada post y cada carrusel, según el calendario: título del reel → fecha. */
export type Dates = Map<string, { post?: string; carousel?: string }>;
export async function postDates(): Promise<Dates> {
  const { data } = await supabase.from('calendar_items').select('title,starts_at').eq('done', false).ilike('title', 'Publicar: %').order('starts_at');
  const out: Dates = new Map();
  for (const r of (data ?? []) as { title: string; starts_at: string }[]) {
    const m = /^Publicar:\s*(Post|Carrusel) · (.+)$/i.exec(r.title);
    if (!m) continue;
    const k = m[1].toLowerCase() === 'post' ? 'post' : 'carousel';
    const had = out.get(m[2].trim()) ?? {};
    out.set(m[2].trim(), { ...had, [k]: had[k] ?? r.starts_at });
  }
  return out;
}
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

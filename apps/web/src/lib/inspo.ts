/** Inspiraciones y ganchos guardados. Usan la tabla `resources` (solo texto y el enlace; el video nunca se guarda). */
import { supabase } from './supabase';

export type Inspo = { id: string; hook: string; url: string | null; views: number; avg: number; note: string; author: string; made: string; shown: string; said: string; caption: string };
type Row = { id: string; title: string; url: string | null; body: string | null; tags: string[] };
const num = (body: string, key: string) => Number(new RegExp(`^${key}: (\\d+)`, 'm').exec(body)?.[1] ?? 0);
const line = (body: string, key: string) => new RegExp(`^${key}: (.+)$`, 'm').exec(body)?.[1]?.trim() ?? '';
const one = (t: string, max: number) => t.replace(/\s+/g, ' ').trim().slice(0, max);

export async function listInspo(): Promise<Inspo[]> {
  const { data, error } = await supabase.from('resources').select('id,title,url,body,tags').contains('tags', ['inspiracion']).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('No pude cargar tus inspiraciones.');
  return ((data ?? []) as Row[]).map((r) => {
    const b = r.body ?? '';
    return { id: r.id, hook: r.title, url: r.url, views: num(b, 'Vistas'), avg: num(b, 'Promedio de la cuenta'), author: line(b, 'Cuenta'), made: line(b, 'Cómo está hecho'), shown: line(b, 'Texto en pantalla'), said: line(b, 'Lo que dice'), caption: line(b, 'Descripción'), note: /^Por qué funciona: ([\s\S]+)/m.exec(b)?.[1]?.trim() ?? '' };
  });
}
/** Se guarda solo texto, menos de 2 KB por inspiración. «Por qué funciona» va al final porque puede tener varios renglones. */
export async function addInspo(x: Omit<Inspo, 'id'>): Promise<void> {
  const body = [`Vistas: ${Math.round(x.views)}`, x.avg ? `Promedio de la cuenta: ${Math.round(x.avg)}` : '', x.author ? `Cuenta: ${one(x.author, 60)}` : '', x.made ? `Cómo está hecho: ${one(x.made, 240)}` : '', x.shown ? `Texto en pantalla: ${one(x.shown, 180)}` : '', x.said ? `Lo que dice: ${one(x.said, 700)}` : '', x.caption ? `Descripción: ${one(x.caption, 300)}` : '', x.note ? `Por qué funciona: ${x.note.slice(0, 400)}` : ''].filter(Boolean).join('\n');
  const { error } = await supabase.from('resources').insert({ title: x.hook, kind: 'link', url: x.url, body, tags: ['inspiracion'] });
  if (error) throw new Error('No se pudo guardar.');
}
export type Hook = { id: string; text: string; from: string; own: boolean };
export async function listHooks(): Promise<Hook[]> {
  const [mine, pieces] = await Promise.all([
    supabase.from('resources').select('id,title').contains('tags', ['gancho']).order('created_at', { ascending: false }).limit(300),
    supabase.from('studio_pieces').select('id,title,hook,hooks_alt').order('updated_at', { ascending: false }).limit(300)
  ]);
  if (mine.error || pieces.error) throw new Error('No pude cargar tus ganchos.');
  const out: Hook[] = ((mine.data ?? []) as { id: string; title: string }[]).map((r) => ({ id: r.id, text: r.title, from: 'Guardado por ti', own: true }));
  for (const p of (pieces.data ?? []) as { id: string; title: string; hook: string | null; hooks_alt: string | null }[])
    [p.hook ?? '', ...(p.hooks_alt ?? '').split('\n')].map((h) => h.replace(/^[-•\d.)\s]+(?=\D)/, '').trim()).filter((h) => h.length > 3).forEach((h, i) => out.push({ id: `${p.id}-${i}`, text: h, from: p.title, own: false }));
  const seen = new Set<string>();
  return out.filter((h) => {
    const k = h.text.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
export async function addHook(text: string): Promise<void> {
  const { error } = await supabase.from('resources').insert({ title: text, kind: 'note', tags: ['gancho'] });
  if (error) throw new Error('No se pudo guardar.');
}
export async function dropResource(id: string): Promise<void> {
  const { error } = await supabase.from('resources').delete().eq('id', id);
  if (error) throw new Error('No se pudo borrar.');
}
export type HookKind = 'pregunta' | 'numero' | 'error' | 'historia' | 'directo';
export const HOOK_KINDS: { id: HookKind; label: string }[] = [
  { id: 'pregunta', label: 'Preguntas' },
  { id: 'numero', label: 'Con número' },
  { id: 'error', label: 'Errores y «deja de»' },
  { id: 'historia', label: 'Historia tuya' },
  { id: 'directo', label: 'Directos' }
];
export function hookKind(t: string): HookKind {
  if (/[¿?]/.test(t)) return 'pregunta';
  if (/\b(error|errores|deja de|dejen de|no hagas|nunca|stop|evita)\b/i.test(t)) return 'error';
  if (/\d|\b(tres|cuatro|cinco|siete|diez)\b/i.test(t)) return 'numero';
  if (/\b(yo|mi|me|mis|cuando|pov|empecé|probé|hoy)\b/i.test(t)) return 'historia';
  return 'directo';
}
export async function askTeam(title: string): Promise<boolean> {
  const { error } = await supabase.from('agent_packages').insert({ title: title.slice(0, 200), status: 'requested' });
  return !error;
}

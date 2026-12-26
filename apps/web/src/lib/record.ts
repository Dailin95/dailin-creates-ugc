import { supabase } from './supabase';
import { findSlots } from './slots';
import { outfitFor } from './outfit';
import { parseScript, spokenText } from './scriptSections';
import { slug } from './clipmeta';
import { mySay } from './words';

export type Script = { id: string; idea_id: string | null; title: string; hook: string | null; body: string; cta: string | null; language: string | null; teleprompter_wpm: number };
export type Take = {
  id: string;
  title: string;
  hook: string | null;
  status: string;
  sort: number;
  script: Script | null;
  slots: string[];
  /** Tipo de toma: decide la ropa y el lugar. */
  tipo: string;
  minutes: number;
  /** Día de grabar en el plan, si lo tiene (aaaa-mm-dd). */
  day: string | null;
};

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const projectOf = (title: string) => slug(title) || 'grabacion';

/** Lo que se lee en el teleprompter: el gancho (si el guion no lo repite) y solo la parte hablada. */
export function promptText(s: { hook: string | null; body: string }): string {
  const say = spokenText(s.body);
  return mySay(s.hook && !say.startsWith(s.hook) ? `${s.hook}\n\n${say}` : say);
}

export function shotsOf(body: string): string[] {
  const t = parseScript(body).sections.find((x) => x.label === 'Tomas')?.text ?? '';
  return t
    .split('\n')
    .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean);
}
export const prepOf = (body: string) => parseScript(body).sections.find((x) => x.label === 'Preparación')?.text ?? '';

/** Cálculo aproximado: preparar la toma más unos 2 minutos por cada toma del guion. */
export const minutesFor = (body: string) => Math.max(10, Math.round((4 + 2 * Math.max(1, shotsOf(body).length)) / 5) * 5);

/** Piezas en Guion o Grabación (sin los episodios de la serie IA), en el orden en que conviene grabarlas. */
export async function loadTakes(): Promise<Take[]> {
  const [p, s, ai, pl] = await Promise.all([
    supabase.from('studio_pieces').select('id,series_id,title,hook,status,sort_order').in('status', ['script', 'shoot']).eq('on_hold', false).is('archived_at', null),
    supabase.from('scripts').select('id,idea_id,title,hook,body,cta,language,teleprompter_wpm').order('created_at', { ascending: false }),
    supabase.from('studio_series').select('id').eq('kind', 'ai_series'),
    supabase.from('calendar_items').select('piece_id,starts_at').eq('kind', 'shoot').eq('done', false).order('starts_at')
  ]);
  const bad = p.error ?? s.error ?? ai.error ?? pl.error;
  if (bad) throw new Error(bad.message);
  const aiIds = new Set((ai.data ?? []).map((x: { id: string }) => x.id));
  const scripts = (s.data ?? []) as Script[];
  const days = new Map<string, string>();
  for (const x of (pl.data ?? []) as { piece_id: string | null; starts_at: string }[]) if (x.piece_id && !days.has(x.piece_id)) days.set(x.piece_id, localDay(new Date(x.starts_at)));
  return ((p.data ?? []) as { id: string; series_id: string | null; title: string; hook: string | null; status: string; sort_order: number | null }[])
    .filter((x) => !(x.series_id && aiIds.has(x.series_id)))
    .map((x) => {
      const script = scripts.find((y) => y.title === x.title && y.body.trim()) ?? null;
      return {
        id: x.id,
        title: x.title,
        hook: x.hook,
        status: x.status,
        sort: x.sort_order ?? 0,
        script,
        slots: script ? findSlots(`${script.hook ?? ''}\n${script.body}`) : [],
        tipo: outfitFor(x.title).tipo,
        minutes: script ? minutesFor(script.body) : 15,
        day: days.get(x.id) ?? null
      };
    })
    .sort((a, b) => (a.day ?? '9').localeCompare(b.day ?? '9') || Number(b.status === 'shoot') - Number(a.status === 'shoot') || a.sort - b.sort);
}

export const isReady = (t: Take) => Boolean(t.script) && t.slots.length === 0;

/** Llena el tiempo con piezas del mismo tipo, máximo 5, y junta las del mismo idioma. */
export function pickFor(list: Take[], minutes: number): Take[] {
  const out: Take[] = [];
  let left = minutes;
  for (const t of list) {
    if (out.length === 5) break;
    if (t.minutes <= left || out.length === 0) {
      out.push(t);
      left -= t.minutes;
    }
  }
  const first = out[0]?.script?.language;
  return [...out.filter((t) => t.script?.language === first), ...out.filter((t) => t.script?.language !== first)];
}

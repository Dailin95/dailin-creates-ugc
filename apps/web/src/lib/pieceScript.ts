import { supabase } from './supabase';
import { findSlots } from './slots';

export type PieceLite = { id: string; title: string; hook: string | null; story: string | null; status: string; script?: string | null };

const fmt = (d: Date) => d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

// Suma la pieza a la próxima grabación agendada; si no hay ninguna, agenda una para mañana a las 6 p. m.
async function planShoot(title: string): Promise<string> {
  const { data: next } = await supabase
    .from('calendar_items')
    .select('id,title,notes,starts_at')
    .eq('kind', 'shoot')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at')
    .limit(1);
  const it = next?.[0] as { id: string; title: string; notes: string | null; starts_at: string } | undefined;
  if (it) {
    if (!(it.notes ?? '').includes(title)) {
      await supabase.from('calendar_items').update({ notes: `${it.notes ?? ''}\n+ ${title}`.trim() }).eq('id', it.id);
    }
    return `La sumé a la grabación del ${fmt(new Date(it.starts_at))}.`;
  }
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(18, 0, 0, 0);
  const end = new Date(start.getTime() + 3_600_000);
  await supabase.from('calendar_items').insert({ title: `Grabación: ${title}`, kind: 'shoot', starts_at: start.toISOString(), ends_at: end.toISOString() });
  return `Agendé la grabación para el ${fmt(start)} a las 6:00 p. m.`;
}

// Acepta una pieza: crea su guion (si no existe), la pasa a la etapa que toca y la agenda para grabar.
export async function pieceToScript(p: PieceLite): Promise<{ ok: boolean; msg: string }> {
  const { data: ex, error: e0 } = await supabase.from('scripts').select('id,body,hook').eq('title', p.title).limit(1);
  if (e0) return { ok: false, msg: e0.message };
  let body = (p.script ?? '').trim() || (p.story ?? '').trim() || (p.hook ?? '').trim() || p.title;
  let created = false;
  if (ex && ex.length > 0) {
    body = (ex[0] as { body: string }).body;
  } else {
    const { error } = await supabase.from('scripts').insert({ title: p.title, hook: p.hook, body, language: 'es' });
    if (error) return { ok: false, msg: error.message };
    created = true;
  }
  const slots = findSlots(`${p.hook ?? ''}\n${body}`);
  const hasFull = Boolean((p.script ?? '').trim()) || !created;
  const next = slots.length > 0 || !hasFull ? 'script' : 'shoot';
  if (p.status === 'idea' || (p.status === 'script' && next === 'shoot')) {
    await supabase.from('studio_pieces').update({ status: next }).eq('id', p.id);
  }
  const plan = await planShoot(p.title);
  const pend = slots.length > 0 ? ` Faltan por rellenar: ${slots.join(', ')}.` : !hasFull ? ' Solo tiene la estructura: termina de escribir el guion en Guiones.' : '';
  return { ok: true, msg: `${created ? 'Guion creado.' : 'Ya tenía guion.'} ${plan}${pend}` };
}

import { supabase } from './supabase';
import { findSlots } from './slots';
import { schedulePieces } from './schedule';

export type PieceLite = { id: string; title: string; hook: string | null; story: string | null; status: string; script?: string | null };

const fmt = (d: Date) => d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

// La pone en el próximo día de grabar con lugar, con su edición y su publicación.
async function planShoot(id: string): Promise<string> {
  try {
    const { data } = await supabase.from('calendar_items').select('starts_at').eq('piece_id', id).eq('kind', 'shoot').eq('done', false).gte('starts_at', new Date().toISOString()).limit(1);
    const has = data?.[0] as { starts_at: string } | undefined;
    if (has) return `Ya está en tu plan: se graba el ${fmt(new Date(has.starts_at))}.`;
    const slots = await schedulePieces([id]);
    const shoot = slots.find((s) => s.kind === 'shoot');
    const post = slots.find((s) => s.kind === 'post');
    if (shoot && post) return `Se graba el ${fmt(shoot.at)} y se publica el ${fmt(post.at)}.`;
    return post ? `Se publica el ${fmt(post.at)}.` : 'No le puse fecha.';
  } catch {
    return 'No pude ponerle fecha. Hazlo desde el Plan.';
  }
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
  const plan = await planShoot(p.id);
  const pend = slots.length > 0 ? ` Faltan por rellenar: ${slots.join(', ')}.` : !hasFull ? ' Solo tiene la estructura: termina de escribir el guion en Guiones.' : '';
  return { ok: true, msg: `${created ? 'Guion creado.' : 'Ya tenía guion.'} ${plan}${pend}` };
}

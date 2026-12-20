import { supabase } from './supabase';

export type PieceLite = { id: string; title: string; hook: string | null; story: string | null; status: string };

// Crea el guion de una pieza (si no existe) y la mueve a la etapa "script".
export async function pieceToScript(p: PieceLite): Promise<{ ok: boolean; msg: string }> {
  const { data: ex, error: e0 } = await supabase.from('scripts').select('id').eq('title', p.title).limit(1);
  if (e0) return { ok: false, msg: e0.message };
  if (ex && ex.length > 0) {
    if (p.status === 'idea') await supabase.from('studio_pieces').update({ status: 'script' }).eq('id', p.id);
    return { ok: true, msg: 'Ese guion ya existe en Guiones.' };
  }
  const body = (p.story ?? '').trim() || (p.hook ?? '').trim() || p.title;
  const { error } = await supabase.from('scripts').insert({ title: p.title, hook: p.hook, body, language: 'es' });
  if (error) return { ok: false, msg: error.message };
  if (p.status === 'idea') await supabase.from('studio_pieces').update({ status: 'script' }).eq('id', p.id);
  return { ok: true, msg: 'Guion creado con la estructura de la pieza. Termina de escribirlo en Guiones.' };
}

import { supabase } from './supabase';
import { schedulePieces } from './schedule';

const fmt = (d: Date) => d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

// Una pieza lista toma su fecha del plan. Si no tiene (o ya pasó), va al próximo día de publicar que esté libre.
export async function planPublish(id: string, title: string): Promise<string> {
  const { data, error } = await supabase.from('calendar_items').select('starts_at,piece_id,title').eq('kind', 'post').eq('done', false).gte('starts_at', new Date().toISOString());
  if (error) return `No pude agendarla: ${error.message}`;
  const has = ((data ?? []) as { starts_at: string; piece_id: string | null; title: string }[]).find((x) => x.piece_id === id || (!x.piece_id && x.title === `Publicar: ${title}`));
  if (has) return `Se publica el ${fmt(new Date(has.starts_at))}. Ya está en tu plan.`;
  try {
    const post = (await schedulePieces([id])).find((s) => s.kind === 'post');
    return post ? `Agendé la publicación para el ${fmt(post.at)}.` : 'No encontré la pieza para agendarla.';
  } catch (e) {
    return `No pude agendarla: ${e instanceof Error ? e.message : 'error'}`;
  }
}

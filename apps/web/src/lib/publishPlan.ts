import { supabase } from './supabase';

const fmt = (d: Date) => d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

// Agenda la publicación de una pieza lista: un día después de la última publicación agendada
// (o mañana si no hay ninguna), a las 12:00. Una publicación por día.
export async function planPublish(title: string): Promise<string> {
  const label = `Publicar: ${title}`;
  const { data: dup } = await supabase.from('calendar_items').select('id,starts_at').eq('kind', 'post').eq('title', label).limit(1);
  if (dup && dup.length > 0) return `Ya estaba agendada para el ${fmt(new Date((dup[0] as { starts_at: string }).starts_at))}.`;
  const { data: last } = await supabase
    .from('calendar_items')
    .select('starts_at')
    .eq('kind', 'post')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: false })
    .limit(1);
  const base = last?.[0] ? new Date((last[0] as { starts_at: string }).starts_at) : new Date();
  const when = new Date(base);
  when.setDate(when.getDate() + 1);
  when.setHours(12, 0, 0, 0);
  const { error } = await supabase.from('calendar_items').insert({ title: label, kind: 'post', starts_at: when.toISOString() });
  if (error) return `No pude agendarla: ${error.message}`;
  return `Agendé la publicación para el ${fmt(when)} a las 12:00 p. m.`;
}

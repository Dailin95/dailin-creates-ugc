/** Cuánto sabe tu equipo de ti, con datos reales: notas escritas, clips guardados y resultados anotados. */
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Part = { id: string; label: string; have: number; want: number; pct: number; to?: string };
export type Brain = { parts: Part[]; pct: number };
/** Sección de notas, nombre y cuántas notas hacen falta para tenerla completa. */
export const NOTE_PARTS: [string, string, number][] = [
  ['historia', 'Tus historias', 3],
  ['meta', 'Tus metas', 2],
  ['audiencia', 'A quién le hablas', 2],
  ['frase', 'Tu forma de hablar', 5],
  ['estrategia', 'Tu estrategia', 3],
  ['gusto', 'Lo que usas y te gusta', 5],
  ['edicion', 'Tu estilo de edición', 2],
  ['limite', 'Lo que no quieres', 2]
];
const part = (id: string, label: string, have: number, want: number, to?: string): Part => ({ id, label, have, want, to, pct: Math.min(100, Math.round((have / want) * 100)) });

export async function readBrain(): Promise<Brain | null> {
  const [notes, clips, res] = await Promise.all([
    supabase.from('brand_notes').select('section'),
    supabase.from('media_assets').select('id', { count: 'exact', head: true }).eq('is_final', false).is('archived_at', null),
    supabase.from('video_results').select('id', { count: 'exact', head: true })
  ]);
  if (notes.error) return null;
  const list = (notes.data ?? []) as { section: string }[];
  const parts = NOTE_PARTS.map(([id, label, want]) => part(id, label, list.filter((n) => n.section === id).length, want));
  parts.push(part('tomas', 'Tus tomas', clips.count ?? 0, 20, '/centro/biblioteca'), part('resultados', 'Lo que funciona', res.count ?? 0, 4, '/centro/resultados'));
  return { parts, pct: Math.round(parts.reduce((a, p) => a + p.pct, 0) / parts.length) };
}
const EVT = 'dc:brain';
export const brainChanged = () => window.dispatchEvent(new Event(EVT));
export function useBrain(): Brain | null {
  const [b, setB] = useState<Brain | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => void readBrain().then((x) => live && x && setB(x)).catch(() => undefined);
    load();
    window.addEventListener(EVT, load);
    return () => {
      live = false;
      window.removeEventListener(EVT, load);
    };
  }, []);
  return b;
}

// Qué es cada pieza: un reel (video), un post de una imagen o un carrusel. Sale del formato guardado en la pieza.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import { isCarousel } from './single';

export type PieceType = 'reel' | 'post' | 'carrusel' | 'slideshow';
export const TYPE_NAME: Record<PieceType, string> = { reel: 'Reel', post: 'Post', carrusel: 'Carrusel', slideshow: 'Slideshow' };

type Row = { id: string; title: string; format: string | null; status: string };
export function typeOf(p: { title: string; format: string | null }): PieceType {
  if (isCarousel(p) || /carrusel|carousel/i.test(p.format ?? '')) return 'carrusel';
  return /single post/i.test(p.format ?? '') ? 'post' : 'reel';
}
const bare = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, '').trim();

let byId = new Map<string, PieceType>();
let byTitle = new Map<string, PieceType>();
let rev = 0;
let at = 0;
let busy = false;
const subs = new Set<() => void>();
async function load() {
  if (busy || Date.now() - at < 60_000) return;
  busy = true;
  const { data, error } = await supabase.from('studio_pieces').select('id,title,format,status');
  busy = false;
  at = Date.now();
  if (error) return;
  const rows = (data ?? []) as Row[];
  byId = new Map(rows.map((r) => [r.id, typeOf(r)]));
  // Dos piezas con el mismo nombre: manda la que ya pasó de Idea.
  byTitle = new Map([...rows].sort((a, b) => Number(b.status === 'idea') - Number(a.status === 'idea')).map((r) => [r.title, typeOf(r)]));
  rev += 1;
  subs.forEach((f) => f());
}
const watch = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/** Devuelve cómo saber qué es algo, por su pieza o por su nombre. Lo que no es una pieza no lleva etiqueta. */
export function usePieceType(): (x: { id?: string | null; title: string }) => PieceType | null {
  useSyncExternalStore(watch, () => rev);
  useEffect(() => void load(), []);
  return ({ id, title }) => (id ? byId.get(id) : undefined) ?? byTitle.get(bare(title)) ?? (/slideshow/i.test(title) ? 'slideshow' : null);
}

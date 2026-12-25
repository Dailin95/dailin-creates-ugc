import { supabase } from './supabase';
import { calChanged } from './notices';

/** Archivar: la pieza sale de todas las listas y del calendario, pero guarda su etapa, sus fechas y sus textos (migración 0037). */
async function run(fn: 'archive_piece' | 'archive_event' | 'restore_piece', args: Record<string, string>): Promise<{ ok: boolean; at: string | null }> {
  const { data, error } = await supabase.rpc(fn, args);
  if (!error) calChanged();
  return { ok: !error, at: typeof data === 'string' ? data : null };
}
export const archivePiece = async (id: string) => (await run('archive_piece', { p_piece: id })).ok;
/** Desde el calendario: archiva la pieza de esa fecha, o la publicación suelta. */
export const archiveEvent = async (id: string) => (await run('archive_event', { p_event: id })).ok;
export const restorePiece = (id: string) => run('restore_piece', { p_piece: id });

export const ARCHIVED = 'Archivada. La encuentras en Series y piezas › Archivo.';
export const NOT_ARCHIVED = 'No se pudo archivar. Revisa tu conexión y prueba otra vez.';

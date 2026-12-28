/**
 * Revisar los posts del mes. La respuesta de Dailin vive en las notas del post, en una línea propia, igual que «Trial reel: sí»:
 * «Revisión: aprobado» o «Cambios: lo que pidió». Así el equipo la lee en `calendar_items.notes` y no hace falta otra tabla.
 */
import type { PostItem } from '../components/PostSheet';
import { isTrial } from './planmes';

export type Review = 'por' | 'cambios' | 'ok';
export const REVIEW_NAME: Record<Review, string> = { por: 'Por revisar', cambios: 'Pediste cambios', ok: 'Aprobado' };
const OK = 'Revisión: aprobado';
const ASK = 'Cambios: ';
const lines = (n: string | null) => (n ?? '').split('\n');
const mine = (l: string) => l.trim() === OK || l.trim().startsWith(ASK.trim());

export const changesOf = (notes: string | null) => lines(notes).find((l) => l.trim().startsWith(ASK.trim()))?.trim().slice(ASK.trim().length).trim() ?? '';
export const reviewOf = (p: Pick<PostItem, 'notes' | 'done'>): Review => (p.done || lines(p.notes).some((l) => l.trim() === OK) ? 'ok' : changesOf(p.notes) ? 'cambios' : 'por');
/** Guarda la respuesta sin tocar lo demás que digan las notas. */
export function setReview(notes: string | null, r: Review, ask = ''): string | null {
  const rest = lines(notes).filter((l) => !mine(l)).join('\n').trim();
  const line = r === 'ok' ? OK : r === 'cambios' ? `${ASK}${ask.replace(/\s+/g, ' ').trim()}` : '';
  return [rest, line].filter(Boolean).join('\n') || null;
}
/** Las notas para leer: sin las líneas que usa la app. */
export const plainNotes = (notes: string | null) => lines(notes).filter((l) => !mine(l) && !l.trim().startsWith('Trial reel: sí')).join('\n').trim();

/** Lo que sale en tu perfil. Un trial no sale hasta que lo compartes, y lo de marcas u otras cuentas tampoco es de este perfil. */
export const own = (p: PostItem) => !p.campaign_id && !p.account_id;
export const inProfile = (p: PostItem) => own(p) && !isTrial(p.notes);

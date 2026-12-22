// Une cada proyecto de la Biblioteca con su pieza (ganchos, guion y caption), aunque los clips vengan de Drive.
import { supabase } from './supabase';
import { slug } from './clipmeta';
import { spokenText } from './scriptSections';

export type LinkPiece = { id: string; title: string; hook: string | null; hooks_alt: string | null; cover_text: string | null; script: string | null; project_name: string | null; status: string };
export const PIECE_COLS = 'id,title,hook,hooks_alt,cover_text,script,project_name,status';

/** La pieza del proyecto: la conectada a mano o la que se llama igual (las sesiones de grabación usan el título). */
export function pieceFor(project: string, pieces: LinkPiece[]): LinkPiece | undefined {
  if (!project) return undefined;
  return pieces.find((p) => p.project_name === project) ?? pieces.find((p) => slug(p.title) === slug(project));
}

export function hooksOf(p: LinkPiece | undefined): string[] {
  if (!p) return [];
  const alt = (p.hooks_alt ?? '').split('\n').map((x) => x.replace(/^[-•\d.\s]+/, '').trim()).filter(Boolean);
  return Array.from(new Set([p.hook?.trim() ?? '', ...alt])).filter(Boolean);
}

/** Frases del guion para poner en pantalla sobre tomas sin voz. */
export function scriptLines(p: LinkPiece | undefined, scriptBody?: string | null): string[] {
  const raw = spokenText(scriptBody ?? p?.script ?? '');
  return raw
    .split(/\n+|(?<=[.!?…])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 1 && !/^(GUION|TOMAS|EDICIÓN|PREPARACIÓN)/i.test(x));
}

export async function linkPiece(pieceId: string, project: string): Promise<void> {
  await supabase.from('studio_pieces').update({ project_name: null }).eq('project_name', project).neq('id', pieceId);
  const { error } = await supabase.from('studio_pieces').update({ project_name: project }).eq('id', pieceId);
  if (error) throw new Error(error.message);
}

export async function createPieceFor(project: string): Promise<LinkPiece> {
  const { data, error } = await supabase.from('studio_pieces').insert({ title: project, project_name: project, status: 'edit' }).select(PIECE_COLS).single();
  if (error) throw new Error(error.message);
  return data as LinkPiece;
}

/** Cambia el nombre del proyecto en sus clips y en la pieza conectada. */
export async function renameProject(from: string, to: string): Promise<void> {
  const { error } = await supabase.from('media_assets').update({ project_name: to }).eq('project_name', from);
  if (error) throw new Error(error.message);
  await supabase.from('studio_pieces').update({ project_name: to }).eq('project_name', from);
  // Los montajes guardados siguen al proyecto con su nombre nuevo.
  const { data } = await supabase.from('video_projects').select('id,timeline').eq('timeline->>project', from);
  for (const r of (data ?? []) as { id: string; timeline: Record<string, unknown> }[]) await supabase.from('video_projects').update({ timeline: { ...r.timeline, project: to } }).eq('id', r.id);
}

/** Lo que hace falta para ver cada post del mes: su pieza, su guion y las fechas de grabar y editar. */
import type { PostItem } from '../components/PostSheet';
import { companion } from './piecetype';
import { scenesOf, parseScript, sideOf } from './scriptSections';
import { supabase } from './supabase';

type Piece = { id: string; title: string; hook: string | null; story: string | null; cover_text: string | null; status: string; notes: string | null; script_id: string | null; final_asset_id: string | null };
type Script = { id: string; hook: string | null; body: string | null };
export type Turn = { id: string; piece_id: string | null; title: string; kind: string; starts_at: string; done: boolean };
export type Extra = { pieces: Piece[]; scripts: Map<string, Script>; thumbs: Map<string, string>; turns: Turn[]; before: PostItem[] };

const some = (x: (string | null | undefined)[]) => [...new Set(x.filter((v): v is string => Boolean(v)))];
export async function loadExtra(posts: PostItem[], month: string, cols: string): Promise<Extra> {
  const [y, n] = month.split('-').map(Number);
  const from = new Date(y, n - 1, 1).toISOString();
  const to = new Date(y, n, 1).toISOString();
  const now = new Date().toISOString();
  const [p, t, b] = await Promise.all([
    supabase.from('studio_pieces').select('id,title,hook,story,cover_text,status,notes,script_id,final_asset_id'),
    supabase.from('calendar_items').select('id,piece_id,title,kind,starts_at,done').in('kind', ['shoot', 'edit']).gte('starts_at', new Date(y, n - 2, 1).toISOString()).lt('starts_at', to).order('starts_at'),
    supabase.from('calendar_items').select(cols).eq('kind', 'post').lt('starts_at', from).order('starts_at', { ascending: false }).limit(24)
  ]);
  const bad = p.error ?? t.error ?? b.error;
  if (bad) throw new Error(bad.message);
  const pieces = (p.data ?? []) as Piece[];
  // Antes de este mes solo cuenta lo publicado y lo que todavía va a salir.
  const before = ((b.data ?? []) as unknown as PostItem[]).filter((x) => x.kind === 'post' && x.starts_at < from && (x.done || x.starts_at >= now));
  const used = [...posts, ...before].map((x) => pieceOf(pieces, x)).filter((x): x is Piece => Boolean(x));
  const [sid, aid] = [some(used.map((x) => x.script_id)), some(used.map((x) => x.final_asset_id))];
  const none = Promise.resolve({ data: [], error: null });
  const [s, a] = await Promise.all([
    sid.length ? supabase.from('scripts').select('id,hook,body').in('id', sid) : none,
    aid.length ? supabase.from('media_assets').select('id,thumbnail').in('id', aid) : none
  ]);
  if (s.error ?? a.error) throw new Error('extra');
  return {
    pieces, before,
    scripts: new Map(((s.data ?? []) as Script[]).map((x) => [x.id, x])),
    thumbs: new Map(((a.data ?? []) as { id: string; thumbnail: string | null }[]).filter((x) => x.thumbnail).map((x) => [x.id, x.thumbnail as string])),
    turns: ((t.data ?? []) as Turn[]).filter((x) => x.kind === 'shoot' || x.kind === 'edit')
  };
}
const bare = (t: string) => t.replace(/^Publicar:\s*/i, '');
/** Su pieza, o la del reel al que acompaña. */
export function pieceOf(pieces: Piece[], p: PostItem): Piece | undefined {
  const c = companion(p.title);
  return pieces.find((x) => x.id === p.piece_id) ?? pieces.find((x) => x.title === (c?.of ?? bare(p.title)));
}
export type Look = { title: string; text: string; thumb: string; hook: string; story: string; reel: string; status: string; missing: string; slides: string[]; shots: string[]; shoot?: Turn; edit?: Turn };
export function lookOf(x: Extra | null, p: PostItem): Look {
  const title = bare(p.title);
  const c = companion(p.title);
  const pc = x ? pieceOf(x.pieces, p) : undefined;
  const sc = pc?.script_id ? x?.scripts.get(pc.script_id) : undefined;
  const side = sc?.body ? sideOf(sc.body) : undefined;
  const slides = c?.type === 'carrusel' ? side?.carousel ?? [] : [];
  const tomas = sc?.body ? parseScript(sc.body).sections.find((s) => s.label === 'Tomas')?.text ?? '' : '';
  const shots = c ? [] : tomas ? tomas.split('\n').map((l) => l.replace(/^\s*(\d+[.)]|[-•])\s*/, '').trim()).filter(Boolean) : scenesOf(sc?.body ?? '').map((s) => `${s.label}: ${s.text}`);
  const clean = (t: string) => { const x = t.replace(/\[|\]/g, '').trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
  const text = clean(c ? (c.type === 'carrusel' ? slides[0] : side?.post) || c.of : pc?.cover_text || title.replace(/^(Carrusel|Post)(\s·|:)\s*/i, ''));
  const turn = (k: string) => (c ? undefined : x?.turns.find((t) => t.kind === k && Boolean(pc) && t.piece_id === pc?.id));
  return {
    title, text, slides, shots, thumb: (!c && pc?.final_asset_id && x?.thumbs.get(pc.final_asset_id)) || '',
    hook: c ? '' : sc?.hook ?? pc?.hook ?? '', story: c ? '' : pc?.story ?? '', reel: c?.of ?? '', status: c ? '' : pc?.status ?? '',
    missing: c ? '' : /(?:^|\n)\s*Falta[n]?:\s*(.+)/i.exec(pc?.notes ?? '')?.[1] ?? '', shoot: turn('shoot'), edit: turn('edit')
  };
}

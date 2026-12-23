/** Un post entero para el editor: portada, post, carrusel, historias y su texto, vengan de donde vengan.
 *  Id de una pieza: paquete del video. `mano`: el que armas en 1 video → 6 piezas. `semana:<id>`: carrusel de la semana. */
import { supabase } from './supabase';
import { loadBrand, type Doc } from './design';
import { buildMine, changePack, firstPhotos, pushImages, readPack, settle, sourceOf, withReel, writePack, type Part } from './paquete';
import { downCloud, dropCloud, listCloud, listStickers, upCloud } from './cloudfiles';
import { syncManera } from './manera';
import { findSlots } from './slots';
import type { Pieces } from './repurpose';

export type Cap = keyof Pieces['captions'];
export type Bundle = { id: string; title: string; parts: Partial<Record<Part, Doc>>; captions: Partial<Record<Cap, string>>; /** Las fotos de su video o de su marca. */ frames?: string[] };
export const MANO = 'mano';
export const MANO_KEY = 'dc_repurpose_v1';
const WEEK = 'semana';
const weekId = (id: string) => (id.startsWith(`${WEEK}:`) ? id.slice(WEEK.length + 1) : '');

type Mano = { src?: { title?: string }; frames?: string[]; pieces?: Pieces | null };
const mano = (): Mano | null => {
  try {
    return JSON.parse(localStorage.getItem(MANO_KEY) ?? 'null') as Mano | null;
  } catch {
    return null;
  }
};
const setMano = (fn: (p: Pieces) => Pieces) => {
  const m = mano();
  if (m?.pieces) localStorage.setItem(MANO_KEY, JSON.stringify({ ...m, pieces: fn(m.pieces) }));
};
let line: Promise<unknown> = Promise.resolve();
type Week = { doc: Doc; files: string[] };
const readWeek = async (id: string): Promise<Week | null> => {
  const b = await downCloud(`${WEEK}/${id}.json`);
  try {
    return b ? (JSON.parse(await b.text()) as Week) : null;
  } catch {
    return null;
  }
};
/** Los carruseles de la semana que ya cambiaste, por id. */
export async function weekEdits(ids: string[]): Promise<Record<string, Doc>> {
  await settle();
  await line;
  const have = new Set((await listCloud(WEEK)).map((f) => f.name));
  const out: Record<string, Doc> = {};
  await Promise.all(ids.filter((id) => have.has(`${id}.json`)).map(async (id) => {
    const w = await readWeek(id);
    if (w?.doc?.slides?.length) out[id] = w.doc;
  }));
  return out;
}
/** Cambia el texto de un carrusel de la semana ya editado. Devuelve si cambió algo. */
export async function editWeek(id: string, fn: (d: Doc) => Doc): Promise<boolean> {
  let hit = false;
  const job = line.then(async () => {
    const w = await readWeek(id);
    if (!w) return;
    const doc = fn(w.doc);
    if (doc === w.doc) return;
    await upCloud(`${WEEK}/${id}.json`, new Blob([JSON.stringify({ ...w, doc })], { type: 'application/json' }));
    hit = true;
  });
  line = job.catch(() => undefined);
  await job;
  return hit;
}
export async function dropWeek(id: string): Promise<void> {
  const w = await readWeek(id);
  if (!w) return;
  for (const f of w.files) await dropCloud(`diseno/${f}`).catch(() => undefined);
  await dropCloud(`${WEEK}/${id}.json`).catch(() => undefined);
}

export async function readBundle(id: string): Promise<Bundle | null> {
  if (id === MANO) {
    const m = mano();
    return m?.pieces ? { id, title: m.src?.title ?? '', parts: { reel: m.pieces.reel, post: m.pieces.post, carousel: m.pieces.carousel, stories: m.pieces.stories }, captions: m.pieces.captions, frames: m.frames } : null;
  }
  if (weekId(id)) return null; // un solo carrusel: no hay más partes
  await settle();
  const p = await readPack(id);
  return p ? { id, title: p.title, parts: { reel: p.pieces.reel, post: p.pieces.post, carousel: p.pieces.carousel, stories: p.pieces.stories, clips: p.pieces.clips }, captions: p.pieces.captions, frames: p.frames } : null;
}
/** Guarda una parte (y se acuerda de que la cambiaste tú). */
export async function savePart(id: string, part: Part, d: Doc): Promise<void> {
  const doc: Doc = { ...d, from: undefined, cur: 0, touched: true };
  if (id === MANO) return setMano((p) => ({ ...p, [part]: doc }));
  const w = weekId(id);
  if (!w) return changePack(id, (p) => ({ ...p, touched: true, pieces: { ...p.pieces, [part]: doc } }));
  const job = line.then(async () => {
    const files = await pushImages([doc], [], (await readWeek(w))?.files ?? []);
    await upCloud(`${WEEK}/${w}.json`, new Blob([JSON.stringify({ doc, files })], { type: 'application/json' }));
  });
  line = job.catch(() => undefined);
  return job;
}
export async function saveCaption(id: string, k: Cap, v: string): Promise<void> {
  if (id === MANO) return setMano((p) => ({ ...p, captions: { ...p.captions, [k]: v } }));
  if (!weekId(id)) await changePack(id, (p) => ({ ...p, touched: true, pieces: { ...p.pieces, captions: { ...p.pieces.captions, [k]: v } } }));
}
/** A dónde vuelve el botón de salir. */
export const backTo = (id: string) => (id === MANO || weekId(id) ? '/centro/reutilizar' : `/centro/reutilizar?p=${id}`);

/** El post entero de una pieza: el que ya tiene o uno nuevo desde su guion. Sin guion devuelve null. */
export async function bundleOf(piece: { id: string; title: string; hook: string | null; script: string | null }, coverText: string): Promise<Bundle | null> {
  const now = await readBundle(piece.id);
  if (now) return now;
  const { data } = await supabase.from('scripts').select('hook,body,cta,language').eq('title', piece.title).order('created_at', { ascending: false }).limit(1);
  const sc = (data ?? [])[0] as { hook: string | null; body: string; cta: string | null; language: string | null } | undefined;
  const src = sourceOf(piece.title, sc?.hook ?? piece.hook, sc?.body ?? piece.script ?? '', sc?.cta ?? null);
  if (src.body.length < 40 || findSlots([src.hook, src.body, src.cta, src.caption].join('\n')).length) return null;
  await Promise.allSettled([listStickers(), syncManera('carousel'), syncManera('cover')]);
  const make = (hook: string) => buildMine({ ...src, hook }, loadBrand(), [], sc?.language ?? 'es');
  const pieces = make(src.hook);
  if (coverText) pieces.reel = make(coverText).reel;
  const pack = await firstPhotos(withReel({ id: piece.id, title: piece.title, at: Date.now(), src: coverText ? { ...src, hook: coverText } : src, frames: [], pieces, opened: true, touched: false, files: [] }, sc?.body ?? piece.script ?? ''), sc?.language ?? 'es');
  const made = await writePack({ ...pack, src, touched: Boolean(coverText) });
  return { id: piece.id, title: piece.title, parts: { reel: made.pieces.reel, post: made.pieces.post, carousel: made.pieces.carousel, stories: made.pieces.stories, clips: made.pieces.clips }, captions: made.pieces.captions, frames: made.frames };
}

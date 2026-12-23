// Paquete automático: cuando un video queda grabado, salen solos su portada, post, carrusel, 3 historias y captions.
// Todo sale de su guion. Vive en tu espacio privado (`assets/<uid>/paquetes/<pieza>.json`), sin tabla nueva.
import { supabase } from './supabase';
import { cached, ensureDrive } from './clipcache';
import { brandOf, brandSet, isPub, turn, withNote } from './brandphotos';
import { driveConnected } from './drive';
import { framesOf } from './thumbs';
import { slug, isLowRes } from './clipmeta';
import { findSlots } from './slots';
import { spokenText } from './scriptSections';
import { loadBrand, isPaper, isSticker, photoOf, swapPhoto, type Brand, type Doc } from './design';
import { buildAll, type Pieces, type Source } from './repurpose';
import { autoCarousel, dressUp, fromManera, maneraOf, oneSticker, syncManera } from './manera';
import { downCloud, dropCloud, fetchFile, fitImage, knownStickers, listCloud, listStickers, moveCloud, upCloud } from './cloudfiles';
import { putFile } from './mediastore';

export type Part = 'reel' | 'post' | 'carousel' | 'stories';
export type Pack = { id: string; title: string; at: number; src: Source; frames: string[]; pieces: Pieces; opened: boolean; touched: boolean; files: string[] };
export type PackRow = { id: string; title: string; status: string; state: 'listo' | 'guion' | 'espacios' | 'creando'; fresh: boolean; photos: boolean; slots: string[]; scriptId: string | null };

/** Avisa que un video quedó grabado. */
export const recorded = () => {
  window.dispatchEvent(new Event('dc:grabado'));
};
const changed = () => {
  window.dispatchEvent(new Event('dc:paquetes'));
};

// ---------- Leer el guion ----------
type ScriptRow = { id: string; title: string; hook: string | null; body: string; cta: string | null; language: string | null };
const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** El cierre de un guion puede traer «Caption: …» y «CTA: …» juntos: aquí se separan. */
export function readCta(raw: string | null): { cta: string; caption: string } {
  const t = (raw ?? '').trim();
  if (!/^(caption|cta)\s*:/im.test(t)) return { cta: t, caption: '' };
  const get = (k: string) => new RegExp(`^${k}\\s*:\\s*([\\s\\S]*?)(?=^(?:caption|cta)\\s*:|$(?![\\s\\S]))`, 'im').exec(t)?.[1].trim() ?? '';
  return { cta: get('cta'), caption: get('caption') };
}
export function sourceOf(title: string, hook: string | null, body: string, rawCta: string | null): Source {
  const { cta, caption } = readCta(rawCta);
  let said = spokenText(body).trim();
  // Si el cierre ya está dicho al final del guion, no se repite como punto.
  if (cta && flat(said).endsWith(flat(cta))) {
    const i = said.toLowerCase().lastIndexOf(cta.toLowerCase());
    if (i > 0) said = said.slice(0, i).trim();
  }
  return { title, hook: (hook ?? '').trim(), body: said, cta, caption };
}

// ---------- Crear las piezas ----------
const EN: Record<string, string> = {
  'Mira el video completo': 'Watch the full video', 'Desliza →': 'Swipe →', 'Sígueme para más': 'Follow for more', 'Nota para ti': 'A note for you',
  'Video nuevo': 'New video', 'Míralo en mi perfil ↓': 'Watch it on my profile ↓', 'Tip rápido': 'Quick tip', '¿Tú qué harías?': 'What would you do?', 'Responde en la caja ↓': 'Answer in the box ↓',
  'Guárdalo para cuando lo necesites.': 'Save it for later.'
};
const EN_LOW = new Map(Object.entries(EN).flatMap(([k, v]) => [[k, v], [`[ ${k.toLowerCase()} ]`, `[ ${v.toLowerCase()} ]`]]));
const toEnglish = (d: Doc): Doc => ({ ...d, slides: d.slides.map((s) => ({ ...s, script: EN_LOW.get(s.script ?? '') ?? s.script, layers: s.layers.map((l) => (l.type === 'text' ? { ...l, text: EN_LOW.get(l.text) ?? l.text } : l)) })) });

/** Si tu molde no llevaba ninguna foto, al menos la primera imagen enseña la del video. */
const seen = (d: Doc, frame: string | undefined, b: Brand): Doc => (!frame || d.slides.some((s) => photoOf(s) || isPaper(s.bg)) ? d : { ...d, slides: d.slides.map((s, i) => (i ? s : swapPhoto(s, frame, b))) });
/** Las 6 piezas con tu manera de editar: el carrusel siempre; la portada, si tu molde es del mismo tamaño. */
export function buildMine(src: Source, b: Brand, frames: string[], lang = 'es'): Pieces {
  const list = knownStickers();
  let p = buildAll(src, b, frames);
  if (lang === 'en') p = { ...p, reel: toEnglish(p.reel), post: toEnglish(p.post), carousel: toEnglish(p.carousel), stories: toEnglish(p.stories), captions: { ...p.captions, carousel: p.captions.carousel.replace(/Desliza para ver los (\d+) puntos/, 'Swipe to see all $1 points') } };
  const script = p.carousel.slides.map((s) => s.script ?? '').join('\n\n');
  const cover = maneraOf('cover')?.doc;
  const all = `${src.title} ${src.hook}`;
  const used = new Set<string>();
  const each = (d: Doc): Doc => ({ ...d, slides: d.slides.map((s) => oneSticker(s, d.size, list, used, all)) });
  return {
    ...p,
    carousel: maneraOf('carousel') ? seen(autoCarousel(script, b, turn(frames, 2), list) ?? p.carousel, turn(frames, 2)[0], b) : dressUp(p.carousel, list),
    reel: cover?.size === '916' ? seen(fromManera(cover, [p.reel.slides[0].script ?? src.hook], frames, list), frames[0], b) : each(p.reel),
    post: each(p.post),
    stories: each(p.stories)
  };
}

// ---------- Guardar y leer ----------
const DIR = 'paquetes';
const DONE = `${DIR}/hechos`;
const mem = new Map<string, { stamp: string; pack: Pack }>();
export async function readPack(id: string): Promise<Pack | null> {
  const b = await downCloud(`${DIR}/${id}.json`);
  if (!b) return null;
  try {
    return JSON.parse(await b.text()) as Pack;
  } catch {
    return null;
  }
}
/** Sube las imágenes que usan esos diseños y aún no están en tu nube (achicadas). Devuelve la lista al día. */
export async function pushImages(docs: Doc[], extra: string[], had: string[]): Promise<string[]> {
  const ids = new Set<string>(extra);
  for (const d of docs)
    for (const s of d.slides) {
      if (s.bg.kind === 'img' && s.bg.fileId && !isPaper(s.bg)) ids.add(s.bg.fileId);
      for (const l of s.layers) if (l.type === 'img' && l.fileId && !isSticker(l.fileId)) ids.add(l.fileId);
    }
  const files = new Set(had);
  for (const id of ids) {
    if (files.has(id) || isPub(id)) continue;
    const f = await fetchFile(id);
    if (!f) continue;
    await upCloud(`diseno/${id}`, await fitImage(f.blob, 1350, true));
    files.add(id);
  }
  return [...files];
}
export async function writePack(p: Pack): Promise<Pack> {
  const next = { ...p, files: await pushImages([p.pieces.reel, p.pieces.post, p.pieces.carousel, p.pieces.stories], p.frames, p.files) };
  await upCloud(`${DIR}/${p.id}.json`, new Blob([JSON.stringify(next)], { type: 'application/json' }));
  mem.delete(p.id);
  return next;
}
// Los cambios de un mismo paquete van en fila, para que uno no borre al otro.
let line: Promise<unknown> = Promise.resolve();
export function changePack(id: string, fn: (p: Pack) => Pack): Promise<void> {
  const job = line.then(async () => {
    const p = await readPack(id);
    if (p) await writePack(fn(p));
  });
  line = job.catch(() => undefined);
  return job.then(() => changed());
}
/** Espera a que terminen de guardarse los cambios en camino, para no leer algo viejo. */
export const settle = () => line;

/** Ya lo usaste: se quita de la lista y se borran sus fotos de la nube (las de tu manera se quedan). */
export async function finishPack(id: string): Promise<void> {
  const p = await readPack(id);
  await moveCloud(`${DIR}/${id}.json`, `${DONE}/${id}.json`);
  mem.delete(id);
  const keep = JSON.stringify([maneraOf('cover'), maneraOf('carousel')]);
  for (const f of p?.files ?? []) if (!keep.includes(f)) await dropCloud(`diseno/${f}`).catch(() => undefined);
  changed();
}

// ---------- Qué videos tienen paquete ----------
type Piece = { id: string; title: string; hook: string | null; script: string | null; status: string; project_name: string | null; final_asset_id?: string | null };
type Work = { piece: Piece; sc: ScriptRow | undefined; src: Source; slots: string[]; pack: Pack | null; lang: string };

async function loadWork(): Promise<Work[]> {
  const [pcs, ai, scs, now, done] = await Promise.all([
    supabase.from('studio_pieces').select('id,title,hook,script,status,project_name,series_id').order('updated_at', { ascending: false }),
    supabase.from('studio_series').select('id').eq('kind', 'ai_series'),
    supabase.from('scripts').select('id,title,hook,body,cta,language').order('created_at', { ascending: false }),
    listCloud(DIR), listCloud(DONE)
  ]);
  const bad = pcs.error ?? ai.error ?? scs.error;
  if (bad) throw new Error(bad.message);
  const aiIds = new Set((ai.data ?? []).map((x: { id: string }) => x.id));
  const gone = new Set(done.map((f) => f.name));
  const stamps = new Map(now.map((f) => [f.name, f.stamp]));
  const scripts = (scs.data ?? []) as ScriptRow[];
  const out: Work[] = [];
  for (const p of (pcs.data ?? []) as (Piece & { series_id: string | null })[]) {
    const f = `${p.id}.json`;
    const stamp = stamps.get(f);
    // La serie IA no se graba, y lo ya publicado no estrena paquete.
    // Sin grabar solo salen los posts que ya abriste desde Publicaciones.
    if (!stamp && !['edit', 'ready', 'published'].includes(p.status)) continue;
    if ((p.series_id && aiIds.has(p.series_id)) || gone.has(f) || (!stamp && p.status === 'published')) continue;
    let pack: Pack | null = null;
    if (stamp) {
      const m = mem.get(p.id);
      pack = m?.stamp === stamp ? m.pack : await readPack(p.id);
      if (pack) mem.set(p.id, { stamp, pack });
      else continue; // no se pudo leer ahora: mejor no pisarlo
    }
    const sc = scripts.find((s) => s.title === p.title);
    const src = sourceOf(p.title, sc?.hook ?? p.hook, sc?.body ?? p.script ?? '', sc?.cta ?? null);
    out.push({ piece: p, sc, src, pack, slots: findSlots([src.hook, src.body, src.cta, src.caption].join('\n')), lang: sc?.language ?? 'es' });
  }
  return out;
}
const needs = (w: Work): PackRow['state'] => (w.pack ? 'listo' : w.src.body.length < 40 ? 'guion' : w.slots.length ? 'espacios' : 'creando');
export async function listPacks(): Promise<PackRow[]> {
  return (await loadWork()).map((w) => ({ id: w.piece.id, title: w.piece.title, status: w.piece.status, state: needs(w), fresh: Boolean(w.pack && !w.pack.opened), photos: Boolean(w.pack?.frames.length), slots: w.slots, scriptId: w.sc?.id ?? null }));
}
/** Guarda lo que dices en el video como su guion; con eso el paquete se crea solo. */
export async function writeSaid(title: string, scriptId: string | null, said: string): Promise<void> {
  const body = `GUION\n${said.trim()}`;
  const { error } = scriptId ? await supabase.from('scripts').update({ body }).eq('id', scriptId) : await supabase.from('scripts').insert({ title, body, language: 'es' });
  if (error) throw new Error(error.message);
  recorded();
}

// ---------- Fotos del propio video ----------
type ClipRow = { drive_file_id: string | null; project_name: string | null; notes: string | null; width: number | null; height: number | null; duration_seconds: number | null };
/** Por qué no hubo fotos: no hay video conectado, Drive está apagado o el video no se pudo leer. */
export type NoPhotos = 'nada' | 'drive' | 'leer';
/** Fotos de su marca, empezando en un lugar distinto para cada post de la serie. */
async function brandPhotos(title: string): Promise<string[]> {
  const set = brandSet(title);
  if (!set.length) return [];
  const { data } = await supabase.from('studio_pieces').select('title').ilike('title', `${brandOf(title)} · %`).order('created_at').order('title');
  return turn(set, Math.max(0, ((data ?? []) as { title: string }[]).findIndex((x) => x.title === title)));
}
async function photosFor(p: Piece, real: boolean): Promise<string[] | NoPhotos> {
  const own = real ? [] : await brandPhotos(p.title);
  const cols = 'drive_file_id,project_name,notes,width,height,duration_seconds';
  const [{ data }, fin] = await Promise.all([
    supabase.from('media_assets').select(cols).eq('kind', 'video').eq('is_final', false).is('archived_at', null).not('drive_file_id', 'is', null).limit(1000),
    p.final_asset_id ? supabase.from('media_assets').select(cols).eq('id', p.final_asset_id).maybeSingle() : null
  ]);
  const final = fin?.data as ClipRow | null | undefined;
  // El proyecto del video terminado manda: la conexión de la pieza puede haber quedado en otro.
  const project = final?.project_name || p.project_name;
  const mine = (c: ClipRow) => c.notes === `Guion: ${p.title}` || (project ? c.project_name === project : slug(c.project_name ?? '') === slug(p.title));
  // «Referencias» son videos de otras creadoras: nunca van de fondo.
  const all = ((data ?? []) as ClipRow[]).filter((c) => !/^referencias?$/i.test((c.project_name ?? '').trim()) && mine(c));
  const good = all.filter((c) => !isLowRes(c));
  const pool = good.length ? good : all;
  const n = Math.min(5, pool.length);
  const clips = Array.from({ length: n }, (_, i) => pool[Math.floor((i * pool.length) / n)]);
  // Repartidas: de clips distintos si los hay; si no, de varios momentos del mismo o del video terminado.
  const plan: (readonly [ClipRow, number[]])[] = n >= 3 ? clips.map((c) => [c, [0.45]] as const) : n === 2 ? [[clips[0], [0.3, 0.7]], [clips[1], [0.3, 0.7]]] : n === 1 ? [[clips[0], [0.15, 0.35, 0.55, 0.8]]] : [];
  const end = final?.drive_file_id ? ([final, [0.1, 0.3, 0.5, 0.7, 0.88]] as [ClipRow, number[]]) : null;
  if (!plan.length && !end) return own.length ? own : 'nada';
  const first = plan[0]?.[0] ?? final;
  if (!driveConnected() && !(await cached(first!.drive_file_id!))) {
    try {
      await ensureDrive(false);
    } catch {
      return own.length ? own : 'drive';
    }
  }
  const ids: string[] = [];
  const shoot = async (c: ClipRow, at: number[]) => {
    const shots = await Promise.race([framesOf(c.drive_file_id!, at, 1080).catch(() => []), new Promise<Blob[]>((r) => setTimeout(() => r([]), 60_000))]);
    for (const s of shots) ids.push((await putFile('img', `${p.title} · foto ${ids.length + 1}`, s)).id);
  };
  for (const [c, at] of plan) await shoot(c, at);
  if (!ids.length && end) await shoot(end[0], end[1]);
  return ids.length ? ids : own.length ? own : 'leer';
}
/** Las piezas con esas fotos: las que no tocaste se arman otra vez; en las tuyas no cambia nada. */
function dress(p: Pack, frames: string[], lang = 'es'): Pieces {
  const now = buildMine(p.src, loadBrand(), frames, lang);
  const keep = (a: Doc, b: Doc) => (a.touched ? a : b);
  const caps = p.touched ? p.pieces.captions : now.captions;
  const note = frames.some(isPub) ? (t: string) => withNote(t, lang) : (t: string) => t;
  return { reel: keep(p.pieces.reel, now.reel), post: keep(p.pieces.post, now.post), carousel: keep(p.pieces.carousel, now.carousel), stories: keep(p.pieces.stories, now.stories), captions: { reel: note(caps.reel), post: note(caps.post), carousel: note(caps.carousel) } };
}
/** Un paquete nuevo de una marca de la serie ya nace con sus fotos: son livianas y no abren ningún video. */
export async function firstPhotos(p: Pack, lang = 'es'): Promise<Pack> {
  const frames = await brandPhotos(p.title).catch(() => []);
  return frames.length ? { ...p, frames, pieces: dress(p, frames, lang) } : p;
}

// ---------- El trabajo de fondo ----------
let running: Promise<Pack[]> | null = null;
/** Crea los paquetes que falten, sin fotos: abrir videos 4K de fondo puede cerrar la app en un iPhone. Devuelve los nuevos. */
export function makePacks(paused: () => boolean = () => false): Promise<Pack[]> {
  running ??= (async () => {
    const work = await loadWork();
    const todo = work.filter((w) => needs(w) === 'creando');
    const made: Pack[] = [];
    if (!todo.length) return made;
    await Promise.allSettled([listStickers(), syncManera('carousel'), syncManera('cover')]);
    for (const w of todo) {
      if (paused()) break;
      const frames: string[] = [];
      const src = w.pack?.src ?? w.src;
      const pack: Pack = { id: w.piece.id, title: w.piece.title, at: Date.now(), src, frames, pieces: buildMine(src, loadBrand(), frames, w.lang), opened: w.pack?.opened ?? false, touched: false, files: w.pack?.files ?? [] };
      if (w.pack) {
        const now = await readPack(w.piece.id);
        if (!now || now.touched) continue; // lo cambiaste mientras tanto: no se toca
      }
      const saved = await writePack(await firstPhotos(pack, w.lang));
      if (!w.pack) made.push(saved);
      changed();
    }
    return made;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Pone fotos en un paquete. Con la pantalla abierta: leer un video 4K pesa. `real`: solo las de su video, no las de su marca. Devuelve cuántas o por qué no pudo. */
export async function addPhotos(id: string, real = false): Promise<number | NoPhotos> {
  const { data } = await supabase.from('studio_pieces').select('id,title,hook,script,status,project_name,series_id,final_asset_id').eq('id', id).maybeSingle();
  if (!data) return 'nada';
  const piece = data as Piece;
  const frames = await photosFor(piece, real);
  if (typeof frames === 'string') return frames;
  const { data: sc } = await supabase.from('scripts').select('language').eq('title', piece.title).order('created_at', { ascending: false }).limit(1);
  const lang = (sc as { language: string | null }[] | null)?.[0]?.language ?? 'es';
  await changePack(id, (x) => ({ ...x, frames, pieces: dress(x, frames, lang) }));
  return frames.length;
}

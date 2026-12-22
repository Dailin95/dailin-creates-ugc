// Paquete automático: cuando un video queda grabado, salen solos su portada, post, carrusel, 3 historias y captions.
// Todo sale de su guion. Vive en tu espacio privado (`assets/<uid>/paquetes/<pieza>.json`), sin tabla nueva.
import { supabase } from './supabase';
import { cached, ensureDrive } from './clipcache';
import { driveConnected } from './drive';
import { framesOf } from './thumbs';
import { slug, isLowRes } from './clipmeta';
import { findSlots } from './slots';
import { spokenText } from './scriptSections';
import { loadBrand, isPaper, isSticker, type Brand, type Doc } from './design';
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
    carousel: maneraOf('carousel') ? (autoCarousel(script, b, frames, list) ?? p.carousel) : dressUp(p.carousel, list),
    reel: cover?.size === '916' ? fromManera(cover, [p.reel.slides[0].script ?? src.hook], frames, list) : each(p.reel),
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
    if (files.has(id)) continue;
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
type Piece = { id: string; title: string; hook: string | null; script: string | null; status: string; project_name: string | null };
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
async function photosFor(p: Piece): Promise<string[]> {
  const { data } = await supabase.from('media_assets').select('drive_file_id,project_name,notes,width,height,duration_seconds').eq('kind', 'video').eq('is_final', false).is('archived_at', null).not('drive_file_id', 'is', null).limit(1000);
  const all = ((data ?? []) as ClipRow[]).filter((c) => c.notes === `Guion: ${p.title}` || (p.project_name ? c.project_name === p.project_name : slug(c.project_name ?? '') === slug(p.title)));
  const good = all.filter((c) => !isLowRes(c));
  const clips = (good.length ? good : all).slice(0, 12);
  if (!clips.length) return [];
  if (!driveConnected() && !(await cached(clips[0].drive_file_id!))) {
    try {
      await ensureDrive(false);
    } catch {
      return []; // Drive sin conectar: las fotos se ponen cuando vuelva
    }
  }
  // Repartidas: de tres clips distintos si los hay; si no, de tres momentos del mismo.
  const step = Math.max(1, Math.floor(clips.length / 3));
  const plan = clips.length >= 3 ? [clips[0], clips[step], clips[step * 2]].map((c) => [c, [0.45]] as const) : clips.length === 2 ? [[clips[0], [0.3, 0.7]] as const, [clips[1], [0.5]] as const] : [[clips[0], [0.2, 0.5, 0.8]] as const];
  const ids: string[] = [];
  for (const [c, at] of plan) {
    const shots = await Promise.race([framesOf(c.drive_file_id!, [...at], 1080).catch(() => []), new Promise<Blob[]>((r) => setTimeout(() => r([]), 60_000))]);
    for (const s of shots) ids.push((await putFile('img', `${p.title} · foto ${ids.length + 1}`, s)).id);
  }
  return ids;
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
      const saved = await writePack(pack);
      if (!w.pack) made.push(saved);
      changed();
    }
    return made;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Pone fotos de tu video en un paquete. Solo cuando tú lo pides, con la pantalla abierta. */
export async function addPhotos(id: string): Promise<number> {
  const { data } = await supabase.from('studio_pieces').select('id,title,hook,script,status,project_name,series_id').eq('id', id).maybeSingle();
  if (!data) return 0;
  const frames = await photosFor(data as Piece);
  if (!frames.length) return 0;
  await changePack(id, (x) => ({ ...x, frames, pieces: x.touched ? x.pieces : buildMine(x.src, loadBrand(), frames) }));
  changed();
  return frames.length;
}

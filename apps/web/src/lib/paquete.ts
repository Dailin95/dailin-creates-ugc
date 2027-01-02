// Paquete automático: cuando un video queda grabado, salen solos su portada, post, carrusel, 3 historias y captions.
// Todo sale de su guion. Vive en tu espacio privado (`assets/<uid>/paquetes/<pieza>.json`), sin tabla nueva.
import { SALE } from './edicion';
import { supabase } from './supabase';
import { cached, ensureDrive, inPool } from './clipcache';
import { animNote, clipsFor, isAnimNote, planReel, type Scene, type Who } from './reel';
import { saveClipToDrive } from './ingest';
import { brandPics, needOf } from './needs';
import { slideVideo } from './slidevideo';
import { brandOf, brandSet, isPub, turn, withNote } from './brandphotos';
import { driveConnected } from './drive';
import { framesOf } from './thumbs';
import { slug, isLowRes } from './clipmeta';
import { findSlots } from './slots';
import { sideOf, spokenText } from './scriptSections';
import { loadBrand, isPaper, isSticker, photoOf, swapPhoto, withLook, type Brand, type Doc, type ImgCache, type Look } from './design';
import { buildAll, buildColor, putCell, carouselFromScript, type Pieces, type Source } from './repurpose';
import { bestLook, oldLook } from './estudio';
import { signed } from './firma';
import { preloadFonts } from './substyle';
import { autoCarousel, dressUp, fromManera, maneraAuto, oneSticker, syncManera, textured } from './manera';
import { sceneFor, topicsOf } from './topics';
import { downCloud, dropCloud, fetchFile, fitImage, isFondo, knownFondos, knownStickers, listCloud, listFondos, listStickers, moveCloud, syncTopics, upCloud } from './cloudfiles';
import { putFile } from './mediastore';

export type Part = 'reel' | 'post' | 'carousel' | 'stories' | 'clips';
export type Pack = { id: string; title: string; at: number; src: Source; frames: string[]; pieces: Pieces; opened: boolean; touched: boolean; files: string[]; /** El reel toma por toma. */ scenes?: Scene[]; /** Ya lleva tu rosa y tu estrella. */ firma?: boolean; /** Ya pasó a «Tú y la cursiva». */ cur?: boolean; /** Ya pasó a «Limpio», el rebrand. */ lim?: boolean; /** Ya pasó a «Feed concept». */ feed?: boolean; /** Ya no lleva casas de relleno. */ nh?: boolean; /** Su propio estilo. */ look?: Look; /** El estilo de su carrusel. */ car?: Look; /** Ya se armó con las fotos de su marca. */ own?: boolean; /** Ya lleva los fondos y stickers de su tema. */ theme?: boolean; /** Post de tech: ya estrenó la pantalla de iPhone. */ scr?: boolean; /** Sus tomas animadas ya llevan la edición nueva. */ cine?: boolean; /** Lo que ella ya aprobó. */ ok?: { post?: boolean; carousel?: boolean }; /** Guion con el que se armó: si cambia y no lo tocaste, se arma otra vez. */ from?: string };
export type PackRow = { id: string; title: string; status: string; state: 'listo' | 'guion' | 'espacios' | 'creando'; fresh: boolean; photos: boolean; slots: string[]; scriptId: string | null; /** Trae post y carrusel propios. */ side: boolean; ok?: Pack['ok']; post?: Doc; carousel?: Doc };

/** Guardaste un guion: si es nuevo y no tiene pieza, se le crea en la etapa Guion. Todo lo demás se prepara solo. */
export async function scriptSaved(title: string, hook: string | null, isNew: boolean): Promise<void> {
  if (isNew) {
    const { data, error } = await supabase.from('studio_pieces').select('id').eq('title', title).limit(1);
    if (!error && !data?.length) await supabase.from('studio_pieces').insert({ title, hook, status: 'script' });
  }
  recorded();
}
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
  const side = sideOf(body);
  return { title, hook: (hook ?? '').trim(), body: said, cta, caption, ...(side ? { side } : {}) };
}

/** Lo escrito para el post y el carrusel, en un solo texto. */
const sideText = (s: Source) => (s.side ? [s.side.post, s.side.postCaption, ...s.side.carousel, s.side.carouselCaption, ...(s.side.look ? [s.side.look] : []), ...(s.side.color ? ['historia de color'] : []), ...(s.side.shots ?? []).map((x) => `${x.at} ${x.what}`)].join('\n') : '');

// ---------- Crear las piezas ----------
const EN: Record<string, string> = {
  'El video completo, aquí': 'Watch the full video', 'Desliza →': 'Swipe →', 'Sígueme para más': 'Follow for more', 'Nota para ti': 'A note for you',
  'Video nuevo': 'New video', 'Está en mi perfil ↓': 'Watch it on my profile ↓', 'Tip rápido': 'Quick tip', '¿Tú qué harías?': 'What would you do?', 'Responde en la caja ↓': 'Answer in the box ↓',
  'Guárdalo para cuando lo necesites.': 'Save it for later.', 'Guárdalo': 'Save it'
};
const EN_LOW = new Map(Object.entries(EN).flatMap(([k, v]) => {
  const [a, z] = [k, v].map((x) => x.replace(/\s*[→↓]$/, '').toLowerCase());
  return [[k, v], [`[ ${k.toLowerCase()} ]`, `[ ${v.toLowerCase()} ]`], [a, z], [`[${a}]`, `[${z}]`]];
}));
const enText = (t: string) => EN_LOW.get(t) ?? t.replace(/^\[(\d+) de (\d+)\]$/, '[$1 of $2]');
const toEnglish = (d: Doc): Doc => ({ ...d, slides: d.slides.map((s) => ({ ...s, script: EN_LOW.get(s.script ?? '') ?? s.script, layers: s.layers.map((l) => (l.type === 'text' ? { ...l, text: enText(l.text) } : l)) })) });

/** Si tu molde no llevaba ninguna foto, al menos la primera imagen enseña la del video. */
const seen = (d: Doc, frame: string | undefined, b: Brand): Doc => (!frame || d.slides.some((s) => photoOf(s) || isPaper(s.bg)) ? d : { ...d, slides: d.slides.map((s, i) => (i ? s : swapPhoto(s, frame, b))) });
/** Tus stickers, fondos, temas y manera, al día en este dispositivo. */
export const syncArt = () => Promise.allSettled([listStickers(), listFondos(), syncTopics(), syncManera('carousel'), syncManera('cover')]);
/** Sin fotos propias, las casas que van con el tema del post. Una marca con sus fotos nunca las usa. */
export const backsOf = (src: Source, frames: string[]) => (frames.length || src.side?.shots || brandSet(src.title).length ? frames : sceneFor(`${src.title} ${src.hook}`, src.body, knownFondos()));
/** El carrusel de este post en un estilo. Solo lleva fotos de verdad (de su video): sin ellas va con color y stickers, no con cuartos de relleno. */
export function carouselIn(src: Source, b: Brand, look: Look, photos: string[], lang = 'es'): Doc {
  if (src.side?.color) return buildColor(src, b);
  const topics = topicsOf(`${src.title} ${src.hook}`, src.body);
  const d = buildAll(src, look === b.look ? b : withLook(b, look), photos).carousel;
  const now = textured(dressUp(lang === 'en' ? toEnglish(d) : d, knownStickers(), topics), topics);
  return brandSet(src.title).length ? now : signed(now);
}
/** La portada del reel y el post en otro estilo, con otra foto en cada versión. */
export function coversIn(src: Source, b: Brand, look: Look, photos: string[]): { reel: Doc; post: Doc } {
  const topics = topicsOf(`${src.title} ${src.hook}`, src.body);
  const p = buildAll(src, look === b.look ? b : withLook(b, look), photos);
  const sign = brandSet(src.title).length ? (d: Doc) => d : signed;
  return { reel: sign(textured(p.reel, topics)), post: sign(textured(p.post, topics)) };
}
/** El estilo del carrusel si no elegiste uno. Una marca con el suyo y tu propio molde mandan. */
export const carLook = (src: Source, brandOwn = false): Look | undefined => (brandOwn || brandSet(src.title).length ? undefined : src.side?.look ?? (maneraAuto('carousel') ? undefined : bestLook(src.side?.carousel[0] ?? src.title, src.side?.carousel.join('\n') ?? src.body)));
/** Las 6 piezas con tu manera de editar: el carrusel siempre; la portada, si tu molde es del mismo tamaño. */
export function buildMine(src: Source, b: Brand, photos: string[], lang = 'es', brandOwn = false, scenes = true, car = carLook(src, brandOwn)): Pieces {
  // Una marca con fotos propias (Red Mile Deli, Casa Brownie) nunca usa tu molde ni tus stickers:
  // un food truck no puede salir con tu baño o tu vanity de fondo.
  const set = brandSet(src.title);
  const own = brandOwn || set.length > 0;
  // «Feed concept» es solo lo suyo: esas marcas siguen como estaban.
  if (set.length && b.look === 'feed') b = withLook(b, 'limpio');
  const list = set.length ? [] : knownStickers();
  const frames = scenes && !own ? backsOf(src, photos) : photos;
  const topics = own ? [] : topicsOf(`${src.title} ${src.hook}`, src.body);
  let p = buildAll(src, b, frames);
  if (lang === 'en') p = { ...p, reel: toEnglish(p.reel), post: toEnglish(p.post), carousel: toEnglish(p.carousel), stories: toEnglish(p.stories), captions: { ...p.captions, carousel: p.captions.carousel.replace(/Desliza para ver los (\d+) puntos/, 'Swipe to see all $1 points') } };
  const script = p.carousel.slides.map((s) => s.script ?? '').join('\n\n');
  // `own`: la marca manda con su estilo (Red Mile Deli), no tu molde.
  const cover = own ? undefined : maneraAuto('cover')?.doc;
  const all = `${src.title} ${src.hook}`;
  const used = new Set<string>();
  const each = (d: Doc): Doc => ({ ...d, slides: d.slides.map((s) => oneSticker(s, d.size, list, used, all, topics)) });
  const out = {
    ...p,
    carousel: src.side?.color ? p.carousel : car && !own ? carouselIn(src, b, car, photos, lang) : !own && maneraAuto('carousel') && !src.side?.shots ? seen(autoCarousel(script, b, turn(frames, 2), list) ?? p.carousel, turn(frames, 2)[0], b) : dressUp(p.carousel, list, topics),
    reel: cover?.size === '916' ? seen(fromManera(cover, [p.reel.slides[0].script ?? src.hook], frames, list), frames[0], b) : each(p.reel),
    // Un post de tech va con su pantalla de iPhone, igual que su carrusel.
    // Y el que trae plantilla en su guion («Estilo: …») combina con su carrusel.
    post: car && (car === 'pantalla' || car === src.side?.look) && !own ? coversIn(src, b, car, photos).post : each(p.post),
    stories: each(p.stories)
  };
  // Tu estrella va en todo lo tuyo; una marca con estilo propio no la lleva.
  const done = (d: Doc) => (own ? textured(d, topics) : signed(textured(d, topics)));
  return { ...out, reel: done(out.reel), post: done(out.post), carousel: src.side?.color ? out.carousel : done(out.carousel), stories: done(out.stories) };
}

/** Un carrusel suelto desde su guion (los de la semana), con los fondos y stickers de su tema. */
export function weekDoc(script: string, b: Brand, photos: string[] = [], list = knownStickers(), car?: Look): Doc | null {
  const [head, ...rest] = script.split(/\n\s*\n/);
  if (car) {
    const topics = topicsOf(head, rest.join('\n'));
    const d = carouselFromScript(script, car === b.look ? b : withLook(b, car));
    return d && signed(textured(dressUp({ ...d, script }, list, topics), topics));
  }
  const d = autoCarousel(script, b, photos.length ? photos : sceneFor(head, rest.join('\n'), knownFondos()), list);
  return d && signed(textured(d, topicsOf(head, rest.join('\n'))));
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
    if (files.has(id) || isPub(id) || isFondo(id)) continue;
    const f = await fetchFile(id);
    if (!f) continue;
    await upCloud(`diseno/${id}`, await fitImage(f.blob, 1350, true));
    files.add(id);
  }
  return [...files];
}
export async function writePack(p: Pack): Promise<Pack> {
  const next = { ...p, files: await pushImages([p.pieces.reel, p.pieces.post, p.pieces.carousel, p.pieces.stories, ...(p.pieces.clips ? [p.pieces.clips] : [])], p.frames, p.files) };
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
  const keep = JSON.stringify([maneraAuto('cover'), maneraAuto('carousel')]);
  for (const f of p?.files ?? []) if (!keep.includes(f)) await dropCloud(`diseno/${f}`).catch(() => undefined);
  changed();
}

// ---------- Qué videos tienen paquete ----------
type Piece = { id: string; title: string; hook: string | null; script: string | null; status: string; project_name: string | null; final_asset_id?: string | null };
type Work = { piece: Piece; sc: ScriptRow | undefined; src: Source; slots: string[]; pack: Pack | null; lang: string };

async function loadWork(): Promise<Work[]> {
  const [pcs, ai, scs, now, done] = await Promise.all([
    supabase.from('studio_pieces').select('id,title,hook,script,status,project_name,series_id').eq('on_hold', false).is('archived_at', null).order('updated_at', { ascending: false }),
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
  const rows = ((pcs.data ?? []) as (Piece & { series_id: string | null })[]).flatMap((p) => {
    const f = `${p.id}.json`;
    const stamp = stamps.get(f);
    // La serie IA no se graba, y lo ya publicado no estrena paquete.
    if (!stamp && !['script', 'shoot', 'edit', 'ready'].includes(p.status)) return [];
    if ((p.series_id && aiIds.has(p.series_id)) || gone.has(f)) return [];
    const sc = scripts.find((s) => s.title === p.title);
    const src = sourceOf(p.title, sc?.hook ?? p.hook, sc?.body ?? p.script ?? '', sc?.cta ?? null);
    // Por grabar: solo cuentan los que ya tienen guion.
    if (!stamp && early(p.status) && src.body.length < 40) return [];
    return [{ p, stamp, sc, src }];
  });
  // De seis en seis: con muchos guiones, leer uno por uno tardaba demasiado.
  const all = await inPool(rows, 6, async ({ p, stamp, sc, src }): Promise<Work | null> => {
    let pack: Pack | null = null;
    if (stamp) {
      const m = mem.get(p.id);
      pack = m?.stamp === stamp ? m.pack : await readPack(p.id);
      if (!pack) return null; // no se pudo leer ahora: mejor no pisarlo
      mem.set(p.id, { stamp, pack });
    }
    return { piece: p, sc, src, pack, slots: findSlots([src.hook, src.body, src.cta, src.caption, sideText(src)].join('\n')), lang: sc?.language ?? 'es' };
  });
  return all.filter((x): x is Work => x !== null);
}
/** Todavía por grabar. */
export const early = (status: string) => status === 'script' || status === 'shoot';
const needs = (w: Work): PackRow['state'] => (w.pack ? 'listo' : w.src.body.length < 40 ? 'guion' : w.slots.length ? 'espacios' : 'creando');
export async function listPacks(): Promise<PackRow[]> {
  return (await loadWork()).map((w) => ({ id: w.piece.id, title: w.piece.title, status: w.piece.status, state: needs(w), fresh: Boolean(w.pack && !w.pack.opened), photos: Boolean(w.pack?.frames.length), slots: w.slots, scriptId: w.sc?.id ?? null, side: Boolean(w.pack && w.src.side), ok: w.pack?.ok, post: w.pack?.pieces.post, carousel: w.pack?.pieces.carousel }));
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
async function photosFor(p: Piece): Promise<string[] | NoPhotos> {
  const own = await brandPhotos(p.title);
  // Sus propias fotos mandan siempre: tus tomas a cámara no van de fondo en la marca.
  if (own.length) return own;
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
  const all = ((data ?? []) as ClipRow[]).filter((c) => !isAnimNote(c.notes) && !/^referencias?$/i.test((c.project_name ?? '').trim()) && mine(c));
  const good = all.filter((c) => !isLowRes(c));
  const pool = good.length ? good : all;
  const n = Math.min(5, pool.length);
  const clips = Array.from({ length: n }, (_, i) => pool[Math.floor((i * pool.length) / n)]);
  // Repartidas: de clips distintos si los hay; si no, de varios momentos del mismo o del video terminado.
  const plan: (readonly [ClipRow, number[]])[] = n >= 3 ? clips.map((c) => [c, [0.45]] as const) : n === 2 ? [[clips[0], [0.3, 0.7]], [clips[1], [0.3, 0.7]]] : n === 1 ? [[clips[0], [0.15, 0.35, 0.55, 0.8]]] : [];
  const end = final?.drive_file_id ? ([final, [0.1, 0.3, 0.5, 0.7, 0.88]] as [ClipRow, number[]]) : null;
  if (!plan.length && !end) return 'nada';
  const first = plan[0]?.[0] ?? final;
  if (!driveConnected() && !(await cached(first!.drive_file_id!))) {
    try {
      await ensureDrive(false);
    } catch {
      return 'drive';
    }
  }
  const ids: string[] = [];
  const shoot = async (c: ClipRow, at: number[]) => {
    const shots = await Promise.race([framesOf(c.drive_file_id!, at, 1080).catch(() => []), new Promise<Blob[]>((r) => setTimeout(() => r([]), 60_000))]);
    for (const s of shots) ids.push((await putFile('img', `${p.title} · foto ${ids.length + 1}`, s)).id);
  };
  for (const [c, at] of plan) await shoot(c, at);
  if (!ids.length && end) await shoot(end[0], end[1]);
  return ids.length ? ids : 'leer';
}
/** Las piezas con esas fotos: las que no tocaste se arman otra vez; en las tuyas no cambia nada. */
function dress(p: Pack, frames: string[], lang = 'es'): Pack {
  const now = buildMine(p.src, brandOfPack(p), frames, lang, Boolean(brandLook(p.title)), true, p.car);
  const keep = (a: Doc, b: Doc) => (a.touched ? a : b);
  const caps = p.touched ? p.pieces.captions : now.captions;
  const note = frames.some(isPub) ? (t: string) => withNote(t, lang) : (t: string) => t;
  const film = p.scenes && !p.pieces.clips?.touched ? filmOf(p, p.scenes.map((x) => ({ ...x, slide: undefined })), frames) : { scenes: p.scenes, doc: p.pieces.clips };
  return { ...p, frames, own: p.own || brandSet(p.title).length > 0, theme: true, scenes: film.scenes, pieces: { clips: film.doc, reel: keep(p.pieces.reel, now.reel), post: keep(p.pieces.post, now.post), carousel: keep(p.pieces.carousel, now.carousel), stories: keep(p.pieces.stories, now.stories), captions: { reel: note(caps.reel), post: note(caps.post), carousel: note(caps.carousel) } } };
}
/** Un post que se abre desde Publicaciones ya nace con las fotos de su marca y su reel: son livianas y no abren ningún video. */
export async function firstPhotos(p: Pack, lang = 'es'): Promise<Pack> {
  const frames = await brandPhotos(p.title).catch(() => []);
  return frames.length ? dress(p, frames, lang) : p;
}

// ---------- El reel, toma por toma ----------
/** Las marcas de la serie que tienen estilo propio aprobado. */
const brandLook = (title: string): Look | undefined => (brandOf(title).toLowerCase() === 'red mile deli' ? 'truck' : undefined);
export function brandOfPack(p: { look?: Look }): Brand {
  const b = loadBrand();
  return p.look && p.look !== b.look ? withLook(b, p.look) : b;
}
const bodyOf = (w: Work) => w.sc?.body ?? w.piece.script ?? '';
const stampOf = (w: Work) => [w.src.hook, bodyOf(w), w.src.cta].join('\n').trim();
const mineNow = (p: Pack) => p.touched || [p.pieces.reel, p.pieces.post, p.pieces.carousel, p.pieces.stories, p.pieces.clips].some((d) => d?.touched);
/** Cambiaste el guion y todavía no has editado nada a mano: se arma otra vez con el guion nuevo. */
const stale = (w: Work) => Boolean(w.pack && !mineNow(w.pack) && ((early(w.piece.status) && w.pack.from !== stampOf(w)) || (brandLook(w.piece.title) && !w.pack.look) || (brandSet(w.piece.title).length > 0 && !w.pack.own)));
/** El guion ya trae post y carrusel propios y el paquete todavía no los usa. */
const newSide = (w: Work) => Boolean(w.pack && w.src.side && sideText(w.src) !== sideText(w.pack.src));
/** Cambia solo el post y el carrusel. Lo que editaste a mano se queda como está. */
function withSide(p: Pack, src: Source, lang: string): Pack {
  const next: Source = { ...p.src, side: src.side };
  // Si el agente escogió otra plantilla para el texto nuevo, se estrena también.
  const car = src.side?.look && src.side.look !== p.src.side?.look ? carLook(next, Boolean(brandLook(p.title))) : p.car;
  const now = buildMine(next, brandOfPack(p), p.frames, lang, Boolean(brandLook(p.title)), true, car);
  const note = p.frames.some(isPub) ? (t: string) => withNote(t, lang) : (t: string) => t;
  const { reel, post, carousel, stories, captions } = p.pieces;
  // Elegir otro estilo no es escribir a mano: se queda su estilo y entra el texto nuevo.
  const newPost = !post.touched ? now.post : post.ver ? { ...coversIn(next, brandOfPack(p), post.ver, backsOf(next, p.frames)).post, touched: true, ver: post.ver } : post;
  const was = buildMine(p.src, brandOfPack(p), p.frames, lang, Boolean(brandLook(p.title)), true, p.car).captions;
  const cap = (k: 'post' | 'carousel') => (p.touched && captions[k] !== was[k] && captions[k] !== note(was[k]) ? captions[k] : note(now.captions[k]));
  // Cambió el texto: lo aprobado se vuelve a mirar.
  return { ...p, src: next, car, ok: undefined, pieces: { ...p.pieces, reel: reel.touched ? reel : now.reel, post: newPost, carousel: carousel.touched ? carousel : now.carousel, stories: stories.touched ? stories : now.stories, captions: { ...captions, post: cap('post'), carousel: cap('carousel') } } };
}
/** Pone la foto real de un producto donde el guion la pide. Lo que diseñó a mano solo cambia de foto. */
export function withShot(p: Pack, what: string, fileId: string, lang = 'es'): Pack {
  const src: Source = { ...p.src, pics: { ...p.src.pics, [what]: fileId } };
  const b = brandOfPack(p);
  const now = buildMine(src, b, p.frames, lang, Boolean(brandLook(p.title)), true, p.car);
  const at = (src.side?.shots ?? []).filter((x) => x.what === what).map((x) => x.at);
  const swap = (d: Doc, is: number[]): Doc => ({ ...d, slides: d.slides.map((s, i) => (is.includes(i) ? swapPhoto(s, fileId, b) : s)) });
  const { post, carousel } = p.pieces;
  const newPost = !at.includes(-1) ? post : !post.touched ? now.post : post.ver ? { ...coversIn(src, b, post.ver, p.frames).post, touched: true, ver: post.ver } : swap(post, [0]);
  return { ...p, src, pieces: { ...p.pieces, post: newPost, carousel: !at.some((i) => i >= 0) ? carousel : carousel.touched ? (src.side?.color ? putCell(carousel, src, what, fileId) : swap(carousel, at)) : now.carousel } };
}
/** Las casas de relleno se van de los posts que no hablan de la casa. Lo aprobado y lo editado a mano se queda igual. */
const house = (d?: Doc) => Boolean(d && !d.touched && JSON.stringify(d).includes('fdo:casa'));
const noHouse = (w: Work) => Boolean(w.pack && !w.pack.nh && w.piece.status !== 'published' && !brandSet(w.piece.title).length && [w.pack.pieces.reel, w.pack.ok?.post ? undefined : w.pack.pieces.post, w.pack.ok?.carousel ? undefined : w.pack.pieces.carousel, w.pack.pieces.stories].some(house));
function withoutHouses(p: Pack, lang: string): Pack {
  const now = buildMine(p.src, brandOfPack(p), p.frames, lang, Boolean(brandLook(p.title)), true, p.car);
  const { reel, post, carousel, stories } = p.pieces;
  return { ...p, nh: true, pieces: { ...p.pieces, reel: house(reel) ? now.reel : reel, post: house(post) && !p.ok?.post ? now.post : post, carousel: house(carousel) && !p.ok?.carousel ? now.carousel : carousel, stories: house(stories) ? now.stories : stories } };
}
/** Las tomas animadas. Solo llevan fotos de su propio video, de su marca o las que ella escoge: nunca una casa de relleno. */
function filmOf(p: Pack, list: Scene[], frames: string[], had?: Doc) {
  const set = brandSet(p.title);
  const own = set.length > 0 || Boolean(brandLook(p.title));
  return clipsFor(list, brandOfPack(p), (x) => ({ photos: own ? brandPics(set.length ? set : frames, x.say) : frames, need: x.ready ? null : needOf(p.title, x.say, x.how, own) }), had);
}
/** Un post que ya existía estrena los fondos y stickers de su tema. Lo que editaste a mano se queda como está. */
const withTheme = (p: Pack, lang: string, film: boolean): Pack => {
  const now = dress(p, p.frames, lang);
  return film ? now : { ...now, scenes: p.scenes, pieces: { ...now.pieces, clips: p.pieces.clips } };
};
const noTheme = (w: Work) => Boolean(w.pack && !w.pack.theme && !brandSet(w.piece.title).length && w.piece.status !== 'published');
/** Un carrusel que ya existía y no tocaste estrena su estilo nuevo. */
const noCar = (w: Work) => Boolean(w.pack && !w.pack.car && !w.pack.pieces.carousel.touched && w.piece.status !== 'published' && carLook(w.pack.src, Boolean(brandLook(w.piece.title))));
/** Un post de tech que ya existía y no tocaste pasa a la pantalla de iPhone. Si elegiste otro estilo, se queda el tuyo. */
const noScreen = (w: Work) => Boolean(w.pack && !w.pack.scr && !mineNow(w.pack) && w.piece.status !== 'published' && (!w.pack.car || w.pack.car === 'degradado') && carLook(w.pack.src, Boolean(brandLook(w.piece.title))) === 'pantalla');
function withScreen(p: Pack, lang: string): Pack {
  const now = buildMine(p.src, brandOfPack(p), p.frames, lang, false, true, 'pantalla');
  return { ...p, car: 'pantalla', scr: true, pieces: { ...p.pieces, post: now.post, carousel: now.carousel } };
}
const restyled = (p: Pack) => Boolean(SALE ? p.lim : p.feed);
/** Un post que ya existía estrena el estilo de siempre: «Feed concept», o «Limpio» en la edición que se vende. Lo editado a mano y el carrusel de un estilo que ella eligió se quedan igual. */
const oldStyle = (w: Work) => Boolean(w.pack && !restyled(w.pack) && !brandLook(w.piece.title) && !brandSet(w.piece.title).length && w.piece.status !== 'published');
function withStyle(p: Pack, lang: string): Pack {
  const [head, body] = [p.src.side?.carousel[0] ?? p.src.title, p.src.side?.carousel.join('\n') ?? p.src.body];
  // «Limpio», «Tú y la cursiva» y «Pantalla de iPhone» salían solos: no los eligió ella.
  const auto = !p.car || p.car === 'limpio' || p.car === 'cursiva' || p.car === 'pantalla' || p.car === oldLook(head, body);
  const now = dress({ ...p, car: auto ? carLook(p.src) : p.car }, p.frames, lang);
  // Se ve distinto: lo aprobado se vuelve a mirar.
  return { ...now, cur: true, scr: true, lim: true, feed: true, ok: undefined, scenes: p.scenes, pieces: { ...now.pieces, clips: p.pieces.clips } };
}
function withCar(p: Pack, lang: string): Pack {
  const car = carLook(p.src, Boolean(brandLook(p.title)));
  return !car || p.car || p.pieces.carousel.touched ? p : { ...p, car, pieces: { ...p.pieces, carousel: carouselIn(p.src, brandOfPack(p), car, p.frames, lang) } };
}
/** Un post que ya existía estrena la firma (rosa y estrella). Lo que editaste a mano se queda como está. */
const noFirma = (w: Work) => Boolean(w.pack && !w.pack.firma && !brandLook(w.piece.title) && !brandSet(w.piece.title).length && w.piece.status !== 'published');
const withFirma = (p: Pack, lang: string): Pack => {
  const now = dress(p, p.frames, lang);
  return { ...now, firma: true, scenes: p.scenes, pieces: { ...now.pieces, clips: p.pieces.clips } };
};
/** Le pone su reel: qué grabas tú y las animaciones ya diseñadas. */
export function withReel(p: Pack, body: string, had: Scene[] = []): Pack {
  // Las fotos que ya escogió se quedan en las tomas que siguen diciendo lo mismo.
  const kept = (x: Scene): Scene => { const o = had.find((y) => y.say === x.say && (y.pic || y.plain)); return o ? { ...x, pic: o.pic, plain: o.plain } : x; };
  const { scenes, doc } = filmOf(p, planReel(p.src.hook, body || p.src.body).map(kept), p.frames);
  return { ...p, cine: true, scenes, pieces: { ...p.pieces, clips: doc } };
}
/** Las tomas animadas de antes estrenan la edición nueva. Las que ella cambió a mano se quedan igual. */
const noCine = (w: Work) => Boolean(w.pack?.scenes && !w.pack.cine && !w.pack.pieces.clips?.touched && w.piece.status !== 'published');
function withCine(p: Pack): Pack {
  if (p.cine || !p.scenes || p.pieces.clips?.touched) return p;
  const { scenes, doc } = filmOf(p, p.scenes.map((x) => ({ ...x, slide: undefined })), p.frames);
  return { ...p, cine: true, scenes, pieces: { ...p.pieces, clips: doc } };
}
/** Cambia quién sale en una toma. Las animaciones que ya editaste se quedan como están. */
export function setWho(p: Pack, id: string, who: Who): Pack {
  const { scenes, doc } = filmOf(p, (p.scenes ?? []).map((x) => (x.id === id ? { ...x, who } : x)), p.frames, p.pieces.clips);
  return { ...p, scenes, pieces: { ...p.pieces, clips: doc } };
}
/** Le pone a una toma la foto que ella escogió, o la deja solo con letras (`null`). */
export function setPic(p: Pack, id: string, pic: string | null): Pack {
  // La misma captura sirve para todas las tomas que esperaban esa.
  const what = pic ? p.scenes?.find((x) => x.id === id)?.need?.what : undefined;
  const { scenes, doc } = filmOf(p, (p.scenes ?? []).map((x) => (x.id === id || (what && x.need?.what === what) ? { ...x, slide: undefined, more: undefined, pic: pic ?? undefined, plain: !pic } : x)), p.frames, p.pieces.clips);
  return { ...p, scenes, pieces: { ...p.pieces, clips: doc } };
}
/** Crea los videos de las tomas animadas, uno por uno, y los guarda en el Drive de su proyecto (y en la Biblioteca). */
export async function renderClips(p: Pack, cache: ImgCache, o: { onStep: (n: number, of: number, part: number) => void; isCancelled: () => boolean; toDrive: boolean }): Promise<File[]> {
  const doc = p.pieces.clips;
  const list = (p.scenes ?? []).map((x, i) => ({ x, n: i + 1 })).filter(({ x }) => x.who === 'anim' && x.slide);
  if (!doc || !list.length) return [];
  const { data } = await supabase.from('studio_pieces').select('project_name,title').eq('id', p.id).maybeSingle();
  const row = data as { project_name: string | null; title: string } | null;
  const project = (!/^referencias?$/i.test(row?.project_name ?? '') && row?.project_name) || row?.title || p.title;
  const files: File[] = [];
  // Las que ya estaban hechas (las del truck, por ejemplo) y ya entraron a la Biblioteca no se repiten.
  const { data: lib } = await supabase.from('media_assets').select('filename').eq('project_name', project).is('archived_at', null);
  const have = new Set(((lib ?? []) as { filename: string | null }[]).map((y) => (y.filename ?? '').replace(/\.[^.]+$/, '')));
  for (const [k, { x, n }] of list.entries()) {
    const i = doc.slides.findIndex((s) => s.id === x.slide);
    if (i < 0 || (o.toDrive && x.ready && have.has(x.ready))) continue;
    // Tu voz va encima: solo llevan los sonidos cortos de cada entrada.
    const blob = await slideVideo(doc, [i, ...(x.more ?? []).map((id) => doc.slides.findIndex((s) => s.id === id)).filter((q) => q >= 0)], cache, { pops: true, isCancelled: o.isCancelled, onProgress: (q) => o.onStep(k + 1, list.length, q * (o.toDrive ? 0.7 : 1)) });
    if (!blob) return files;
    const name = `Toma ${n} - Animacion.mp4`;
    const file = new File([blob], name, { type: 'video/mp4', lastModified: Date.now() + k });
    if (o.toDrive) {
      const note = animNote(p.title, n);
      const { data: old } = await supabase.from('media_assets').select('id').eq('notes', note).is('archived_at', null);
      await saveClipToDrive(file, project, (q) => o.onStep(k + 1, list.length, 0.7 + q * 0.3), note, name);
      // La versión anterior de esa toma se archiva; en Drive no se borra nada.
      const ids = ((old ?? []) as { id: string }[]).map((y) => y.id);
      if (ids.length) await supabase.from('media_assets').update({ archived_at: new Date().toISOString() }).in('id', ids);
    }
    files.push(file);
  }
  return files;
}

// ---------- El trabajo de fondo ----------
let running: Promise<Pack[]> | null = null;
/** Crea los paquetes que falten, sin fotos: abrir videos 4K de fondo puede cerrar la app en un iPhone. Devuelve los nuevos. */
export function makePacks(paused: () => boolean = () => false): Promise<Pack[]> {
  running ??= (async () => {
    const work = await loadWork();
    const todo = work.filter((w) => needs(w) === 'creando' || (w.pack && !w.slots.length && w.src.body.length >= 40 && (stale(w) || newSide(w) || noTheme(w) || noCar(w) || noScreen(w) || noFirma(w) || oldStyle(w) || noCine(w) || noHouse(w) || !w.pack.scenes)));
    const made: Pack[] = [];
    if (!todo.length) return made;
    // Las letras tienen que estar antes de medir: con una de respaldo el texto sale de otro tamaño.
    await Promise.all([syncArt(), Promise.race([preloadFonts(), new Promise((r) => setTimeout(r, 8000))])]);
    for (const w of todo) {
      if (paused()) break;
      if (w.pack && !stale(w)) {
        // Un post que ya tenías: se le suma lo que le falta (su reel toma por toma, o su post y carrusel propios).
        const side = newSide(w);
        const theme = noTheme(w);
        const screen = noScreen(w);
        const sign = noFirma(w);
        const lim = oldStyle(w);
        const homes = noHouse(w);
        await changePack(w.piece.id, (x) => {
          const z = side ? withSide(x, w.src, w.lang) : x;
          const y = theme && !z.theme ? withTheme(z, w.lang, early(w.piece.status)) : z;
          const c = screen && !mineNow(y) ? withScreen(y, w.lang) : withCar(y, w.lang);
          const f = sign && !c.firma ? withFirma(c, w.lang) : c;
          const u = lim && !restyled(f) ? withStyle(f, w.lang) : f;
          const v = homes && !u.nh ? withoutHouses(u, w.lang) : u;
          return v.scenes ? withCine(v) : withReel(v, bodyOf(w));
        });
        continue;
      }
      const look = brandLook(w.piece.title) ?? w.pack?.look;
      const car = (w.pack && restyled(w.pack) ? w.pack.car : undefined) ?? carLook(w.src, Boolean(brandLook(w.piece.title)));
      // Las fotos de producto que ya puso siguen en su lugar aunque cambie el guion.
      const src: Source = w.pack?.src.pics ? { ...w.src, pics: w.pack.src.pics } : w.src;
      const pack: Pack = { id: w.piece.id, title: w.piece.title, at: Date.now(), src, frames: [], pieces: buildMine(src, brandOfPack({ look }), [], w.lang, Boolean(brandLook(w.piece.title)), true, car), car, opened: w.pack?.opened ?? false, touched: false, files: w.pack?.files ?? [], look, own: brandSet(w.piece.title).length > 0, theme: true, scr: car === 'pantalla', firma: true, cur: true, lim: true, feed: true, from: stampOf(w) };
      const frames = w.pack?.frames.length && (w.pack.own || !brandSet(w.piece.title).length) ? w.pack.frames : await brandPhotos(w.piece.title).catch(() => []);
      if (w.pack) {
        const now = await readPack(w.piece.id);
        if (!now || mineNow(now)) continue; // lo cambiaste mientras tanto: no se toca
      }
      const full = withReel(frames.length ? dress(pack, frames, w.lang) : pack, bodyOf(w), w.pack?.scenes);
      const saved = await writePack(full);
      if (!w.pack) made.push(saved);
      changed();
    }
    return made;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Pone fotos en un paquete. Con la pantalla abierta: leer un video 4K pesa. Una marca con fotos propias usa siempre las suyas. Devuelve cuántas o por qué no pudo. */
export async function addPhotos(id: string): Promise<number | NoPhotos> {
  const { data } = await supabase.from('studio_pieces').select('id,title,hook,script,status,project_name,series_id,final_asset_id').eq('id', id).maybeSingle();
  if (!data) return 'nada';
  const piece = data as Piece;
  const frames = await photosFor(piece);
  if (typeof frames === 'string') return frames;
  const { data: sc } = await supabase.from('scripts').select('language').eq('title', piece.title).order('created_at', { ascending: false }).limit(1);
  const lang = (sc as { language: string | null }[] | null)?.[0]?.language ?? 'es';
  await changePack(id, (x) => dress(x, frames, lang));
  return frames.length;
}

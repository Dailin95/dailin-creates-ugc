/** Archivos pequeños de diseño en tu espacio privado (bucket `assets`): stickers, tu manera de editar y las fotos que usa. */
import { supabase } from './supabase';
import { sortArt } from './pack';
import { splitSheet } from './sheet';
import { deleteFile, getFile, listFiles, putFile, type StoredFile } from './mediastore';
import { isPub, pubName, pubUrl } from './brandphotos';
import { handTopics, keepHand } from './topics';

const BUCKET = 'assets';
let uidP: Promise<string> | null = null;
async function me(): Promise<string> {
  uidP ??= supabase.auth.getSession().then(({ data }) => {
    const id = data.session?.user.id;
    if (!id) {
      uidP = null;
      throw new Error('Entra a tu cuenta para usar tus stickers.');
    }
    return id;
  });
  return uidP;
}
export async function upCloud(path: string, blob: Blob): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).upload(`${await me()}/${path}`, blob, { upsert: true, contentType: blob.type || 'application/octet-stream', cacheControl: path.endsWith('.json') ? '0' : '31536000' });
  if (error) throw new Error(error.message);
}
export async function downCloud(path: string): Promise<Blob | null> {
  // Los .json cambian: se piden siempre nuevos.
  const { data, error } = await supabase.storage.from(BUCKET).download(`${await me()}/${path}`, path.endsWith('.json') ? { cacheNonce: String(Date.now()) } : undefined);
  return error ? null : data;
}
export async function dropCloud(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([`${await me()}/${path}`]);
  if (error) throw new Error(error.message);
}

export async function listCloud(dir: string): Promise<{ name: string; stamp: string }[]> {
  const { data, error } = await supabase.storage.from(BUCKET).list(`${await me()}/${dir}`, { limit: 1000 });
  if (error) throw new Error(error.message);
  return (data ?? []).filter((x) => x.id).map((x) => ({ name: x.name, stamp: x.updated_at ?? '' }));
}
export async function moveCloud(from: string, to: string): Promise<void> {
  const id = await me();
  const { error } = await supabase.storage.from(BUCKET).move(`${id}/${from}`, `${id}/${to}`);
  if (error) throw new Error(error.message);
}

// ---------- Stickers ----------
/** El id es `stk:grupo__nombre.webp`: igual en todos tus dispositivos. */
export type Sticker = { id: string; group: string; name: string };
const LIST = 'dc_stickers_v1';
export const stickerOf = (file: string): Sticker => {
  const [group, rest] = file.includes('__') ? file.split('__') : ['mios', file];
  return { id: `stk:${file}`, group, name: rest.replace(/\.[^.]+$/, '').replace(/-[a-z0-9]{5}$/, (m) => (/\d/.test(m) ? '' : m)).replace(/-/g, ' ') };
};
export function knownStickers(): Sticker[] {
  try {
    return (JSON.parse(localStorage.getItem(LIST) ?? '[]') as string[]).map(stickerOf);
  } catch {
    return [];
  }
}
/** Lo último que subiste va primero. */
const when = new Map<string, number>();
async function listArt(dir: 'stickers' | 'fondos' | 'stickers-quitados'): Promise<string[]> {
  const out: string[] = [];
  const root = `${await me()}/${dir}`;
  for (let at = 0; ; at += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(root, { limit: 1000, offset: at, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error(error.message);
    for (const x of data ?? []) {
      if (!/\.(webp|png|jpg)$/.test(x.name)) continue;
      out.push(x.name);
      when.set(`${dir}/${x.name}`, Date.parse(x.created_at ?? '') || 0);
    }
    if ((data ?? []).length < 1000) return out.sort((a, b) => (when.get(`${dir}/${b}`) ?? 0) - (when.get(`${dir}/${a}`) ?? 0));
  }
}
const keepList = (files: string[]) => {
  try {
    localStorage.setItem(LIST, JSON.stringify(files));
  } catch { /* sin almacenamiento */ }
};
export async function listStickers(): Promise<Sticker[]> {
  const files = await listArt('stickers');
  keepList(files);
  return files.map(stickerOf);
}
/** Los de la última subida: todo lo que entró en la media hora anterior al más nuevo. */
export function lastBatch(list: Sticker[]): Set<string> {
  const at = (s: Sticker) => when.get(artPath(s.id)) ?? 0;
  const top = Math.max(0, ...list.map(at));
  const out = list.filter((s) => top && top - at(s) < 30 * 60_000);
  return new Set(out.length < list.length ? out.map((s) => s.id) : []);
}

// ---------- Quitar stickers ----------
/** Quitados: salen de tu colección pero siguen guardados, para que tus diseños de antes no queden con huecos. */
const gonePath = (id: string) => `stickers-quitados/${id.slice(4)}`;
export const listGone = async (): Promise<Sticker[]> => (await listArt('stickers-quitados')).map(stickerOf);
/** De seis en seis. Devuelve los que sí se pudieron. */
async function each(ids: string[], fn: (id: string) => Promise<void>, step?: (n: number) => void): Promise<string[]> {
  const ok: string[] = [];
  let at = 0;
  const work = async () => {
    while (at < ids.length) {
      const id = ids[at++];
      await fn(id).then(() => ok.push(id)).catch(() => undefined);
      step?.(ok.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  return ok;
}
export async function takeOut(ids: string[], step?: (n: number) => void): Promise<string[]> {
  const ok = await each(ids, (id) => moveCloud(artPath(id), gonePath(id)), step);
  const out = new Set(ok);
  keepList(knownStickers().filter((s) => !out.has(s.id)).map((s) => s.id.slice(4)));
  return ok;
}
export const putBack = (ids: string[], step?: (n: number) => void) => each(ids, (id) => moveCloud(gonePath(id), artPath(id)), step);
export async function eraseGone(ids: string[]): Promise<void> {
  const root = await me();
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabase.storage.from(BUCKET).remove(ids.slice(i, i + 100).map((id) => `${root}/${gonePath(id)}`));
    if (error) throw new Error(error.message);
  }
  await Promise.all(ids.map((id) => deleteFile(id).catch(() => undefined)));
}

// ---------- Miniaturas ----------
/** Enlaces privados con fecha de vencimiento: el navegador baja muchas a la vez, y solo las que se ven. */
const LINKS = 'dc_art_links_v1';
const WEEK = 7 * 86_400;
export async function artLinks(ids: string[], gone = false): Promise<Record<string, string>> {
  let had: Record<string, [string, number]> = {};
  try {
    had = JSON.parse(localStorage.getItem(LINKS) ?? '{}') as typeof had;
  } catch { /* se piden otra vez */ }
  const now = Date.now();
  for (const k of Object.keys(had)) if (had[k][1] < now) delete had[k];
  const path = (id: string) => (gone ? gonePath(id) : artPath(id));
  const need = ids.filter((id) => !had[path(id)]);
  if (need.length) {
    const root = await me();
    for (let i = 0; i < need.length; i += 200) {
      const part = need.slice(i, i + 200);
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(part.map((id) => `${root}/${path(id)}`), WEEK);
      if (error) throw new Error(error.message);
      (data ?? []).forEach((x, k) => {
        if (x.signedUrl && !x.error) had[path(part[k])] = [x.signedUrl, now + (WEEK - 86_400) * 1000];
      });
    }
    try {
      localStorage.setItem(LINKS, JSON.stringify(had));
    } catch { /* sin almacenamiento */ }
  }
  return Object.fromEntries(ids.flatMap((id) => (had[path(id)] ? [[id, had[path(id)][0]]] : [])));
}
/** Tus fondos: `fdo:nombre.webp`, también iguales en todos tus dispositivos. */
export const isFondo = (id: string) => id.startsWith('fdo:');
const fondoOf = (file: string): Sticker => {
  // Casas subidas con una versión anterior: «casa-otono-sala-ohf01.jpg», con un solo guion.
  const named = file.replace(/^(casa-(?:primavera|verano|otono|invierno))-/, '$1__');
  return { ...stickerOf(named.includes('__') ? named : `fondo__${file}`), id: `fdo:${file}` };
};
const FLIST = 'dc_fondos_v1';
export async function listFondos(): Promise<Sticker[]> {
  const files = await listArt('fondos');
  try {
    localStorage.setItem(FLIST, JSON.stringify(files));
  } catch { /* sin almacenamiento */ }
  return files.map(fondoOf);
}
/** Los que ya se conocen en este dispositivo, sin esperar a la nube. */
export function knownFondos(): Sticker[] {
  try {
    return (JSON.parse(localStorage.getItem(FLIST) ?? '[]') as string[]).map(fondoOf);
  } catch {
    return [];
  }
}

// ---------- Temas puestos a mano ----------
const TEMAS = 'estilo/temas.json';
/** Trae los temas que pusiste desde otro dispositivo. */
export async function syncTopics(): Promise<void> {
  const b = await downCloud(TEMAS);
  if (b) keepHand(JSON.parse(await b.text()) as Record<string, string>);
}
/** Pone el tema de esos stickers o fondos en todos tus dispositivos. */
export async function setTopicOf(ids: string[], letter: string): Promise<void> {
  // Primero lo de la nube: otro dispositivo pudo haber puesto otros.
  await syncTopics();
  const next = { ...handTopics(), ...Object.fromEntries(ids.map((id) => [id, letter])) };
  await upCloud(TEMAS, new Blob([JSON.stringify(next)], { type: 'application/json' }));
  keepHand(next);
}
/** Dónde vive en la nube un sticker o un fondo. */
export const artPath = (id: string) => `${isFondo(id) ? 'fondos' : 'stickers'}/${id.slice(4)}`;

/** Una foto que subiste en otro dispositivo: su archivo empieza con el id. */
async function findPhoto(id: string): Promise<Blob | null> {
  if (!/^[a-z0-9]+$/.test(id)) return null;
  for (const dir of ['fotos', 'letras']) {
    const { data } = await supabase.storage.from(BUCKET).list(`${await me()}/${dir}`, { limit: 5, search: `${id}.` });
    const f = (data ?? []).filter((x) => x.name.startsWith(`${id}.`)).sort((a, b) => (a.name < b.name ? 1 : -1))[0];
    if (f) return downCloud(`${dir}/${f.name}`);
  }
  return null;
}
/** Un archivo por su id: primero el del dispositivo; si no está, el de tu espacio privado (y queda guardado aquí). */
export async function fetchFile(id: string, fresh = false): Promise<StoredFile | null> {
  // Si el dispositivo falla al leer, la nube tiene la copia buena.
  const here = fresh ? undefined : await getFile(id).catch(() => undefined);
  if (here) return here;
  if (isPub(id)) {
    const r = await fetch(pubUrl(id));
    const b = r.ok ? await r.blob() : null;
    // Una ruta que no existe devuelve la página de la app, no una imagen.
    if (!b?.type.startsWith('image/')) return null;
    return putFile('img', pubName(id), b, id).catch(() => ({ id, kind: 'img' as const, name: pubName(id), blob: b, at: Date.now() }));
  }
  const stk = id.startsWith('stk:') || isFondo(id);
  const blob = (await downCloud(stk ? artPath(id) : `diseno/${id}`)) ?? (id.startsWith('stk:') ? await downCloud(gonePath(id)) : stk ? null : await findPhoto(id));
  if (!blob) return null;
  return putFile(stk ? 'sticker' : 'img', id, blob, id).catch(() => ({ id, kind: 'img' as const, name: id, blob, at: Date.now() }));
}

/** Achica una foto antes de guardarla. Con transparencia queda en PNG/WebP; sin ella, en JPG. */
export async function fitImage(src: Blob, max: number, small = false): Promise<Blob> {
  let bmp: ImageBitmap | HTMLImageElement;
  const url = URL.createObjectURL(new Blob([await src.arrayBuffer()], { type: /^image\//.test(src.type) ? src.type : 'image/jpeg' }));
  try {
    // <img> abre todo lo que abre el dispositivo (HEIC en iPhone) y respeta la orientación.
    const im = new Image();
    im.src = url;
    await im.decode();
    bmp = im;
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Este dispositivo no pudo abrir esa imagen. Si es HEIC, súbela desde tu iPhone o guárdala como JPG.');
  }
  const k = Math.min(1, max / Math.max(bmp.naturalWidth, bmp.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.naturalWidth * k));
  c.height = Math.max(1, Math.round(bmp.naturalHeight * k));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  let clear = false;
  if (!/jpe?g|hei[cf]/.test(src.type)) {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length && !clear; i += 4) clear = d[i] < 250;
  }
  if (k === 1 && !small && /jpeg|png|webp/.test(src.type)) {
    c.width = 0;
    return src;
  }
  const to = (t: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, t, q));
  const b = clear || small ? await to('image/webp', small ? 0.82 : 0.95) : null;
  const out = b?.type === 'image/webp' ? b : await to(clear ? 'image/png' : 'image/jpeg', small ? 0.82 : 0.93);
  // Safari guarda la memoria de cada lienzo hasta que se achica: sin esto, muchas fotos seguidas fallan en el iPad.
  c.width = 0;
  if (!out) throw new Error('No se pudo preparar esa imagen.');
  return out;
}
const tidy = (name: string) => name.replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
/** Con mala señal se intenta tres veces antes de rendirse. */
async function upTry(path: string, blob: Blob): Promise<void> {
  for (let n = 1; ; n++) {
    try {
      return await upCloud(path, blob);
    } catch (e) {
      if (n === 3) throw /fetch|network|load failed|timeout/i.test((e as Error).message) ? new Error('se cortó la señal. Sube lo mismo otra vez: solo entran las que faltan') : e;
      await new Promise((r) => setTimeout(r, n * 1200));
    }
  }
}
export type Added = { kind: 'sticker' | 'fondo'; art: Sticker; had: boolean };
/** Guarda una imagen en tu colección: decide si es sticker o fondo, la achica y no repite la que ya está. */
export async function addArt(src: Blob, path: string, have: Set<string>): Promise<Added> {
  const file = path.split('/').pop() ?? '';
  const save = async (kind: Added['kind'], id: string, blob: Blob): Promise<Added> => {
    const had = have.has(id);
    if (!had) await upTry(artPath(id), blob);
    have.add(id);
    when.set(artPath(id), had ? when.get(artPath(id)) ?? 0 : Date.now());
    // Ya está en tu nube: si el iPad no tiene espacio para la copia, no pasa nada.
    await putFile('sticker', id.slice(4), blob, id).catch(() => undefined);
    return { kind, art: kind === 'fondo' ? fondoOf(id.slice(4)) : stickerOf(id.slice(4)), had };
  };
  // Los del paquete ya vienen listos y con su grupo en el nombre.
  if (/^[a-z]+__[a-z0-9-]+\.webp$/.test(file) && src.size < 300_000) return save('sticker', `stk:${file}`, src);
  // Las casas llevan su estación en el nombre: van a fondos y no se vuelven a comprimir.
  if (/^casa-[a-z]+__[a-z0-9-]+\.webp$/.test(file) && src.size < 700_000) return save('fondo', `fdo:${file}`, src);
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await src.arrayBuffer())).slice(0, 4), (x) => (x % 36).toString(36)).join('');
  const im = new Image();
  const url = URL.createObjectURL(src);
  const c = document.createElement('canvas');
  try {
    im.src = url;
    await im.decode().catch(() => {
      throw new Error('no se pudo abrir la imagen');
    });
    const draw = (max: number) => {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      c.width = Math.max(1, Math.round(im.naturalWidth * k));
      c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) throw new Error('al dispositivo le falta memoria');
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, 0, 0, c.width, c.height);
      return g;
    };
    const to = (t: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, t, q));
    const pass = (max: number) => {
      const g = draw(max);
      const px = g.getImageData(0, 0, c.width, c.height);
      const kind = sortArt(px.data, c.width, c.height, path);
      g.putImageData(px, 0, 0);
      return kind;
    };
    const kind = pass(640);
    let blob: Blob | null;
    if (kind === 'fondo') {
      draw(1350);
      blob = await to('image/webp', 0.8);
      if (blob?.type !== 'image/webp') blob = await to('image/jpeg', 0.82);
    } else {
      blob = await to('image/webp', 0.82);
      // Safari no escribe WebP: sale en PNG, que pesa más, así que va un poco más pequeño.
      if (blob?.type !== 'image/webp') {
        pass(480);
        blob = await to('image/png');
      }
    }
    if (!blob) throw new Error('no se pudo preparar la imagen');
    const name = `${tidy(file) || kind}-${hash}1.${blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'}`;
    return await save(kind, kind === 'fondo' ? `fdo:${name}` : `stk:mios__${name}`, blob);
  } finally {
    URL.revokeObjectURL(url);
    c.width = 0;
  }
}
/** Una hoja con muchos stickers se corta sola en stickers sueltos. Si no es una hoja, devuelve null y sigue el camino normal. */
export async function addSheet(src: Blob, path: string, have: Set<string>): Promise<Added[] | null> {
  if (/^[a-z]+__/.test(path.split('/').pop() ?? '') || !/png|jpe?g|webp/.test(src.type)) return null;
  const url = URL.createObjectURL(src);
  const im = new Image();
  const c = document.createElement('canvas');
  try {
    im.src = url;
    await im.decode();
    if (Math.min(im.naturalWidth, im.naturalHeight) < 700) return null;
    const k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight));
    c.width = Math.round(im.naturalWidth * k);
    c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(im, 0, 0, c.width, c.height);
    const cut = splitSheet(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!cut) return null;
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await src.arrayBuffer())).slice(0, 5), (x) => (x % 36).toString(36)).join('');
    const out: Added[] = [];
    for (let i = 0; i < cut.length; i++) {
      const p = cut[i];
      const q = Math.min(1, 640 / Math.max(p.w, p.h));
      c.width = p.w;
      c.height = p.h;
      g.putImageData(new ImageData(new Uint8ClampedArray(p.px), p.w, p.h), 0, 0);
      const s = document.createElement('canvas');
      s.width = Math.max(1, Math.round(p.w * q));
      s.height = Math.max(1, Math.round(p.h * q));
      const z = s.getContext('2d');
      if (!z) throw new Error('al dispositivo le falta memoria');
      z.imageSmoothingQuality = 'high';
      z.drawImage(c, 0, 0, s.width, s.height);
      const to = (t: string, v?: number) => new Promise<Blob | null>((r) => s.toBlob(r, t, v));
      let blob = await to('image/webp', 0.86);
      if (blob?.type !== 'image/webp') blob = await to('image/png');
      s.width = 0;
      if (!blob) throw new Error('no se pudo preparar la imagen');
      const id = `stk:recortes__hoja-${hash}-${i + 1}-r${Math.round(p.ratio * 100)}${p.cut ? `-${p.cut}` : ''}.${blob.type === 'image/webp' ? 'webp' : 'png'}`;
      const had = have.has(id);
      if (!had) await upTry(artPath(id), blob);
      have.add(id);
      when.set(artPath(id), had ? when.get(artPath(id)) ?? 0 : Date.now());
      await putFile('sticker', id.slice(4), blob, id).catch(() => undefined);
      out.push({ kind: 'sticker', art: stickerOf(id.slice(4)), had });
    }
    return out;
  } catch (e) {
    if (e instanceof DOMException) return null; // no abrió: el camino normal explica por qué
    throw e;
  } finally {
    URL.revokeObjectURL(url);
    c.width = 0;
  }
}
export const localStickers = () => listFiles('sticker');

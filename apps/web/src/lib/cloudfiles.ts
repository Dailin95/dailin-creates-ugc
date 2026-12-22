/** Archivos pequeños de diseño en tu espacio privado (bucket `assets`): stickers, tu manera de editar y las fotos que usa. */
import { supabase } from './supabase';
import { getFile, listFiles, putFile, type StoredFile } from './mediastore';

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
  const { error } = await supabase.storage.from(BUCKET).upload(`${await me()}/${path}`, blob, { upsert: true, contentType: blob.type || 'application/octet-stream', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
}
export async function downCloud(path: string): Promise<Blob | null> {
  const { data, error } = await supabase.storage.from(BUCKET).download(`${await me()}/${path}`);
  return error ? null : data;
}
export async function dropCloud(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([`${await me()}/${path}`]);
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
export async function listStickers(): Promise<Sticker[]> {
  const { data, error } = await supabase.storage.from(BUCKET).list(`${await me()}/stickers`, { limit: 500, sortBy: { column: 'name', order: 'asc' } });
  if (error) throw new Error(error.message);
  const files = (data ?? []).map((x) => x.name).filter((n) => /\.(webp|png)$/.test(n));
  try {
    localStorage.setItem(LIST, JSON.stringify(files));
  } catch { /* sin almacenamiento */ }
  return files.map(stickerOf);
}

/** Un archivo por su id: primero el del dispositivo; si no está, el de tu espacio privado (y queda guardado aquí). */
export async function fetchFile(id: string): Promise<StoredFile | null> {
  const here = await getFile(id);
  if (here) return here;
  const stk = id.startsWith('stk:');
  const blob = await downCloud(stk ? `stickers/${id.slice(4)}` : `diseno/${id}`);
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
  if (k === 1 && !small && /jpeg|png|webp/.test(src.type)) return src;
  const to = (t: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, t, q));
  const b = clear || small ? await to('image/webp', small ? 0.82 : 0.95) : null;
  const out = b?.type === 'image/webp' ? b : await to(clear ? 'image/png' : 'image/jpeg', small ? 0.82 : 0.93);
  if (!out) throw new Error('No se pudo preparar esa imagen.');
  return out;
}
export async function addSticker(file: Blob, name: string): Promise<Sticker> {
  const blob = await fitImage(file, 640, true);
  const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sticker';
  const f = `mios__${slug}-${Date.now().toString(36).slice(-4)}1.${blob.type === 'image/webp' ? 'webp' : 'png'}`;
  await upCloud(`stickers/${f}`, blob);
  await putFile('sticker', f, blob, `stk:${f}`);
  return stickerOf(f);
}
export const localStickers = () => listFiles('sticker');

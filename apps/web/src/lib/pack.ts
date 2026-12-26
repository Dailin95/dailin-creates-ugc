/** Paquetes .zip y separación automática entre stickers y fondos. Todo pasa en el dispositivo. */
export type Item = { name: string; path: string; get: () => Promise<Blob> };
const TYPES: Record<string, string> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', heic: 'image/heic', heif: 'image/heif' };
export const isZip = (f: File) => /\.zip$/i.test(f.name) || /zip/i.test(f.type);

/** Lee un .zip, comprimido o no, por su índice. Las imágenes se sacan de una en una para no llenar la memoria del iPad. */
export async function openZip(file: Blob, more: Record<string, string> = {}): Promise<Item[]> {
  const types = { ...TYPES, ...more };
  const read = async (a: number, b: number) => {
    try {
      return await file.slice(a, b).arrayBuffer();
    } catch {
      throw new Error('No pude leer ese .zip. Si está en iCloud, ábrelo primero en Archivos para que se descargue.');
    }
  };
  const base = Math.max(0, file.size - 65_600);
  const tail = new DataView(await read(base, file.size));
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Ese archivo no es un .zip completo. Vuelve a descargarlo y prueba otra vez.');
  const count = tail.getUint16(e + 10, true);
  const size = tail.getUint32(e + 12, true);
  const start = tail.getUint32(e + 16, true);
  if (start === 0xffffffff || start + size > file.size) throw new Error('Ese .zip es demasiado grande. Divídelo en dos.');
  const buf = await read(start, start + size);
  const v = new DataView(buf);
  const out: Item[] = [];
  let locked = false;
  for (let i = 0, p = 0; i < count && p + 46 <= v.byteLength && v.getUint32(p, true) === 0x02014b50; i++) {
    const flags = v.getUint16(p + 8, true);
    const method = v.getUint16(p + 10, true);
    const packed = v.getUint32(p + 20, true);
    const n = v.getUint16(p + 28, true);
    const at = v.getUint32(p + 42, true);
    const path = new TextDecoder().decode(new Uint8Array(buf, p + 46, n));
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const name = path.split('/').pop() ?? '';
    const type = types[(name.split('.').pop() ?? '').toLowerCase()];
    // Las copias ocultas que mete la Mac no son imágenes.
    if (!type || name.startsWith('.') || path.startsWith('__MACOSX')) continue;
    if (flags & 1) {
      locked = true;
      continue;
    }
    out.push({
      name,
      path,
      get: async () => {
        const h = new DataView(await read(at, at + 30));
        const from = at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
        const raw = file.slice(from, from + packed);
        if (method === 0) return new Blob([raw], { type });
        if (method !== 8) throw new Error('Ese .zip usa una compresión que no puedo abrir.');
        if (typeof DecompressionStream === 'undefined') throw new Error('Tu iPad necesita una versión más nueva de iPadOS para abrir ese .zip. Ábrelo en Archivos y sube las imágenes.');
        const all = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
        return new Blob([all], { type });
      }
    });
  }
  if (!out.length) throw new Error(locked ? 'Ese .zip tiene contraseña. Ábrelo primero y sube las imágenes.' : 'No encontré imágenes en ese .zip. Sirven PNG, JPG y WebP.');
  return out;
}

const NAMED = /fondo|background|wallpaper|backdrop/i;
/** ¿Sticker o fondo? Con transparencia es sticker; una imagen llena es fondo. Un fondo blanco (o de cuadritos) falso se quita. Cambia `d`. */
export function sortArt(d: Uint8ClampedArray, w: number, h: number, path: string): 'sticker' | 'fondo' {
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 200) clear++;
  if (clear > w * h * 0.02) return 'sticker';
  if (NAMED.test(path) || h / w > 1.2 || w / h > 1.6) return 'fondo';
  const low = (i: number) => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const gray = (i: number) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - low(i) <= 10;
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const share = (min: number) => edge.filter((i) => gray(i) && low(i) >= min).length / edge.length;
  const min = share(242) > 0.97 ? 242 : share(185) > 0.97 ? 185 : 0;
  if (!min) return 'fondo';
  const seen = new Uint8Array(w * h);
  const todo: number[] = [];
  const push = (i: number) => {
    if (seen[i] || !gray(i) || low(i) < min) return;
    seen[i] = 1;
    todo.push(i);
  };
  edge.forEach(push);
  let n = 0;
  while (todo.length) {
    const i = todo.pop() as number;
    n++;
    const x = i % w;
    if (x) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  // Si casi todo es fondo, no había un objeto: es papel o textura.
  if (n > w * h * 0.95) return 'fondo';
  for (let i = 0; i < seen.length; i++) if (seen[i]) d[i * 4 + 3] = 0;
  return 'sticker';
}

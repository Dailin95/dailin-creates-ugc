import { supabase } from './supabase';
import { logoUrl } from './docs';

/**
 * Un logo de fondo transparente desaparece en los correos: en modo oscuro la tinta oscura queda sobre fondo oscuro, y Gmail
 * no deja elegir el fondo. Aquí el logo sale recortado y con su propio fondo dentro de la imagen (blanco, u oscuro si la
 * tinta es clara). Si la imagen no tiene transparencia devuelve null: se usa como está.
 */
export async function solidLogo(file: Blob, max = 900): Promise<Blob | null> {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth || 900, img.naturalHeight || 900));
    const w = Math.max(1, Math.round((img.naturalWidth || 900) * k));
    const h = Math.max(1, Math.round((img.naturalHeight || 900) * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    let clear = 0;
    let light = 0;
    let ink = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = d[i + 3];
        if (a < 128) clear++;
        if (a < 24) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        ink += a;
        light += a * (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      }
    // Unas esquinas redondeadas no son un logo transparente.
    if (x1 < 0 || clear < w * h * 0.12) return null;
    const cw = x1 - x0 + 1;
    const ch = y1 - y0 + 1;
    const pad = Math.max(cw, ch) * 0.07;
    const s = Math.min(1, max / (cw + pad * 2));
    const o = document.createElement('canvas');
    o.width = Math.round((cw + pad * 2) * s);
    o.height = Math.round((ch + pad * 2) * s);
    const og = o.getContext('2d')!;
    og.imageSmoothingQuality = 'high';
    og.fillStyle = light / ink > 170 ? '#1B1B17' : '#FFFFFF';
    og.beginPath();
    og.roundRect(0, 0, o.width, o.height, o.width * 0.035);
    og.fill();
    og.drawImage(c, x0, y0, cw, ch, pad * s, pad * s, cw * s, ch * s);
    return await new Promise((ok, no) => o.toBlob((b) => (b ? ok(b) : no(new Error('vacío'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Sube el logo ya listo y devuelve su ruta. */
export async function uploadLogo(png: Blob, folder: 'brand' | 'email' = 'brand'): Promise<string> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Sesión vencida');
  const path = `${u.user.id}/${folder}/logo-${Date.now()}.png`;
  const { error } = await supabase.storage.from('portfolio').upload(path, png, { contentType: 'image/png' });
  if (error) throw new Error(error.message);
  return path;
}

/** Un logo guardado antes con fondo transparente: devuelve la ruta de su versión con fondo, o la misma si ya estaba bien. */
export async function solidPath(path: string, folder?: 'brand' | 'email'): Promise<string> {
  const r = await fetch(logoUrl(path));
  if (!r.ok) return path;
  const png = await solidLogo(await r.blob());
  return png ? uploadLogo(png, folder) : path;
}

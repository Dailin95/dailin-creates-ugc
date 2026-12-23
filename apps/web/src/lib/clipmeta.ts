// Metadatos de un clip leídos en el propio navegador (sin subir nada a ningún servidor).
export type ClipMeta = { kind: 'video' | 'photo'; duration: number | null; width: number; height: number; thumb: string | null };

function drawThumb(src: CanvasImageSource, w: number, h: number): string | null {
  const targetW = 240;
  const scale = targetW / w;
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}

export async function readMeta(file: File): Promise<ClipMeta> {
  if (file.type.startsWith('image/')) {
    try {
      const bmp = await createImageBitmap(file);
      const thumb = drawThumb(bmp, bmp.width, bmp.height);
      const meta: ClipMeta = { kind: 'photo', duration: null, width: bmp.width, height: bmp.height, thumb };
      bmp.close();
      return meta;
    } catch {
      return { kind: 'photo', duration: null, width: 0, height: 0, thumb: null };
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<ClipMeta>((resolve) => {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'metadata';
      const fallback = () => resolve({ kind: 'video', duration: null, width: 0, height: 0, thumb: null });
      const timer = setTimeout(fallback, 15000);
      v.onerror = () => {
        clearTimeout(timer);
        fallback();
      };
      v.onloadedmetadata = () => {
        v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
      };
      v.onseeked = () => {
        clearTimeout(timer);
        const w = v.videoWidth || 1;
        const h = v.videoHeight || 1;
        resolve({ kind: 'video', duration: Number.isFinite(v.duration) ? v.duration : null, width: w, height: h, thumb: drawThumb(v, w, h) });
      };
      // Siempre es una dirección local (blob:) creada por el navegador, sin caracteres que escapar.
      v.src = encodeURI(url);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

export function slug(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'clip'
  );
}

/** Nombre automático: 2026-12-20_0740_microfono_03_12s.mov */
export function autoName(file: File, project: string, n: number, meta: ClipMeta): string {
  const d = new Date(file.lastModified || Date.now());
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}${pad(d.getMinutes())}`;
  const ext = (file.name.split('.').pop() || (meta.kind === 'photo' ? 'jpg' : 'mp4')).toLowerCase();
  const dur = meta.duration ? `_${Math.round(meta.duration)}s` : '';
  return `${date}_${time}_${slug(project)}_${pad(n)}${dur}.${ext}`;
}

export function fmtDur(s: number | null) {
  if (s == null) return '';
  const m = Math.floor(s / 60);
  return `${m}:${pad(Math.round(s % 60))}`;
}

export function fmtSize(b: number | null) {
  if (!b) return '';
  return b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`;
}

/** Un clip de menos de 720 px de ancho se estira y se ve borroso en un video de 1080. Suele venir de WhatsApp o Messenger. */
export const isLowRes = (c: { width?: number | null; height?: number | null }): boolean => Boolean(c.width && c.height && Math.min(c.width, c.height) < 700);

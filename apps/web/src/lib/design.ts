// Motor de diseño compartido por Portadas/Carruseles y «1 video → 6 piezas».
import { fontOf } from './substyle';
import { getFile, uid } from './mediastore';

export type TextRole = 'title' | 'body' | 'small' | 'number' | 'handle';
export type TextL = {
  id: string;
  type: 'text';
  text: string;
  font: string;
  size: number; // % del ancho
  color: string;
  x: number; // % del ancho (centro)
  y: number; // % del alto (centro)
  rot: number;
  upper: boolean;
  outline: boolean;
  shadow: boolean;
  bg: 'none' | 'pill' | 'box';
  bgColor: string;
  behind: boolean;
  role?: TextRole;
};
export type ImgL = { id: string; type: 'img'; fileId: string; origId: string; x: number; y: number; w: number; rot: number; opacity: number; flip: boolean; cut: boolean };
export type Layer = TextL | ImgL;
export type Bg = { kind: 'color' | 'grad' | 'img'; color: string; color2: string; fileId: string; zoom: number; ox: number; oy: number };
/** `script`: lo que dices o explicas en esa diapositiva (guion del carrusel). */
export type Slide = { id: string; bg: Bg; layers: Layer[]; script?: string };
export type SizeKey = '916' | '45' | '11';
export type Doc = { size: SizeKey; slides: Slide[]; cur: number; script?: string };
export type DesignMode = 'cover' | 'carousel';

export const SIZES: Record<SizeKey, { w: number; h: number; label: string }> = {
  '916': { w: 1080, h: 1920, label: 'Reel / TikTok 9:16' },
  '45': { w: 1080, h: 1350, label: 'Instagram 4:5' },
  '11': { w: 1080, h: 1080, label: 'Cuadrado 1:1' }
};

// ---------- Mi estilo ----------
export type Brand = {
  titleFont: string;
  bodyFont: string;
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  upper: boolean;
  textBg: 'none' | 'pill' | 'box';
  handle: string;
};
export const DEFAULT_BRAND: Brand = {
  titleFont: 'fraunces',
  bodyFont: 'dmsans',
  bg: '#FAF3E3',
  bg2: '#F4B6D2',
  ink: '#14110E',
  accent: '#FF3E8A',
  upper: false,
  textBg: 'none',
  handle: '@dailincreatesugc'
};
const BRAND_KEY = 'dc_brand_v1';
export function loadBrand(): Brand {
  try {
    const raw = localStorage.getItem(BRAND_KEY);
    if (raw) return { ...DEFAULT_BRAND, ...(JSON.parse(raw) as Partial<Brand>) };
  } catch {
    /* sin almacenamiento */
  }
  return { ...DEFAULT_BRAND };
}
export function saveBrand(b: Brand) {
  try {
    localStorage.setItem(BRAND_KEY, JSON.stringify(b));
  } catch {
    /* ignorar */
  }
}
export const swatchesFor = (b: Brand) => [...new Set([b.bg, b.bg2, b.accent, b.ink, '#FFFFFF', '#FFFDF7', '#F6D66B', '#B7C77A'])];

export const newBg = (b: Brand = loadBrand()): Bg => ({ kind: 'color', color: b.bg, color2: b.bg2, fileId: '', zoom: 1, ox: 0, oy: 0 });
export const photoBg = (fileId: string, b: Brand = loadBrand()): Bg => ({ ...newBg(b), kind: 'img', fileId });
export const newSlide = (b: Brand = loadBrand()): Slide => ({ id: uid(), bg: newBg(b), layers: [] });

/** Un texto con el estilo de la marca según su papel. `onPhoto`: va sobre una foto. */
export function brandText(b: Brand, role: TextRole, text: string, at: Partial<TextL> = {}, onPhoto = false): TextL {
  const base: TextL = {
    id: uid(), type: 'text', text, font: b.bodyFont, size: 5, color: b.ink, x: 50, y: 50, rot: 0,
    upper: false, outline: false, shadow: false, bg: 'none', bgColor: b.accent, behind: false, role
  };
  const r = styleFor(b, role, onPhoto);
  return { ...base, ...r, ...at };
}
function styleFor(b: Brand, role: TextRole, onPhoto: boolean): Partial<TextL> {
  if (role === 'title') {
    if (onPhoto) return { font: b.titleFont, size: 9, color: b.textBg === 'none' ? '#FFFFFF' : b.ink, upper: b.upper, bg: b.textBg === 'none' ? 'none' : b.textBg, bgColor: b.textBg === 'none' ? b.accent : '#FFFFFF', shadow: b.textBg === 'none' };
    return { font: b.titleFont, size: 9, color: b.ink, upper: b.upper, bg: b.textBg, bgColor: b.bg2 };
  }
  if (role === 'number') return { font: b.titleFont, size: 14, color: b.accent, upper: false, bg: 'none' };
  if (role === 'handle') return { font: b.bodyFont, size: 3, color: onPhoto ? '#FFFFFF' : b.ink, upper: false, bg: 'none', shadow: onPhoto };
  if (role === 'small') return onPhoto ? { font: b.bodyFont, size: 3.6, color: b.ink, upper: true, bg: 'pill', bgColor: b.accent } : { font: b.bodyFont, size: 3.6, color: b.accent, upper: true, bg: 'none' };
  return onPhoto ? { font: b.bodyFont, size: 5, color: b.ink, bg: 'box', bgColor: '#FFFFFF' } : { font: b.bodyFont, size: 5, color: b.ink, bg: 'none' };
}
function roleOf(l: TextL): TextRole {
  if (l.role) return l.role;
  if (/^@\S+$/.test(l.text.trim())) return 'handle';
  if (/^\d{1,2}$/.test(l.text.trim())) return 'number';
  return l.size >= 7.5 ? 'title' : l.size <= 3.8 ? 'small' : 'body';
}
/** Pone tu estilo en todo el diseño: fondos de color, letras y colores. Respeta posiciones, tamaños y fotos. */
export function applyBrand(d: Doc, b: Brand): Doc {
  return {
    ...d,
    slides: d.slides.map((s) => {
      const onPhoto = s.bg.kind === 'img' || s.layers.some((l) => l.type === 'img' && l.w >= 90);
      const bg: Bg = s.bg.kind === 'img' ? s.bg : { ...s.bg, color: b.bg, color2: b.bg2 };
      const layers = s.layers.map((l) => {
        if (l.type !== 'text') return l;
        const role = roleOf(l);
        const st = styleFor(b, role, onPhoto && !l.behind);
        const keep = l.behind ? { color: l.color, bg: l.bg } : {};
        return { ...l, ...st, size: l.size, ...keep, role } as TextL;
      });
      return { ...s, bg, layers };
    })
  };
}
/** Toma tu estilo de lo que ya diseñaste: letra y colores del texto elegido y el fondo de la diapositiva. */
export function brandFromText(b: Brand, l: TextL, s: Slide): Brand {
  const role = roleOf(l);
  const next: Brand = { ...b };
  if (role === 'title' || role === 'number') {
    next.titleFont = l.font;
    next.upper = l.upper;
    next.textBg = l.bg;
  } else next.bodyFont = l.font;
  if (role === 'number' || role === 'small') next.accent = l.color;
  else if (s.bg.kind !== 'img') next.ink = l.color;
  if (l.bg !== 'none' && role !== 'small') next.bg2 = l.bgColor;
  if (s.bg.kind !== 'img') {
    next.bg = s.bg.color;
    if (s.bg.kind === 'grad') next.bg2 = s.bg.color2;
  }
  return next;
}

// ---------- Guardar en el dispositivo ----------
const KEY = (m: string) => `dc_design_v1_${m}`;
export function loadDoc(mode: DesignMode): Doc {
  try {
    const raw = localStorage.getItem(KEY(mode));
    if (raw) {
      const d = JSON.parse(raw) as Doc;
      if (d && Array.isArray(d.slides) && d.slides.length) return { ...d, cur: Math.min(d.cur ?? 0, d.slides.length - 1) };
    }
  } catch {
    /* sin almacenamiento */
  }
  return { size: mode === 'cover' ? '916' : '45', slides: [newSlide()], cur: 0 };
}
export function saveDoc(mode: DesignMode, d: Doc) {
  try {
    localStorage.setItem(KEY(mode), JSON.stringify(d));
  } catch {
    /* ignorar */
  }
}
const OPEN_KEY = 'dc_design_open';
/** Deja un diseño listo para abrirlo en Portadas y carruseles. */
export function queueOpen(mode: DesignMode, d: Doc) {
  try {
    sessionStorage.setItem(OPEN_KEY, JSON.stringify({ mode, doc: d }));
  } catch {
    /* ignorar */
  }
}
export function peekOpen(): { mode: DesignMode; doc: Doc } | null {
  try {
    const raw = sessionStorage.getItem(OPEN_KEY);
    return raw ? (JSON.parse(raw) as { mode: DesignMode; doc: Doc }) : null;
  } catch {
    return null;
  }
}
export function takeOpen(mode: DesignMode): Doc | null {
  const p = peekOpen();
  if (!p || p.mode !== mode) return null;
  try {
    sessionStorage.removeItem(OPEN_KEY);
  } catch {
    /* ignorar */
  }
  return p.doc;
}

// ---------- Dibujo ----------
/** Los textos «detrás de mí» se dibujan justo antes del primer recorte. */
export function order(layers: Layer[]): Layer[] {
  if (!layers.some((l) => l.type === 'img' && l.cut)) return layers;
  const behind = layers.filter((l) => l.type === 'text' && l.behind);
  const rest = layers.filter((l) => !(l.type === 'text' && l.behind));
  const i = rest.findIndex((l) => l.type === 'img' && l.cut);
  rest.splice(i, 0, ...behind);
  return rest;
}

type Lay = { lines: string[]; fs: number; lh: number; w: number; h: number };
export function layoutText(g: CanvasRenderingContext2D, l: TextL, W: number): Lay {
  const fs = (W * l.size) / 100;
  const f = fontOf(l.font);
  g.font = `${f.weight} ${fs}px ${f.css}`;
  const raw = (l.upper ? l.text.toUpperCase() : l.text).split('\n');
  const maxW = W * 0.84;
  const lines: string[] = [];
  for (const para of raw) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && g.measureText(t).width > maxW) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    lines.push(cur);
  }
  const lh = fs * 1.18;
  let w = 0;
  for (const ln of lines) w = Math.max(w, g.measureText(ln).width);
  return { lines, fs, lh, w, h: lines.length * lh };
}

export type GetImg = (id: string) => HTMLImageElement | undefined;

export function boundsOf(g: CanvasRenderingContext2D, l: Layer, W: number, getImg: GetImg): { w: number; h: number } {
  if (l.type === 'text') {
    const t = layoutText(g, l, W);
    return { w: t.w + t.fs * 0.6, h: t.h + t.fs * 0.3 };
  }
  const im = getImg(l.fileId);
  const w = (l.w * W) / 100;
  return { w, h: im ? (w * im.naturalHeight) / im.naturalWidth : w };
}

export function renderSlide(g: CanvasRenderingContext2D, s: Slide, W: number, H: number, getImg: GetImg, selId: string | null) {
  if (s.bg.kind === 'color') {
    g.fillStyle = s.bg.color;
    g.fillRect(0, 0, W, H);
  } else if (s.bg.kind === 'grad') {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, s.bg.color);
    gr.addColorStop(1, s.bg.color2);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = s.bg.color;
    g.fillRect(0, 0, W, H);
    const im = getImg(s.bg.fileId);
    if (im) {
      const k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * s.bg.zoom;
      const w = im.naturalWidth * k;
      const h = im.naturalHeight * k;
      g.drawImage(im, (W - w) / 2 + (s.bg.ox / 100) * W, (H - h) / 2 + (s.bg.oy / 100) * H, w, h);
    }
  }
  for (const l of order(s.layers)) {
    g.save();
    g.translate((l.x / 100) * W, (l.y / 100) * H);
    g.rotate((l.rot * Math.PI) / 180);
    if (l.type === 'img') {
      const im = getImg(l.fileId);
      if (im) {
        const w = (l.w * W) / 100;
        const h = (w * im.naturalHeight) / im.naturalWidth;
        g.globalAlpha = l.opacity;
        if (l.flip) g.scale(-1, 1);
        g.drawImage(im, -w / 2, -h / 2, w, h);
      }
    } else {
      const t = layoutText(g, l, W);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      const top = -t.h / 2;
      t.lines.forEach((ln, i) => {
        const y = top + (i + 0.5) * t.lh;
        if (l.bg !== 'none' && ln) {
          const mw = g.measureText(ln).width;
          const pad = t.fs * 0.3;
          g.fillStyle = l.bgColor;
          if (l.bg === 'pill') {
            g.beginPath();
            g.roundRect(-mw / 2 - pad, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1, t.fs * 0.4);
            g.fill();
          } else g.fillRect(-mw / 2 - pad, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1);
        }
        if (l.outline) {
          g.lineWidth = t.fs * 0.16;
          g.strokeStyle = '#000';
          g.strokeText(ln, 0, y);
        }
        if (l.shadow) {
          g.shadowColor = 'rgba(0,0,0,0.6)';
          g.shadowBlur = t.fs * 0.2;
          g.shadowOffsetY = t.fs * 0.05;
        }
        g.fillStyle = l.color;
        g.fillText(ln, 0, y);
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
        g.shadowOffsetY = 0;
      });
    }
    g.restore();
  }
  const sel = selId ? s.layers.find((l) => l.id === selId) : undefined;
  if (sel) {
    const b = boundsOf(g, sel, W, getImg);
    g.save();
    g.translate((sel.x / 100) * W, (sel.y / 100) * H);
    g.rotate((sel.rot * Math.PI) / 180);
    g.lineWidth = 5;
    g.strokeStyle = '#E6247C';
    g.setLineDash([18, 12]);
    g.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    g.restore();
  }
}

// ---------- Imágenes guardadas en el dispositivo ----------
export function makeImgCache() {
  const imgs = new Map<string, HTMLImageElement>();
  const loading = new Map<string, Promise<HTMLImageElement | null>>();
  const load = (id: string): Promise<HTMLImageElement | null> => {
    if (!id) return Promise.resolve(null);
    let p = loading.get(id);
    if (!p) {
      p = (async () => {
        const f = await getFile(id);
        if (!f) return null;
        const im = new Image();
        im.src = URL.createObjectURL(f.blob);
        try {
          await im.decode();
        } catch {
          return null;
        }
        imgs.set(id, im);
        return im;
      })();
      loading.set(id, p);
    }
    return p;
  };
  const forget = (id: string) => {
    imgs.delete(id);
    loading.delete(id);
  };
  const get: GetImg = (id) => imgs.get(id);
  return { load, get, forget, imgs };
}
export type ImgCache = ReturnType<typeof makeImgCache>;

export function slideImgIds(s: Slide): string[] {
  const ids = new Set<string>();
  if (s.bg.kind === 'img' && s.bg.fileId) ids.add(s.bg.fileId);
  for (const l of s.layers) if (l.type === 'img') ids.add(l.fileId);
  return [...ids];
}

export async function renderBlob(s: Slide, size: SizeKey, cache: ImgCache): Promise<Blob> {
  const { w: W, h: H } = SIZES[size];
  await Promise.all(slideImgIds(s).map(cache.load));
  await document.fonts?.ready;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  renderSlide(g, s, W, H, cache.get, null);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen.'))), 'image/png'));
}

/** Guarda las imágenes con la hoja de compartir (iPhone/iPad) o las descarga. */
export async function exportPngs(slides: Slide[], size: SizeKey, base: string, cache: ImgCache): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blobs = await Promise.all(slides.map((s) => renderBlob(s, size, cache)));
  const fs = blobs.map((b, i) => new File([b], slides.length > 1 ? `${base}-${i + 1}.png` : `${base}.png`, { type: 'image/png' }));
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare && nav.canShare({ files: fs })) {
    try {
      await nav.share({ files: fs });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  fs.forEach((f, i) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    setTimeout(() => a.click(), i * 400);
  });
  return 'downloaded';
}

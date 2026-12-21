// Motor de diseño compartido por Portadas/Carruseles y «1 video → 6 piezas».
import { fontOf } from './substyle';
import { getFile, uid } from './mediastore';

export type TextRole = 'title' | 'body' | 'small' | 'number' | 'handle' | 'label' | 'deco';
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
  bg: 'none' | 'pill' | 'box' | 'card';
  bgColor: string;
  behind: boolean;
  role?: TextRole;
  align?: 'center' | 'left';
};
/** `cover`: llena el cuadro y recorta. `whole`: foto completa. `auto`: elige según cuánto se perdería. */
export type Fit = 'cover' | 'whole' | 'auto';
export type ImgL = { id: string; type: 'img'; fileId: string; origId: string; x: number; y: number; w: number; rot: number; opacity: number; flip: boolean; cut: boolean; frame?: 'none' | 'polaroid'; fit?: Fit };
export type Layer = TextL | ImgL;
export type Bg = { kind: 'color' | 'grad' | 'img'; color: string; color2: string; fileId: string; zoom: number; ox: number; oy: number; fit?: 'cover' | 'whole' | 'blur' };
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
export type Look = 'mia' | 'pop' | 'editorial' | 'scrapbook' | 'butter';
export type Brand = {
  look: Look;
  script: string; // letra de acentos a mano
  star: string; // color de estrellitas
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
  look: 'mia',
  script: 'caveat',
  star: '#F6D66B',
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
/** Estilos sacados de tus referencias de Pinterest. Elegir uno rellena letras y colores; luego puedes ajustarlos. */
export const LOOKS: Record<Look, { label: string; note: string; brand: Omit<Brand, 'handle' | 'look'> }> = {
  mia: { label: 'Mi marca', note: 'Crema, rosa y Fraunces', brand: { script: 'caveat', star: '#F6D66B', titleFont: 'fraunces', bodyFont: 'dmsans', bg: '#FAF3E3', bg2: '#F4B6D2', ink: '#14110E', accent: '#FF3E8A', upper: false, textBg: 'none' } },
  pop: { label: 'Rosa pop', note: 'Foto, letra gruesa, etiquetas rosas y estrellitas', brand: { script: 'caveat', star: '#F7C531', titleFont: 'montserrat', bodyFont: 'poppins', bg: '#EFEAE4', bg2: '#F7D6E4', ink: '#1A1A1A', accent: '#EC4C8F', upper: false, textBg: 'none' } },
  editorial: { label: 'Editorial burdeos', note: 'Burdeos, azul cielo y letra a mano', brand: { script: 'dancing', star: '#E9C46A', titleFont: 'poppins', bodyFont: 'dmsans', bg: '#F6EFE2', bg2: '#CFE0F2', ink: '#6B1E2A', accent: '#6B1E2A', upper: false, textBg: 'none' } },
  scrapbook: { label: 'Libreta', note: 'Notas de papel, letra a mano y pegatinas', brand: { script: 'caveat', star: '#F2B705', titleFont: 'poppins', bodyFont: 'caveat', bg: '#FFF8E7', bg2: '#FFE27A', ink: '#1A1A1A', accent: '#F2B705', upper: false, textBg: 'none' } },
  butter: { label: 'Mantequilla y azul', note: 'Amarillo suave, azul marino y polaroids', brand: { script: 'caveat', star: '#F2C94C', titleFont: 'playfair', bodyFont: 'montserrat', bg: '#F8EDB5', bg2: '#FFF7D6', ink: '#1F3A6B', accent: '#2F5AA8', upper: false, textBg: 'none' } }
};
export const withLook = (b: Brand, look: Look): Brand => ({ ...b, ...LOOKS[look].brand, look });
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
  const lk = b.look ?? 'mia';
  const light = onPhoto ? '#FFFFFF' : b.ink;
  if (role === 'deco') return { font: 'dmsans', size: 6, color: b.star, bg: 'none', upper: false, shadow: false };
  if (role === 'label') {
    if (lk === 'pop' || lk === 'mia') return { font: b.bodyFont, size: 3.8, color: '#FFFFFF', upper: false, bg: 'box', bgColor: b.accent, shadow: false };
    if (lk === 'scrapbook') return { font: b.script, size: 5.5, color: b.ink, upper: false, bg: 'box', bgColor: b.bg2, shadow: false };
    return { font: b.script, size: 5.5, color: onPhoto ? '#FFFFFF' : b.accent, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (role === 'title') {
    if (lk === 'pop') return { font: b.titleFont, size: 12, color: light, upper: false, bg: 'none', shadow: onPhoto, align: 'left' };
    if (lk === 'editorial') return { font: b.titleFont, size: 10.5, color: light, upper: false, bg: 'none', shadow: onPhoto };
    if (lk === 'scrapbook') return { font: b.titleFont, size: 10, color: light, upper: false, bg: 'none', shadow: onPhoto };
    if (lk === 'butter') return { font: b.titleFont, size: 10.5, color: onPhoto ? '#FFFFFF' : b.ink, upper: false, bg: 'none', shadow: onPhoto };
    if (onPhoto) return { font: b.titleFont, size: 9, color: b.textBg === 'none' ? '#FFFFFF' : b.ink, upper: b.upper, bg: b.textBg === 'none' ? 'none' : b.textBg, bgColor: b.textBg === 'none' ? b.accent : '#FFFFFF', shadow: b.textBg === 'none' };
    return { font: b.titleFont, size: 9, color: b.ink, upper: b.upper, bg: b.textBg, bgColor: b.bg2 };
  }
  if (role === 'number') return { font: b.titleFont, size: 14, color: b.accent, upper: false, bg: 'none' };
  if (role === 'handle') return { font: b.bodyFont === 'caveat' ? 'dmsans' : b.bodyFont, size: 2.8, color: onPhoto ? '#FFFFFF' : b.ink, upper: false, bg: 'none', shadow: onPhoto };
  if (role === 'small') return onPhoto ? { font: b.bodyFont, size: 3.6, color: b.ink, upper: true, bg: 'pill', bgColor: b.accent } : { font: b.bodyFont, size: 3.6, color: b.accent, upper: true, bg: 'none' };
  // body
  if (lk === 'scrapbook') return { font: b.bodyFont, size: 6.5, color: '#1A1A1A', bg: 'card', bgColor: '#FFFFFF', shadow: false };
  if (lk === 'pop' && onPhoto) return { font: b.bodyFont, size: 4.6, color: '#1A1A1A', bg: 'card', bgColor: '#FFFFFF', shadow: false };
  return onPhoto ? { font: b.bodyFont, size: 5, color: b.ink, bg: 'box', bgColor: '#FFFFFF' } : { font: b.bodyFont, size: 5, color: b.ink, bg: 'none' };
}
function roleOf(l: TextL): TextRole {
  if (l.role) return l.role;
  if (/^@\S+$/.test(l.text.trim())) return 'handle';
  if (/^\d{1,2}$/.test(l.text.trim())) return 'number';
  if (/^[★✦✶✨♥]+$/.test(l.text.trim())) return 'deco';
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
    next.textBg = l.bg === 'card' ? 'none' : l.bg;
  } else next.bodyFont = l.font;
  if (role === 'number' || role === 'small') next.accent = l.color;
  else if (s.bg.kind !== 'img') next.ink = l.color;
  if (l.bg !== 'none' && l.bg !== 'card' && role !== 'small') next.bg2 = l.bgColor;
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
  const maxW = W * (l.bg === 'card' ? 0.7 : 0.84);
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
    if (l.bg === 'card') return { w: Math.max(t.w, W * 0.62) + t.fs * 2.4, h: t.h + t.fs * 3 };
    return { w: t.w + t.fs * 0.6, h: t.h + t.fs * 0.3 };
  }
  const im = getImg(l.fileId);
  const w = (l.w * W) / 100;
  if (l.frame === 'polaroid') return { w: w * 1.1, h: w * 1.1 + w * 0.26 };
  return { w, h: im ? (w * im.naturalHeight) / im.naturalWidth : w };
}

/** Dibuja solo las capas (sin fondo): sirve para poner títulos con tu estilo encima de un video. */
export function renderLayers(g: CanvasRenderingContext2D, layers: Layer[], W: number, H: number, getImg: GetImg) {
  for (const l of order(layers)) {
    g.save();
    g.translate((l.x / 100) * W, (l.y / 100) * H);
    g.rotate((l.rot * Math.PI) / 180);
    if (l.type === 'img') {
      const im = getImg(l.fileId);
      if (im && l.frame === 'polaroid') {
        // foto recortada a 10:11 dentro de un marco blanco, con sombra y cinta arriba
        const w = (l.w * W) / 100;
        const h = w * 1.1;
        const p = w * 0.05;
        g.globalAlpha = l.opacity;
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.25)';
        g.shadowBlur = w * 0.04;
        g.shadowOffsetY = w * 0.012;
        g.fillStyle = '#FFFFFF';
        g.fillRect(-w / 2 - p, -h / 2 - p - w * 0.08, w + p * 2, h + p * 2 + w * 0.16);
        g.restore();
        const ir = im.naturalWidth / im.naturalHeight;
        const sw = ir > 1 / 1.1 ? im.naturalHeight / 1.1 : im.naturalWidth;
        const sh = ir > 1 / 1.1 ? im.naturalHeight : im.naturalWidth * 1.1;
        g.save();
        if (l.flip) g.scale(-1, 1);
        g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, -w / 2, -h / 2 - w * 0.08, w, h);
        g.restore();
        g.save();
        g.fillStyle = 'rgba(250,243,227,0.85)';
        g.rotate(-0.06);
        g.fillRect(-w * 0.16, -h / 2 - p - w * 0.08 - w * 0.05, w * 0.32, w * 0.09);
        g.restore();
      } else if (im) {
        const w = (l.w * W) / 100;
        const h = (w * im.naturalHeight) / im.naturalWidth;
        g.globalAlpha = l.opacity;
        if (l.flip) g.scale(-1, 1);
        g.drawImage(im, -w / 2, -h / 2, w, h);
      }
    } else {
      const t = layoutText(g, l, W);
      const left = l.align === 'left';
      g.textAlign = left ? 'left' : 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      const top = -t.h / 2;
      const lx = left ? -t.w / 2 : 0;
      if (l.bg === 'card') {
        // tarjeta tipo nota/app: blanca, redondeada, con sombra y tres puntitos
        const cw = Math.max(t.w, W * 0.62) + t.fs * 2.4;
        const ch = t.h + t.fs * 3;
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.18)';
        g.shadowBlur = t.fs * 0.9;
        g.shadowOffsetY = t.fs * 0.25;
        g.fillStyle = l.bgColor;
        g.beginPath();
        g.roundRect(-cw / 2, -ch / 2, cw, ch, t.fs * 0.9);
        g.fill();
        g.restore();
        ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, k) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(-cw / 2 + t.fs * (0.9 + k * 0.55), -ch / 2 + t.fs * 0.8, t.fs * 0.17, 0, Math.PI * 2);
          g.fill();
        });
      }
      t.lines.forEach((ln, i) => {
        const y = top + (i + 0.5) * t.lh + (l.bg === 'card' ? t.fs * 0.4 : 0);
        if (l.bg !== 'none' && l.bg !== 'card' && ln) {
          const mw = g.measureText(ln).width;
          const pad = t.fs * 0.3;
          g.fillStyle = l.bgColor;
          const bx = left ? lx - pad : -mw / 2 - pad;
          if (l.bg === 'pill') {
            g.beginPath();
            g.roundRect(bx, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1, t.fs * 0.4);
            g.fill();
          } else g.fillRect(bx, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1);
        }
        if (l.outline) {
          g.lineWidth = t.fs * 0.16;
          g.strokeStyle = '#000';
          g.strokeText(ln, lx, y);
        }
        if (l.shadow) {
          g.shadowColor = 'rgba(0,0,0,0.6)';
          g.shadowBlur = t.fs * 0.2;
          g.shadowOffsetY = t.fs * 0.05;
        }
        g.fillStyle = l.color;
        g.fillText(ln, lx, y);
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
        g.shadowOffsetY = 0;
      });
    }
    g.restore();
  }
}

/** Copia desenfocada de la foto que llena el cuadro. Se reduce y se amplía porque Safari no siempre admite `filter` en canvas. */
function drawBlurFill(g: CanvasRenderingContext2D, im: HTMLImageElement, W: number, H: number) {
  let c = document.createElement('canvas');
  c.width = Math.round(W / 4);
  c.height = Math.round(H / 4);
  let q = c.getContext('2d');
  if (!q) return;
  q.imageSmoothingQuality = 'high';
  const k = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight) * 1.08;
  const w = im.naturalWidth * k;
  const h = im.naturalHeight * k;
  q.drawImage(im, (c.width - w) / 2, (c.height - h) / 2, w, h);
  const step = (cw: number, ch: number) => {
    const n = document.createElement('canvas');
    n.width = Math.max(1, Math.round(cw));
    n.height = Math.max(1, Math.round(ch));
    q = n.getContext('2d');
    if (!q) return;
    q.imageSmoothingQuality = 'high';
    q.drawImage(c, 0, 0, n.width, n.height);
    c = n;
  };
  for (const d of [8, 16, 32, 64, 32, 16, 8, 4]) step(W / d, H / d);
  g.save();
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, W, H);
  g.restore();
}

/** Ancho (en % del lienzo) para que la foto llene todo el cuadro, o quepa entera. */
export function fitWidth(im: HTMLImageElement, W: number, H: number, mode: 'cover' | 'whole'): number {
  const full = (100 * im.naturalWidth * H) / (im.naturalHeight * W); // ancho cuando el alto queda justo
  return mode === 'cover' ? Math.max(100, full) : Math.min(100, full);
}
/** Llena el cuadro solo si se recorta muy poco (hasta 8 %); si no, la foto va completa. */
export function autoFit(im: HTMLImageElement, W: number, H: number): 'cover' | 'whole' {
  const a = im.naturalWidth / im.naturalHeight;
  const b = W / H;
  return Math.min(a / b, b / a) >= 0.92 ? 'cover' : 'whole';
}
/** Foto sin fondo y sin la original debajo: no lleva relleno desenfocado. */
const isolated = (s: Slide, l: ImgL) =>
  l.fileId !== l.origId && !s.layers.some((x) => x.type === 'img' && x.fileId === l.origId);

/** Ajusta una foto (y su recorte de «Texto detrás de mí») al cuadro. */
export function fitPhoto(s: Slide, l: ImgL, W: number, H: number, fit: Fit, getImg: GetImg): Slide {
  const im = getImg(l.fileId);
  if (!im) return s;
  const mode = fit === 'auto' ? autoFit(im, W, H) : fit;
  const w = fitWidth(im, W, H, mode);
  const alone = isolated(s, l);
  const same = (x: Layer) => x.id === l.id || (!alone && x.type === 'img' && x.origId === l.origId && x.w === l.w && x.x === l.x && x.y === l.y);
  const layers = s.layers.map((x) => (same(x) ? ({ ...x, w, x: 50, y: 50, rot: 0, fit } as Layer) : x));
  const needsFill = mode === 'whole' && !alone && l.frame !== 'polaroid';
  return { ...s, layers, bg: needsFill ? { ...s.bg, kind: 'img', fileId: l.origId, fit: 'blur' } : s.bg };
}

/** Al cambiar de tamaño, vuelve a ajustar las fotos que ocupaban el cuadro. Los stickers y fotos pequeñas no se tocan. */
export function refitSlide(s: Slide, from: SizeKey, to: SizeKey, getImg: GetImg): Slide {
  const a = SIZES[from];
  const b = SIZES[to];
  let out = s;
  for (const l of s.layers) {
    if (l.type !== 'img' || l.frame === 'polaroid') continue;
    const im = getImg(l.fileId);
    if (!im) continue;
    const hPct = (l.w * a.w * im.naturalHeight) / (im.naturalWidth * a.h);
    if (!l.fit && (isolated(s, l) || (l.w < 98 && hPct < 98))) continue;
    const now = out.layers.find((x) => x.id === l.id) as ImgL;
    if (now.w !== l.w || now.x !== l.x || now.y !== l.y) continue; // ya se ajustó junto con su original
    out = fitPhoto(out, now, b.w, b.h, l.fit ?? 'auto', getImg);
  }
  return out;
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
    if (im && s.bg.fit === 'blur') drawBlurFill(g, im, W, H);
    else if (im) {
      const whole = s.bg.fit === 'whole';
      if (whole) drawBlurFill(g, im, W, H);
      const k = (whole ? Math.min : Math.max)(W / im.naturalWidth, H / im.naturalHeight) * s.bg.zoom;
      const w = im.naturalWidth * k;
      const h = im.naturalHeight * k;
      g.drawImage(im, (W - w) / 2 + (s.bg.ox / 100) * W, (H - h) / 2 + (s.bg.oy / 100) * H, w, h);
    }
  }
  renderLayers(g, s.layers, W, H, getImg);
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

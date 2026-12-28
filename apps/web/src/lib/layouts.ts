import { me } from './yo';
// Diseños del cuadro que piden las Skills de edición. Se dibujan igual en la vista previa y en el video final.
// demo = dc-demo-pantalla · split = dc-split-card · glass = dc-glass-edit · journal = dc-split-journal · product = dc-motion-studio · data = dc-hyperframes
import type { Shot } from './motion';
import type { Brand } from './design';
import { fontOf, keyScore, type SubStyle } from './substyle';
import { drawDemo, newDemoMem, rememberTake, type DemoAt, type DemoMem } from './demo';

export type Layout = 'full' | 'demo' | 'split' | 'glass' | 'journal' | 'product' | 'data';
export const LAYOUTS: { id: Layout; label: string; skill: string }[] = [
  { id: 'full', label: 'Pantalla completa', skill: '' },
  { id: 'glass', label: 'Paneles de cristal', skill: 'dc-glass-edit' },
  { id: 'demo', label: 'iPhone con tu grabación (demo)', skill: 'dc-demo-pantalla' },
  { id: 'split', label: 'Pantalla dividida (tutorial)', skill: 'dc-split-card' },
  { id: 'journal', label: 'Diario con fotos y papel', skill: 'dc-split-journal' },
  { id: 'product', label: 'Producto en tarjeta animada', skill: 'dc-motion-studio' },
  { id: 'data', label: 'Tarjetas de datos', skill: 'dc-hyperframes' }
];
/** Diseños donde la persona queda en su lugar y el texto puede ir detrás de ella. */
export const keepsPerson = (l: Layout) => l === 'full' || l === 'glass' || l === 'data' || l === 'demo';

type Fx = { k: number; dx: number; dy: number; flash: number };
type Box = { x: number; y: number; w: number; h: number };
/** Lo que el diseño recuerda entre cuadros: tu cara para la burbuja, la foto anterior del diario. */
export type Mem = { avatar: HTMLCanvasElement | null; avatarAt: number; cur: HTMLCanvasElement | null; prev: HTMLCanvasElement | null; shot: number; step: number; stepAt: number; demo: DemoMem };
export const newMem = (): Mem => ({ avatar: null, avatarAt: -1, cur: null, prev: null, shot: -1, step: 0, stepAt: 0, demo: newDemoMem() });
export type Ctx = {
  layout: Layout;
  shot: Shot | null;
  W: number;
  H: number;
  brand: Brand;
  mem: Mem;
  now: number;
  /** Foto de la mejor toma de esta escena (diario). */
  still?: CanvasImageSource | null;
  /** Stickers y fotos que subiste para el diario. */
  stickers?: CanvasImageSource[];
  /** Demo en pantalla: en qué momento de la grabación va y la foto de su toma más cercana. */
  demo?: DemoAt | null;
  take?: CanvasImageSource | null;
  /** Texto a mano al pie de la polaroid. */
  label?: string;
};

/** Medidas del diario: la polaroid grande (con el video adentro) y la foto pequeña de la mejor toma. */
export function journalGeom(W: number, H: number) {
  const S = Math.min(W, H);
  const pw = W * 0.88;
  const pad = pw * 0.045;
  const bottom = pw * 0.13;
  const innerW = pw - pad * 2;
  const ph = Math.min(innerW * 1.22, H * 0.56);
  const main = { x: (W - pw) / 2, y: H * 0.045, w: pw, h: pad + ph + bottom };
  const photo = { x: main.x + pad, y: main.y + pad, w: innerW, h: ph };
  const sw = Math.min(W * 0.4, (H - (main.y + main.h)) * 0.95);
  const small = { x: W * 0.06, y: main.y + main.h + H * 0.012, w: sw, h: sw * 1.12 };
  return { S, main, photo, pad, bottom, small };
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const back = (x: number) => {
  const p = Math.min(1, Math.max(0, x));
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const dims = (s: CanvasImageSource) => {
  const v = s as HTMLVideoElement;
  if (v.videoWidth) return { w: v.videoWidth, h: v.videoHeight };
  const c = s as HTMLCanvasElement;
  return { w: c.width || 1, h: c.height || 1 };
};

function rr(g: CanvasRenderingContext2D, b: Box, r: number) {
  g.beginPath();
  g.moveTo(b.x + r, b.y);
  g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
  g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
  g.arcTo(b.x, b.y + b.h, b.x, b.y, r);
  g.arcTo(b.x, b.y, b.x + b.w, b.y, r);
  g.closePath();
}

/** Dibuja la fuente recortada para llenar la caja, con zoom `k` desde el centro. */
function cover(g: CanvasRenderingContext2D, src: CanvasImageSource, b: Box, k = 1, focusY = 0.5) {
  const { w, h } = dims(src);
  const s = Math.max(b.w / w, b.h / h) * k;
  const dw = w * s;
  const dh = h * s;
  g.drawImage(src, b.x + (b.w - dw) / 2, b.y + (b.h - dh) * focusY, dw, dh);
}

function full(g: CanvasRenderingContext2D, src: CanvasImageSource, rect: Box, fx: Fx, W: number, H: number) {
  g.save();
  g.translate(W / 2 + fx.dx, H / 2 + fx.dy);
  g.scale(fx.k, fx.k);
  g.translate(-W / 2, -H / 2);
  g.drawImage(src, rect.x, rect.y, rect.w, rect.h);
  g.restore();
}

function flash(g: CanvasRenderingContext2D, a: number, W: number, H: number) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.restore();
}

function snap(c: HTMLCanvasElement | null, w: number, h: number) {
  const out = c ?? document.createElement('canvas');
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }
  return out;
}

/** Coloca el cuadro según el diseño. Reemplaza al dibujo normal con efectos. */
export function placeFrame(g: CanvasRenderingContext2D, src: CanvasImageSource, rect: Box, fx: Fx, c: Ctx) {
  const { W, H, brand, mem, shot } = c;
  const S = Math.min(W, H);
  const kind = shot?.kind ?? 'talk';
  const local = shot?.local ?? 1;
  const newShot = shot != null && shot.n !== mem.shot;
  if (newShot) {
    if (mem.cur && mem.shot >= 0) mem.prev = snap(mem.prev, mem.cur.width, mem.cur.height);
    if (mem.cur && mem.prev && mem.shot >= 0) mem.prev.getContext('2d')!.drawImage(mem.cur, 0, 0);
    mem.shot = shot.n;
  }

  // Tu cara para la burbuja de los tutoriales: se toma de las tomas donde hablas.
  if (kind === 'talk' && c.now - mem.avatarAt > 0.2) {
    const a = (mem.avatar = snap(mem.avatar, 320, 320));
    const { w, h } = dims(src);
    const side = Math.min(w, h) * 0.62;
    a.getContext('2d')!.drawImage(src, (w - side) / 2, Math.max(0, h * 0.36 - side / 2), side, side, 0, 0, 320, 320);
    mem.avatarAt = c.now;
  }

  if (c.layout === 'demo') {
    if (kind === 'screen' && c.demo) return drawDemo(g, src, { W, H, now: c.now, demo: c.demo, mem: mem.demo, still: c.take, bg: [brand.bg, brand.bg2] });
    full(g, src, rect, fx, W, H);
    flash(g, fx.flash, W, H);
    rememberTake(mem.demo, g, W, H, c.now);
    return;
  }

  if (c.layout === 'split' && kind === 'screen') {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, brand.bg);
    bg.addColorStop(1, brand.bg2);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const e = back(local / 0.45);
    const card = { x: W * 0.06, y: H * 0.06 + (1 - e) * H * 0.05, w: W * 0.88, h: H * 0.6 };
    g.save();
    g.shadowColor = 'rgba(0,0,0,.22)';
    g.shadowBlur = S * 0.04;
    g.shadowOffsetY = S * 0.012;
    rr(g, card, S * 0.045);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
    g.save();
    rr(g, card, S * 0.045);
    g.clip();
    cover(g, src, card, fx.k / 1.1, 0.35);
    g.restore();
    if (mem.avatar) {
      const r = S * 0.15;
      const cx = W * 0.76;
      const cy = card.y + card.h + r * 0.35;
      const p = ease((local - 0.15) / 0.35);
      g.save();
      g.globalAlpha = p;
      g.beginPath();
      g.arc(cx, cy, r * (0.7 + 0.3 * p) + S * 0.012, 0, Math.PI * 2);
      g.fillStyle = brand.accent;
      g.fill();
      g.beginPath();
      g.arc(cx, cy, r * (0.7 + 0.3 * p), 0, Math.PI * 2);
      g.clip();
      g.drawImage(mem.avatar, cx - r, cy - r, r * 2, r * 2);
      g.restore();
    }
    return;
  }

  if (c.layout === 'journal') {
    const J = journalGeom(W, H);
    // Hoja de libreta: papel, renglones suaves y margen.
    g.fillStyle = brand.bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(40,60,120,.08)';
    g.lineWidth = Math.max(1, S * 0.0018);
    for (let y = H * 0.03; y < H; y += H * 0.038) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(220,60,90,.2)';
    g.beginPath();
    g.moveTo(W * 0.05, 0);
    g.lineTo(W * 0.05, H);
    g.stroke();
    // Polaroid grande con el video. Siempre en el mismo lugar: el cambio de toma no salta.
    g.save();
    g.translate(J.main.x + J.main.w / 2, J.main.y + J.main.h / 2);
    g.rotate(-0.012);
    g.translate(-(J.main.x + J.main.w / 2), -(J.main.y + J.main.h / 2));
    g.shadowColor = 'rgba(0,0,0,.18)';
    g.shadowBlur = S * 0.03;
    g.shadowOffsetY = S * 0.012;
    g.fillStyle = '#fffdf8';
    g.fillRect(J.main.x, J.main.y, J.main.w, J.main.h);
    g.shadowColor = 'transparent';
    g.save();
    g.beginPath();
    g.rect(J.photo.x, J.photo.y, J.photo.w, J.photo.h);
    g.clip();
    cover(g, src, J.photo, fx.k);
    g.restore();
    if (c.label) {
      g.fillStyle = brand.ink;
      g.font = `${Math.round(J.bottom * 0.42)}px ${fontOf(brand.script).css}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(c.label, W / 2, J.photo.y + J.photo.h + J.bottom * 0.5, J.photo.w * 0.9);
    }
    tapeAt(g, J.main.x + J.main.w * 0.5, J.main.y, J.main.w * 0.26, S, brand.star, -0.04);
    g.restore();
    // Foto pequeña: la mejor toma de esta escena, entera y a la vista.
    if (c.still && J.small.w > S * 0.18) {
      polaroid(g, c.still, J.small, 0.07, 1, brand, S, true);
    }
    // Tus stickers, quietos en su lugar con un vaivén suave.
    const st = c.stickers ?? [];
    if (st.length) {
      const slots = [
        { x: J.main.x + J.main.w - S * 0.1, y: J.main.y + S * 0.02, r: 0.18 },
        { x: W - S * 0.24, y: J.small.y + J.small.h * 0.35, r: -0.12 },
        { x: J.small.x + J.small.w + S * 0.06, y: J.small.y + J.small.h * 0.7, r: 0.1 }
      ];
      const n0 = shot?.n ?? 0;
      slots.slice(0, Math.min(3, st.length + (st.length > 1 ? 1 : 0))).forEach((sl, k) => {
        const img = st[(n0 + k) % st.length];
        const { w: iw, h: ih } = dims(img);
        const size = S * 0.2;
        const sc = size / Math.max(iw, ih);
        g.save();
        g.translate(sl.x, sl.y);
        g.rotate(sl.r + Math.sin(c.now * 1.6 + k) * 0.04);
        g.shadowColor = 'rgba(0,0,0,.18)';
        g.shadowBlur = S * 0.012;
        g.drawImage(img, (-iw * sc) / 2, (-ih * sc) / 2, iw * sc, ih * sc);
        g.restore();
      });
    }
    void local;
    return;
  }

  if (c.layout === 'product') {
    const t = c.now;
    const bg = g.createLinearGradient(W * (0.5 + 0.5 * Math.cos(t * 0.6)), 0, W * (0.5 - 0.5 * Math.cos(t * 0.6)), H);
    bg.addColorStop(0, brand.bg2);
    bg.addColorStop(1, brand.bg);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(W * (0.2 + 0.3 * i) + Math.sin(t * 0.8 + i) * S * 0.05, H * (0.15 + 0.35 * i), S * (0.18 + 0.05 * i), 0, Math.PI * 2);
      g.fillStyle = i % 2 ? `${brand.accent}22` : `${brand.star}33`;
      g.fill();
    }
    const e = back(local / 0.5);
    const s = 0.86 + 0.14 * e;
    const cw = W * 0.84 * s;
    const ch = H * 0.68 * s;
    const card = { x: (W - cw) / 2, y: H * 0.1 + (H * 0.68 - ch) / 2 + Math.sin(t * 1.4) * S * 0.006, w: cw, h: ch };
    g.save();
    g.shadowColor = `${brand.accent}66`;
    g.shadowBlur = S * 0.06;
    rr(g, card, S * 0.05);
    g.fillStyle = brand.accent;
    g.fill();
    g.restore();
    g.save();
    rr(g, { x: card.x + S * 0.01, y: card.y + S * 0.01, w: card.w - S * 0.02, h: card.h - S * 0.02 }, S * 0.042);
    g.clip();
    cover(g, src, card, fx.k);
    g.restore();
    flash(g, fx.flash, W, H);
    return;
  }

  full(g, src, rect, fx, W, H);
  flash(g, fx.flash, W, H);
}

function tapeAt(g: CanvasRenderingContext2D, cx: number, y: number, w: number, S: number, color: string, rot: number) {
  g.save();
  g.translate(cx, y);
  g.rotate(rot);
  g.fillStyle = `${color}b8`;
  g.fillRect(-w / 2, -S * 0.022, w, S * 0.044);
  g.restore();
}

function polaroid(g: CanvasRenderingContext2D, src: CanvasImageSource, b: Box, rot: number, k: number, brand: Brand, S: number, tape: boolean) {
  const pad = b.w * 0.05;
  const bottom = b.w * 0.14;
  g.save();
  g.translate(b.x + b.w / 2, b.y + b.h / 2);
  g.rotate(rot);
  const box = { x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h };
  g.shadowColor = 'rgba(0,0,0,.18)';
  g.shadowBlur = S * 0.025;
  g.shadowOffsetY = S * 0.01;
  g.fillStyle = '#fffdf8';
  g.fillRect(box.x, box.y, box.w, box.h);
  g.shadowColor = 'transparent';
  const photo = { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad - bottom };
  g.save();
  g.beginPath();
  g.rect(photo.x, photo.y, photo.w, photo.h);
  g.clip();
  cover(g, src, photo, k);
  g.restore();
  if (tape) {
    g.fillStyle = `${brand.star}b3`;
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * box.w * 0.36, box.y + pad * 0.2);
      g.rotate(sx * 0.5);
      g.fillRect(-box.w * 0.11, -pad * 0.6, box.w * 0.22, pad * 1.2);
      g.restore();
    }
  }
  g.restore();
}

/** Copia borrosa de una zona del cuadro (para el cristal). Barata: se achica y se vuelve a agrandar. */
let blurTmp: HTMLCanvasElement | null = null;
function frosted(g: CanvasRenderingContext2D, b: Box, r: number) {
  const src = g.canvas;
  const sw = Math.max(8, Math.round(b.w / 14));
  const sh = Math.max(8, Math.round(b.h / 14));
  blurTmp = snap(blurTmp, sw, sh);
  const tg = blurTmp.getContext('2d')!;
  tg.imageSmoothingEnabled = true;
  tg.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, sw, sh);
  g.save();
  rr(g, b, r);
  g.clip();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(blurTmp, b.x, b.y, b.w, b.h);
  const shine = g.createLinearGradient(0, b.y, 0, b.y + b.h);
  shine.addColorStop(0, 'rgba(255,255,255,.30)');
  shine.addColorStop(1, 'rgba(255,255,255,.10)');
  g.fillStyle = shine;
  g.fillRect(b.x, b.y, b.w, b.h);
  g.restore();
  g.save();
  rr(g, b, r);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = Math.max(1.5, r * 0.06);
  g.stroke();
  g.restore();
}

export type Deco = { text: string; style: SubStyle; step: { n: number; total: number | null; label: string } | null };

/** Lo que va encima del cuadro y debajo de los subtítulos: cristal, etiquetas y tarjetas de datos. */
export function decorate(g: CanvasRenderingContext2D, c: Ctx, d: Deco) {
  const { W, H, brand, mem } = c;
  const S = Math.min(W, H);
  const local = c.shot?.local ?? 1;
  if (c.layout === 'glass') {
    const chip = { x: W * 0.06, y: H * 0.07, w: W * 0.5, h: S * 0.085 };
    frosted(g, chip, chip.h / 2);
    g.fillStyle = '#fff';
    g.font = `700 ${S * 0.036}px ${fontOf('dmsans').css}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(brand.handle || me().handle, chip.x + chip.h * 0.45, chip.y + chip.h / 2, chip.w - chip.h * 0.9);
    if (d.text.trim()) {
      const fs = (d.style.size / 100) * S;
      const lines = Math.min(3, Math.ceil(d.text.length / 22));
      const h = fs * (1.3 * lines + 1.1);
      const e = ease(local / 0.25);
      const box = { x: W * 0.06, y: (d.style.y / 100) * H - h / 2 + (1 - e) * S * 0.02, w: W * 0.88, h };
      frosted(g, box, S * 0.04);
    }
  }
  if (c.layout === 'product' && d.text.trim()) {
    const words = d.text.split(/\s+/);
    const key = words.reduce((b, w) => (keyScore(w) > keyScore(b) ? w : b), '');
    if (key && keyScore(key) >= 2) {
      const label = key.replace(/[^\p{L}\p{N}%$]/gu, '').toUpperCase();
      g.font = `800 ${S * 0.05}px ${fontOf('montserrat').css}`;
      const tw = g.measureText(label).width;
      const e = back(local / 0.4);
      const pw = tw + S * 0.08;
      const x = W - pw - W * 0.06 + (1 - e) * W * 0.4;
      const y = H * 0.045;
      g.save();
      g.rotate(-0.03);
      rr(g, { x, y, w: pw, h: S * 0.09 }, S * 0.045);
      g.fillStyle = brand.ink;
      g.fill();
      g.fillStyle = '#fff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillText(label, x + pw / 2, y + S * 0.047);
      g.fillStyle = brand.star;
      star(g, x + pw - S * 0.01, y + S * 0.005, S * 0.03, c.now * 2);
      g.restore();
    }
  }
  if (c.layout === 'data' && d.step && d.step.n > 0) {
    if (d.step.n !== mem.step) {
      mem.step = d.step.n;
      mem.stepAt = c.now;
    }
    const age = c.now - mem.stepAt;
    const e = back(age / 0.45);
    const card = { x: W * 0.06 - (1 - e) * W * 0.3, y: H * 0.11, w: W * 0.42, h: S * 0.24 };
    g.save();
    g.shadowColor = 'rgba(0,0,0,.25)';
    g.shadowBlur = S * 0.03;
    rr(g, card, S * 0.035);
    g.fillStyle = '#fffdf8';
    g.fill();
    g.restore();
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = brand.accent;
    g.font = `900 ${S * 0.12}px ${fontOf('montserrat').css}`;
    const num = String(d.step.n);
    g.fillText(num, card.x + S * 0.03, card.y + S * 0.13);
    const nw = g.measureText(num).width;
    g.fillStyle = brand.ink;
    g.font = `700 ${S * 0.034}px ${fontOf('dmsans').css}`;
    if (d.step.total) g.fillText(`de ${d.step.total}`, card.x + S * 0.045 + nw, card.y + S * 0.13);
    g.font = `600 ${S * 0.03}px ${fontOf('dmsans').css}`;
    g.fillText(d.step.label.slice(0, 22), card.x + S * 0.03, card.y + S * 0.18, card.w - S * 0.06);
    const bar = { x: card.x + S * 0.03, y: card.y + card.h - S * 0.04, w: card.w - S * 0.06, h: S * 0.014 };
    rr(g, bar, bar.h / 2);
    g.fillStyle = 'rgba(0,0,0,.08)';
    g.fill();
    const prevFrac = d.step.total ? (d.step.n - 1) / d.step.total : 0;
    const frac = d.step.total ? prevFrac + (1 / d.step.total) * ease(age / 0.6) : ease(age / 0.6);
    rr(g, { ...bar, w: Math.max(bar.h, bar.w * Math.min(1, frac)) }, bar.h / 2);
    g.fillStyle = brand.accent;
    g.fill();
  }
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    g.lineTo(Math.sin(a) * rad, -Math.cos(a) * rad);
  }
  g.closePath();
  g.fill();
  g.restore();
}

// --- Pasos de una lista: «primero», «número dos», «3.»… ---
const STEP = /^\s*(?:\d+[.)]?\s|(?:el|la)\s+(?:primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|últim[oa])\b|primer[oa]?\b|segund[oa]\b|tercer[oa]?\b|cuart[oa]\b|quint[oa]\b|n[uú]mero\s+\w+|(?:y\s+)?por\s+[uú]ltimo\b|dos\b|tres\b|cuatro\b|cinco\b|first\b|second\b|third\b|number\s+\w+)/i;
export const isStep = (text: string) => STEP.test(text);
const NUM: Record<string, number> = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
/** Cuántos puntos anuncia el título o gancho: «3 errores», «cinco apps». */
export function listTotal(text: string): number | null {
  const m = /\b(\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(?:errores|cosas|apps|aplicaciones|pasos|tips|consejos|razones|formas|herramientas|ideas|trucos|mitos|señales)\b/i.exec(text);
  if (!m) return null;
  const n = Number(m[1]) || NUM[m[1].toLowerCase()];
  return n && n <= 20 ? n : null;
}
/** Etiqueta del paso: la frase sin la palabra de orden. */
export const stepLabel = (text: string) => text.replace(STEP, '').replace(/^[\s,:.-]+/, '').replace(/^(?:es|son|is|are)\s+/i, '').trim();

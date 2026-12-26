/**
 * Estilo «Food truck»: sale de los seis posts de Red Mile Deli que Dailin guardó como estilo suyo (2026-12-22).
 * Letra gigante y angosta + remate en cursiva elegante, papel roto, cuadritos, toldo, cinta y notas a mano.
 */
import { SIZES, brandText, layoutText, measureCtx, newSlide, photoBg, type Brand, type ImgL, type Layer, type ShapeKind, type ShapeL, type SizeKey, type Slide, type TextL } from './design';
import { uid } from './mediastore';

export const CREAM = '#FDF0E0';
const PINK = '#FF8A78';
const PAPER = '#FFFAF2';
const shape = (kind: ShapeKind, color: string, at: Partial<ShapeL>): ShapeL => ({ id: uid(), type: 'shape', kind, color, x: 50, y: 50, w: 40, r: 1, rot: 0, opacity: 1, stroke: 0, ...at });
const pic = (fileId: string, at: Partial<ImgL>): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 60, rot: 0, opacity: 1, flip: false, cut: false, ...at });

/** «Una marca ficticia» → lo fuerte en grande y el remate en cursiva. Una línea aparte manda sobre el cálculo. */
export function splitHead(text: string): [string, string] {
  const s = text.replace(/[ \t]+/g, ' ').trim();
  const nl = s.lastIndexOf('\n');
  if (nl > 0) return [s.slice(0, nl).trim(), s.slice(nl + 1).trim()];
  const w = s.split(' ');
  if (w.length < 2) return [s, ''];
  let n = Math.min(3, Math.max(1, Math.round(w.length * 0.38)));
  while (n > 1 && w.slice(-n).join(' ').length > 20) n--;
  // Que no quede una palabrita suelta al final de lo grande.
  if (w.length - n > 1 && w[w.length - n - 1].length <= 3 && n < 3) n++;
  return [w.slice(0, -n).join(' '), w.slice(-n).join(' ')];
}
/** La letra más grande que entra en ese ancho y ese alto (en % del cuadro). */
function fill(l: TextL, W: number, H: number, max: number, high: number): TextL {
  const g = measureCtx();
  let o = { ...l, size: max };
  for (; o.size > 4; o = { ...o, size: o.size - 0.5 }) {
    const t = layoutText(g, o, W);
    if (t.h <= (H * high) / 100 && t.w <= (W * (o.wrap ?? 88)) / 100 + 1) break;
  }
  return o;
}
/** Pega un texto al margen izquierdo y a una altura: en el editor la posición es la del centro. */
function dock(l: TextL, W: number, H: number, left: number, top: number): { l: TextL; end: number } {
  const t = layoutText(measureCtx(), l, W);
  return { l: { ...l, x: left + (t.w / W) * 50, y: top + (t.h / H) * 50 }, end: top + (t.h / H) * 100 };
}
type HeadAt = { top: number; high: number; color?: string; accent?: string; left?: number; max?: number; shadow?: boolean };
export function truckHead(b: Brand, text: string, W: number, H: number, at: HeadAt): { layers: TextL[]; end: number } {
  const [big, end] = splitHead(text);
  const left = at.left ?? 6;
  const wrap = 94 - left;
  const share = end ? 0.68 : 1;
  const one = dock(fill(brandText(b, 'title', big, { wrap, color: at.color ?? b.ink, shadow: Boolean(at.shadow), align: 'left', z: 500 }), W, H, at.max ?? 22, at.high * share), W, H, left, at.top);
  if (!end) return { layers: [one.l], end: one.end };
  const two = dock(fill(brandText(b, 'label', end, { wrap, color: at.accent ?? b.accent, shadow: Boolean(at.shadow), align: 'left', z: 510 }), W, H, Math.min(16.5, one.l.size * 0.86), at.high * 0.34), W, H, left, one.end + 0.4);
  return { layers: [one.l, two.l], end: two.end };
}
const note = (b: Brand, text: string, at: Partial<TextL>): TextL => brandText(b, 'deco', text, { size: 5, wrap: 34, lh: 1.02, rot: -4, z: 520, ...at });
const checks = (color: string, y: number): ShapeL => shape('check', color, { y, w: 100, r: 0.05, z: 5 });

export function truckCover(b: Brand, title: string, sub: string, frame: string, size: SizeKey): Slide {
  const { w: W, h: H } = SIZES[size];
  const tall = size === '916';
  const s = newSlide(b);
  if (!frame) {
    // Sin foto, el título llena la portada: toldo arriba, cuadritos abajo y la nota a mano.
    s.bg = { ...s.bg, kind: 'color', color: b.bg, pattern: 'grid' };
    const roof = ((W * 0.2) / H) * 100;
    const t = truckHead(b, title, W, H, { top: roof + (tall ? 10 : 5), high: tall ? 46 : 54, max: 25 });
    s.layers = [
      shape('awning', b.accent, { y: roof / 2, w: 100, r: 0.2, z: 5 }),
      ...t.layers,
      shape('underline', b.accent, { x: 28, y: Math.min(84, t.end + 3), w: 40, r: 0.12, stroke: 0.9, z: 480 }),
      note(b, sub, { x: 74, y: Math.min(87, t.end + 7), size: 6.4, wrap: 46 }),
      brandText(b, 'handle', b.handle, { x: 25, y: 92.5, z: 520 }),
      checks(b.accent, 98)
    ];
    return s;
  }
  const h = truckHead(b, title, W, H, { top: tall ? 11 : 6, high: tall ? 30 : 31 });
  // El papel roto empieza donde termina el título, sin pisarlo.
  const photoH = ((W * 0.62) / H) * 100;
  const y = Math.min(tall ? 66 : 65.5, h.end + 3 + photoH / 2);
  const low = y + photoH / 2;
  s.layers = [
    ...(tall ? [checks(b.accent, 4.6)] : []),
    pic(frame, { shape: 'torn', w: 100, y, z: 10 }),
    ...h.layers,
    note(b, sub, { x: 70, y: Math.min(94.5, low + 5), size: tall ? 6 : 5, wrap: 46 }),
    brandText(b, 'handle', b.handle, { x: 25, y: Math.min(95, low + 5), z: 520 })
  ];
  return s;
}
/** Tres diapositivas que se turnan: cuadrícula con número, azul con foto y rojo con cuadritos. */
export function truckPoint(b: Brand, i: number, n: number, text: string, frame: string, size: SizeKey = '45'): Slide {
  const { w: W, h: H } = SIZES[size];
  const s = newSlide(b);
  const k = i % 3;
  const body = (color: string, top: number, high: number, extra: Partial<TextL> = {}) => {
    const l = fill(brandText(b, 'body', text, { wrap: 82, color, align: 'left', bg: 'none', lh: 1.2, z: 500, ...extra }), W, H, frame ? 9 : 11.5, high);
    return dock(l, W, H, 8, top).l;
  };
  const num = (color: string, top = 5): TextL => dock(brandText(b, 'number', String(i + 1), { size: 30, color, z: 490, lh: 0.9 }), W, H, 7, top).l;
  const foot = (color: string) => [brandText(b, 'handle', b.handle, { x: 24, y: 94, color, z: 520 }), brandText(b, 'handle', `${i + 1} de ${n}`, { x: 86, y: 94, color, z: 520 })];
  if (k === 0) {
    s.bg = frame ? { ...photoBg(frame, b), dim: 30 } : { ...s.bg, kind: 'color', color: PAPER, pattern: 'grid' };
    s.layers = [
      { ...num(frame ? CREAM : b.accent), shadow: Boolean(frame) },
      shape('rect', '#FFFFFF', { y: 61, w: 88, r: 0.62, rot: -1.2, shadow: true, z: 20 }),
      shape('tape', b.bg2, { y: 61 - ((W * 0.88 * 0.62) / H) * 50, w: 22, r: 0.27, rot: 3, z: 30, opacity: 0.92 }),
      (() => { const l = fill(brandText(b, 'body', text, { wrap: 74, color: b.ink, bg: 'none', lh: 1.22, z: 500, rot: -1.2 }), W, H, 7.6, ((W * 0.88 * 0.52) / H) * 100); return { ...l, x: 50, y: 61 }; })(),
      ...foot(frame ? CREAM : b.ink)
    ];
  } else if (k === 1) {
    s.bg = { ...s.bg, kind: 'color', color: b.ink };
    s.layers = [
      num(PINK),
      ...(frame ? [pic(frame, { frame: 'polaroid', w: 40, x: 70, y: size === '916' ? 22 : 27, rot: 4, z: 40 })] : []),
      body(CREAM, frame ? 55 : 36, frame ? 33 : 50),
      ...foot(CREAM)
    ];
  } else {
    s.bg = frame ? { ...photoBg(frame, b), dim: 62 } : { ...s.bg, kind: 'color', color: b.accent };
    s.layers = [checks(CREAM, 2.2), checks(CREAM, 98), num(CREAM, 8), body(CREAM, 40, 44), ...foot(CREAM).map((l) => ({ ...l, y: 91 }))];
  }
  s.script = text;
  return s;
}
export function truckEnd(b: Brand, cta: string, size: SizeKey = '45'): Slide {
  const { w: W, h: H } = SIZES[size];
  const s = newSlide(b);
  const h = truckHead(b, cta, W, H, { top: size === '916' ? 34 : 32, high: 38, max: 19 });
  s.layers = [
    shape('awning', b.accent, { y: ((W * 1.0 * 0.23) / H) * 50, w: 100, r: 0.23, z: 5 }),
    ...h.layers,
    note(b, 'sígueme para más', { x: 72, y: Math.min(84, h.end + 7), size: 6.2, wrap: 44 }),
    brandText(b, 'handle', b.handle, { x: 50, y: 93, size: 3.4, z: 520 })
  ];
  s.script = cta;
  return s;
}
export function truckPost(b: Brand, quote: string, frame = ''): Slide {
  const { w: W, h: H } = SIZES['45'];
  const s = newSlide(b);
  if (frame) {
    // Como «One business. One dashboard.»: azul noche, letra crema y la foto rota abajo.
    s.bg = { ...s.bg, kind: 'color', color: b.ink };
    const t = truckHead(b, quote, W, H, { top: 7, high: 38, max: 19, color: CREAM, accent: PINK });
    const y = Math.max(72, t.end + 4 + ((W * 0.62) / H) * 50);
    s.layers = [pic(frame, { shape: 'torn', w: 100, y, z: 10 }), ...t.layers, brandText(b, 'handle', b.handle, { x: 50, y: 95, z: 520, color: CREAM, shadow: true })];
    s.script = quote;
    return s;
  }
  const h = truckHead(b, quote, W, H, { top: 12, high: 66, max: 21 });
  s.layers = [checks(b.accent, 2.2), ...h.layers, shape('underline', b.accent, { x: 30, y: Math.min(86, h.end + 4), w: 44, r: 0.12, stroke: 0.9, z: 480 }), brandText(b, 'handle', b.handle, { x: 50, y: 93, z: 520 })];
  s.script = quote;
  return s;
}
/** Titular sobre video: crema con sombra y remate en banda para que se lea en cualquier toma. */
export function truckHeadline(b: Brand, text: string): Layer[] {
  const [big, end] = truckHead(b, text, 1080, 1920, { top: 14, high: 24, left: 8, max: 19, color: CREAM, accent: CREAM, shadow: true }).layers;
  // La cursiva fina va sobre una banda de tu color: suelta no se lee encima de una cara.
  return end ? [big, { ...end, y: end.y + 1, x: end.x + 1, bg: 'box', bgColor: b.accent, shadow: false, lh: 1.08 }] : [big];
}

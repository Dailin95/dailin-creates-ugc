import { SALE } from './edicion';
import { me } from './yo';
// Plantillas de carrusel sin cortes: elementos que cruzan de una diapositiva a la otra, con tu estilo y huecos para tus fotos.
import { recCover, recEnd, recPoint } from './recortes';
import { kitOf } from './estudio';
import { conPapel } from './nicho';
import { truckCover, truckEnd, truckPoint } from './truck';
import { SIZES, brandText, newBg, withLook, type Bg, type Brand, type Doc, type Frame, type ImgL, type Layer, type PanelLook, type ShapeKind, type ShapeL, type SizeKey, type Slide, type TextL } from './design';
import type { Sticker } from './cloudfiles';
import { dressCollage, fitText, stickerFor, stickerLayer } from './manera';
import { uid } from './mediastore';

export const shapeLayer = (kind: ShapeKind, color: string, at: Partial<ShapeL> = {}): ShapeL => {
  const r: Partial<Record<ShapeKind, number>> = { sol: 1, check: 0.05, awning: 0.23, line: 0.02, arrow: 0.35, underline: 0.12, scribble: 0.42, wave: 0.1, roto: 0.34, cuadro: 0.34, curl: 0.55, rayos: 0.8, confeti: 0.62, tape: 0.26, bubble: 0.62, rect: 0.6 };
  const line = ['line', 'arrow', 'underline', 'scribble', 'wave', 'curl', 'rayos'].includes(kind);
  return { id: uid(), type: 'shape', kind, color, x: 50, y: 50, w: 40, r: r[kind] ?? 1, rot: 0, opacity: 1, stroke: line ? 1 : 0, ...(kind === 'curl' ? { dash: true, stroke: 0.5 } : {}), ...(kind === 'roto' || kind === 'cuadro' ? { w: 90, shadow: true } : {}), ...at };
};
export const PANELS: { id: PanelLook; label: string; at: Partial<ShapeL> }[] = [
  { id: 'cristal', label: 'Cristal', at: { color: '#FFFFFF', tint: 30, soft: 60, round: 9, edge: true, shadow: true } },
  { id: 'humo', label: 'Cristal oscuro', at: { color: '#0B1224', tint: 48, soft: 60, round: 9, edge: true, shadow: true } },
  { id: 'claro', label: 'Transparente', at: { color: '#FFFFFF', tint: 55, soft: 0, round: 6, edge: false, shadow: false } },
  { id: 'nota', label: 'Nota', at: { color: '#FFE27A', tint: 100, round: 0, edge: false, shadow: true, w: 62, r: 0.95, rot: -2 } },
  { id: 'libreta', label: 'Libreta', at: { color: '#FFFDF5', tint: 100, round: 3, edge: false, shadow: true } },
  { id: 'ventana', label: 'Ventana', at: { color: '#FFFFFF', tint: 100, round: 6, edge: false, shadow: true } },
  { id: 'marco', label: 'Solo marco', at: { color: '#FFFFFF', tint: 0, round: 4, stroke: 0.6, shadow: false } }
];
export const panelLayer = (look: PanelLook, at: Partial<ShapeL> = {}): ShapeL => shapeLayer('rect', '#FFFFFF', { w: 82, r: 0.72, panel: look, ...PANELS.find((p) => p.id === look)?.at, ...at });
export const photoLayer = (fileId: string, at: Partial<ImgL> = {}): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 60, rot: 0, opacity: 1, flip: false, cut: false, ...at });

export type Kit = 'continua' | 'collage' | 'revista' | 'notas' | 'cinta' | 'truck' | 'recortes' | 'pantalla' | 'cursiva' | 'limpio' | 'feed';
export const KITS: { id: Kit; label: string; note: string }[] = [
  ...(SALE ? [] : [{ id: 'feed' as const, label: 'Feed concept', note: 'Tu marca: el producto llena la foto y un título pequeño debajo' }]),
  { id: 'limpio', label: 'Limpio', note: SALE ? 'Tu marca: un papel de color, un producto y un título' : 'Tu estilo de diciembre: un papel de color, un producto y un título' },
  { id: 'cursiva', label: 'Tú y la cursiva', note: 'Tú de fondo y la palabra clave gigante en cursiva' },
  { id: 'pantalla', label: 'Pantalla de iPhone', note: 'Tus capturas dentro de un iPhone, para posts de tech' },
  { id: 'recortes', label: 'Recortes', note: 'Collage con letras recortadas y stickers que cruzan' },
  { id: 'continua', label: 'Foto continua', note: 'Una foto ancha que se corta entre diapositivas' },
  { id: 'collage', label: 'Álbum', note: 'Polaroids y stickers que cruzan los cortes' },
  { id: 'revista', label: 'Revista', note: 'Fotos en arco y títulos grandes' },
  { id: 'notas', label: 'Libreta', note: 'Cuadrícula, notas y letra a mano' },
  { id: 'cinta', label: 'Cinta', note: 'Una banda de color une todo' },
  { id: 'truck', label: 'Food truck', note: 'Como tus posts de Red Mile: papel roto y cuadritos' }
];

export function makeKit(kit: Kit, b: Brand, photos: string[], list: Sticker[], size: SizeKey = '45', words: string[] = [], n = 5): Doc {
  if (kit === 'truck') {
    const t = withLook(b, 'truck');
    const m = Math.max(1, n - 2);
    const pts = Array.from({ length: m }, (_, i) => truckPoint(t, i, m, words[i + 1] ?? `Punto ${i + 1}: escribe aquí tu idea`, photos.length ? photos[(i + 1) % photos.length] : '', size));
    return { size, cur: 0, slides: [truckCover(t, words[0] ?? 'Tu título aquí', 'desliza', photos[0] ?? '', size), ...pts, truckEnd(t, words[n - 1] ?? 'Guárdalo para después', size)] };
  }
  if (kit === 'pantalla' || kit === 'cursiva' || kit === 'limpio' || kit === 'feed') {
    const t = conPapel(withLook(b, kit), words.join(' '));
    const k = kitOf(kit)!;
    const m = Math.max(1, n - 2);
    const pts = Array.from({ length: m }, (_, i) => k.point(t, i, m, words[i + 1] ?? `Punto ${i + 1}: escribe aquí tu idea`, photos.length ? photos[(i + 1) % photos.length] : '', size));
    return { size, cur: 0, slides: [k.cover(t, words[0] ?? 'Tu título aquí', 'desliza', photos[0] ?? '', size), ...pts, k.end(t, words[n - 1] ?? 'Guárdalo para después', size)] };
  }
  if (kit === 'recortes') {
    const t = withLook(b, 'recortes');
    const m = Math.max(1, n - 2);
    const pts = Array.from({ length: m }, (_, i) => recPoint(t, i, m, words[i + 1] ?? `Punto ${i + 1}: escribe aquí tu idea`, photos.length ? photos[(i + 1) % photos.length] : '', size));
    return dressCollage({ size, cur: 0, slides: [recCover(t, words[0] ?? 'Tu título va aquí', 'desliza', photos[0] ?? '', size), ...pts, recEnd(t, words[n - 1] ?? 'Guárdalo para después', size)] }, list);
  }
  const used = new Set<string>();
  const stk = (t: string, at: Partial<ImgL>, shiny = false): Layer[] => {
    const id = stickerFor(t, list, used, shiny) || stickerFor('', list, used, true);
    if (!id) return [];
    used.add(id);
    return [stickerLayer(id, at)];
  };
  let ph = 0;
  const photo = (at: Partial<ImgL>) => photoLayer(photos.length ? photos[ph++ % photos.length] : '', at);
  const say = (i: number, d: string) => words[i] ?? d;
  const { w: W, h: H } = SIZES[size];
  const room = { title: 0.23, body: 0.28 } as Record<string, number>;
  /** Nunca se sale ni choca: si el texto es largo, baja de tamaño. */
  const T = (role: Parameters<typeof brandText>[1], t: string, at: Partial<TextL> = {}, on = false) => (room[role] ? fitText(brandText(b, role, '', { z: 500, ...at }, on), t, W, H, room[role]) : brandText(b, role, t, { z: 500, ...at }, on));
  const hand = (t: string, at: Partial<TextL> = {}) => T('body', t, { font: b.script, size: 8, color: b.accent, bg: 'none', ...at });
  const S = (layers: Layer[], bg: Partial<Bg> = {}): Slide => ({ id: uid(), bg: { ...newBg(b), ...bg }, layers });
  const arch: Frame = 'arch';
  const pts = Array.from({ length: Math.max(0, n - 2) }, (_, i) => say(i + 1, `Punto ${i + 1}: escribe aquí tu idea`));
  const hook = say(0, 'Tu título aquí');
  const cta = say(n - 1, 'Guárdalo para después');
  let slides: Slide[];
  if (kit === 'continua') {
    const wide = photos[0];
    slides = [
      S([wide ? photoLayer(wide, { w: n * 100, x: n * 50, z: -10 }) : photoLayer('', { shape: 'wide', w: 190, x: 100, y: 50, z: -10 }), T('title', hook, { y: 72, size: 11 }, Boolean(wide)), hand('desliza →', { x: 80, y: 92, color: wide ? '#FFFFFF' : b.accent })]),
      ...pts.map((t, i) => S([T('body', t, { y: i % 2 ? 24 : 76, size: 5.4, bg: 'box', bgColor: '#FFFFFF', color: b.ink, wrap: 74 }), ...(i === 0 ? stk(hook, { x: 100, y: 40, w: 28, rot: -8 }) : [])])),
      S([T('title', cta, { y: 50, size: 9 }, Boolean(wide)), T('handle', b.handle, { y: 92 }, Boolean(wide))])
    ];
  } else if (kit === 'collage') {
    slides = [
      S([T('title', hook, { y: 20, size: 11 }), photo({ frame: 'polaroid', w: 52, x: 34, y: 66, rot: -6 }), photo({ frame: 'polaroid', w: 46, x: 100, y: 58, rot: 5 }), ...stk(hook, { x: 66, y: 86, w: 26, rot: 8 })], { color: b.bg }),
      ...pts.map((t, i) => S([
        T('body', t, { x: i % 2 ? 42 : 60, y: i % 2 ? 26 : 22, size: 5.6, wrap: 62, bg: 'none' }),
        photo({ frame: 'polaroid', w: 44, x: 100, y: i % 2 ? 40 : 72, rot: i % 2 ? -5 : 6 }),
        shapeLayer('underline', b.accent, { x: i % 2 ? 42 : 60, y: 40, w: 36 }),
        ...(i % 2 === 0 ? stk(t, { x: 44, y: 82, w: 24, rot: -8 }) : [])
      ], { color: i % 2 ? b.bg : b.bg2 })),
      S([T('title', cta, { y: 44, size: 9, wrap: 60, x: 56 }), T('handle', b.handle, { y: 92 }), ...stk('', { x: 56, y: 74, w: 28 }, true)], { color: b.bg })
    ];
  } else if (kit === 'revista') {
    slides = [
      S([photo({ shape: arch, w: 74, x: 62, y: 60 }), T('title', hook, { x: 50, y: 17, size: 13, lh: 1, wrap: 92 }), hand(`por ${me().first || 'mí'}`, { x: 20, y: 88, rot: -6 })]),
      ...pts.map((t, i) => S([
        T('number', String(i + 1).padStart(2, '0'), { x: 18, y: 14, size: 18 }),
        photo({ shape: i % 2 ? 'circle' : 'tall', w: 58, x: i % 2 ? 100 : 74, y: 36, z: i }),
        T('body', t, { x: 46, y: 76, size: 5.6, wrap: 78, align: 'left', bg: 'none' })
      ], { color: i % 2 ? b.bg2 : b.bg })),
      S([T('title', cta, { y: 48, size: 10 }), T('handle', b.handle, { y: 92 }), shapeLayer('scribble', b.accent, { y: 48, w: 88, r: 0.5, stroke: 0.7, z: 400 })], { color: b.bg2 })
    ];
  } else if (kit === 'notas') {
    const pat = { pattern: 'grid' as const, color: '#FFFDF7' };
    slides = [
      S([T('title', hook, { y: 34, size: 11 }), shapeLayer('scribble', b.accent, { y: 34, w: 90, r: 0.46, stroke: 0.7 }), hand('te lo cuento fácil', { y: 60, rot: -3 }), ...stk(hook, { x: 82, y: 82, w: 36, rot: 6 })], pat),
      ...pts.map((t, i) => S([
        shapeLayer('rect', '#FFFFFF', { y: 50, w: 82, r: 0.72, shadow: true, rot: i % 2 ? 1.5 : -1.5 }),
        shapeLayer('tape', i % 2 ? b.bg2 : b.accent, { y: 26, w: 26, opacity: 0.8, rot: i % 2 ? 4 : -4, z: 450 }),
        T('body', t, { y: 51, size: 6.4, font: b.script === 'caveat' ? 'caveat' : b.bodyFont, wrap: 68, bg: 'none', color: '#14110E' }),
        shapeLayer('arrow', b.accent, { x: 100, y: 86, w: 40, stroke: 0.9 }),
        ...(i % 2 ? stk(t, { x: 14, y: 82, w: 24, rot: -8 }) : [])
      ], pat)),
      S([T('title', cta, { y: 46, size: 9.5 }), T('handle', b.handle, { y: 66 }), ...stk('', { y: 82, w: 24 }, true)], pat)
    ];
  } else {
    slides = [
      S([shapeLayer('wave', b.bg2, { x: n * 50, y: 62, w: n * 108, r: 0.06, stroke: 24, z: -5 }), T('title', hook, { y: 24, size: 12 }), photo({ shape: 'circle', w: 54, x: 66, y: 66, border: 3 }), hand('desliza →', { x: 24, y: 90 })]),
      ...pts.map((t, i) => S([
        T('body', t, { y: i % 2 ? 26 : 22, size: 6, wrap: 78, bg: 'none' }),
        ...(i % 2 ? [photo({ shape: 'round', w: 48, x: 100, y: 68, border: 3 })] : stk(t, { x: 50, y: 68, w: 42 }))
      ])),
      S([T('title', cta, { y: 30, size: 10 }), T('handle', b.handle, { y: 92 })])
    ];
  }
  return { size, slides, cur: 0 };
}

/** Ancho para que una foto cubra `n` diapositivas de punta a punta sin dejar bordes. */
export function acrossWidth(im: { naturalWidth: number; naturalHeight: number }, size: SizeKey, n: number): number {
  const { w: W, h: H } = SIZES[size];
  return Math.max(n * 100, ((H * im.naturalWidth) / im.naturalHeight / W) * 100);
}
const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};
/** Un solo degradado que sigue de una diapositiva a la siguiente. */
export const flowBg = (d: Doc, a: string, b: string): Doc => ({
  ...d,
  slides: d.slides.map((s, i) => ({ ...s, bg: { ...s.bg, kind: 'grad' as const, dir: 'h' as const, color: mix(a, b, i / d.slides.length), color2: mix(a, b, (i + 1) / d.slides.length) } }))
});

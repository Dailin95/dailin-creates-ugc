// La firma de Dailin: rosa y la estrella. Va en cada portada, post, carrusel y video suyo, sea cual sea el estilo,
// para que se reconozca antes de leer el nombre. Las marcas con estilo propio (Red Mile Deli, Casa Brownie) no la llevan.
import { SIZES, boundsOf, measureCtx, type Doc, type ShapeL, type Slide } from './design';
import { uid } from './mediastore';

export const ESTRELLA = '#FFD84D';
/** Con estos nombres se reconoce la firma en un diseño guardado. */
const MARK = 'firma-';
export const isFirma = (id: string) => id.startsWith(MARK);

/** La estrella con borde blanco, como un sticker. `w`: % del ancho. */
export function starStamp(at: { x: number; y: number; w: number; rot?: number }): ShapeL[] {
  const base = { type: 'shape' as const, kind: 'star' as const, x: at.x, y: at.y, r: 1, rot: at.rot ?? 12, opacity: 1, stroke: 0 };
  return [
    { ...base, id: `${MARK}b-${uid()}`, color: '#FFFFFF', w: at.w, shadow: true, z: 940 },
    { ...base, id: `${MARK}a-${uid()}`, color: ESTRELLA, w: at.w * 0.68, z: 941 }
  ];
}

const SPOTS = [[88, 9], [12, 9], [88, 90], [12, 90], [88, 24], [12, 24], [88, 74], [12, 74], [50, 7], [50, 93]] as const;
/** La pone donde no tape texto, fotos con marco ni stickers. Si no cabe grande va más chica; si no hay hueco, en el que menos estorba. */
export function signSlide(s: Slide, size: Doc['size']): Slide {
  // «Feed concept» va limpio: la estrella es chica, en la franja del título. Si la lámina es solo foto, no lleva.
  if (s.bg.clean && s.layers.some((l) => l.type === 'text' && l.font === 'feed')) {
    if (s.layers.some((l) => isFirma(l.id))) return s;
    const t = s.layers.find((l) => l.type === 'text' && l.font === 'feed')!;
    return { ...s, layers: [...s.layers, ...starStamp({ x: 91, y: s.layers.some((l) => l.type === 'img') ? t.y : 8, w: 6.5 }).map((l) => ({ ...l, shadow: false }))] };
  }
  if (s.bg.calm && s.layers.every((l) => l.type === 'img' && l.flat)) return s;
  if (s.layers.some((l) => isFirma(l.id))) return s;
  const { w: W, h: H } = SIZES[size];
  const g = measureCtx();
  const boxes = s.layers
    .filter((l) => !(l.type === 'text' && l.role === 'deco' && !/\p{L}/u.test(l.text)) && !(l.type === 'shape' && l.w >= 70))
    .map((l) => ({ x: (l.x / 100) * W, y: (l.y / 100) * H, ...boundsOf(g, l, W, () => undefined) }));
  // En vertical, arriba y abajo quedan debajo de los botones de Instagram y TikTok.
  const spots = SPOTS.filter(([, y]) => size !== '916' || (y >= 9 && y <= 74));
  let best = { x: 88, y: 9, w: 7, over: Infinity };
  for (const w of [17, 13, 10, 7.5]) {
    const px = (w / 100) * W;
    for (const [x, y] of spots) {
      const over = boxes.reduce((n, b) => {
        const ox = (b.w + px) / 2 + 8 - Math.abs(b.x - (x / 100) * W);
        const oy = (b.h + px) / 2 + 8 - Math.abs(b.y - (y / 100) * H);
        return n + (ox > 0 && oy > 0 ? Math.min(ox, px) * Math.min(oy, px) : 0);
      }, 0);
      if (!over) return { ...s, layers: [...s.layers.filter((l) => !(l.type === 'text' && l.role === 'deco' && !/\p{L}/u.test(l.text))), ...starStamp({ x, y, w, rot: x > 50 ? 12 : -12 })] };
      if (w === 7.5 && over < best.over) best = { x, y, w, over };
    }
  }
  return { ...s, layers: [...s.layers, ...starStamp({ x: best.x, y: best.y, w: best.w })] };
}
/** Firma la portada y el cierre; en medio la lámina descansa. */
export const signed = (d: Doc): Doc => ({ ...d, slides: d.slides.map((s, i) => (i === 0 || i === d.slides.length - 1 ? signSlide(s, d.size) : s)) });

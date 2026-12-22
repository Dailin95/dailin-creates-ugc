/** Posts de una sola imagen y carruseles escritos: de la idea al editor, ya montados con tu estilo. */
import { brandText, newBg, type Brand, type Doc, type Layer } from './design';
import { photoLayer, shapeLayer } from './kits';
import { uid } from './mediastore';
import { carouselFromScript } from './repurpose';

export type Idea = { title: string; format: string | null; hook: string | null; script: string | null; cover_text: string | null; scenes: string | null };
export const isCarousel = (p: { title: string; script?: string | null }) => /^carrusel/i.test(p.title) || /^\s*diapositiva 1\s*:/i.test(p.script ?? '');
export const isPost = (p: { title: string; format: string | null; script?: string | null }) => /single post/i.test(p.format ?? '') || isCarousel(p);

/** Portada con el hueco de tu foto. El diseño sale de cómo es la foto: oscura, de piel o de producto. */
export function postDoc(p: Idea, b: Brand): { mode: 'cover' | 'carousel'; doc: Doc } {
  if (isCarousel(p)) {
    const text = (p.script ?? '').split('\n').map((l) => l.replace(/^\s*diapositiva\s+\d+\s*:\s*/i, '').trim()).filter(Boolean).join('\n\n');
    const doc = carouselFromScript(text || p.title, b);
    if (doc) return { mode: 'carousel', doc };
  }
  const title = (p.cover_text || p.hook || p.title).trim();
  const look = `${p.title} ${p.scenes ?? ''}`;
  const handle = (y: number, on = false) => brandText(b, 'handle', b.handle, { y, z: 20 }, on);
  let layers: Layer[];
  let bg = newBg(b);
  if (/oscur|negr|noche|dark/i.test(look)) {
    bg = { ...bg, kind: 'color', color: '#17131C' };
    layers = [
      // Un poco más ancha que el cuadro: así las esquinas redondas quedan fuera.
      photoLayer('', { shape: 'tall', w: 112, z: 0 }),
      shapeLayer('rect', '#17131C', { y: 90, w: 116, r: 0.36, opacity: 0.62, z: 5 }),
      brandText(b, 'title', title, { y: 82, size: 11, color: '#FFFFFF', bg: 'none', z: 20 }, true),
      handle(93, true)
    ];
  } else if (/piel|skin diaries/i.test(look)) {
    layers = [
      photoLayer('', { frame: 'polaroid', w: 62, y: 55, rot: -2.5, shadow: true, z: 0 }),
      brandText(b, 'title', title, { y: 12, size: 10.5, bg: 'none', z: 20 }),
      handle(95)
    ];
  } else {
    layers = [
      photoLayer('', { shape: 'arch', w: 66, y: 59, z: 0 }),
      brandText(b, 'title', title, { y: 12, size: 9.5, wrap: 94, bg: 'none', z: 20 }),
      handle(96)
    ];
  }
  return { mode: 'cover', doc: { size: '45', cur: 0, slides: [{ id: uid(), bg, layers }] } };
}

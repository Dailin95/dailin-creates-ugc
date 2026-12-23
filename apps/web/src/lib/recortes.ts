/**
 * Estilo «Recortes»: collage de papel arrugado, letra gordita, letras recortadas en papel de color, tarjetas y flechas punteadas.
 * Sale de la referencia que guardó Dailin el 2026-12-23. Solo se tomó la manera de diseñar: textos, dibujos y stickers son suyos.
 */
import { SIZES, brandText, layoutText, measureCtx, newSlide, photoBg, type Brand, type ImgL, type Layer, type ShapeKind, type ShapeL, type SizeKey, type Slide, type TextL } from './design';
import { uid } from './mediastore';

const CREAM = '#FFFAF0';
const KRAFT = '#F1DFB8';
const shape = (kind: ShapeKind, color: string, at: Partial<ShapeL>): ShapeL => ({ id: uid(), type: 'shape', kind, color, x: 50, y: 50, w: 40, r: 1, rot: 0, opacity: 1, stroke: 0, ...at });
const pic = (fileId: string, at: Partial<ImgL>): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 50, rot: 0, opacity: 1, flip: false, cut: false, ...at });
const curl = (color: string, at: Partial<ShapeL>) => shape('curl', color, { w: 17, r: 0.55, stroke: 0.42, dash: true, z: 470, ...at });
const stars = (at: Partial<ShapeL>) => shape('confeti', '#8E2C86', { w: 34, r: 0.62, z: 4, ...at });

/** La letra más grande que cabe, sin salirse ni partir una palabra. */
function fill(l: TextL, W: number, H: number, max: number, high: number): TextL {
  const g = measureCtx();
  let o = { ...l, size: max };
  for (; o.size > 3.6; o = { ...o, size: Math.round((o.size - 0.3) * 10) / 10 }) {
    const t = layoutText(g, o, W);
    if (t.h <= (H * high) / 100 && t.w <= (W * (o.wrap ?? 84)) / 100 + 1) break;
  }
  return o;
}
const high = (l: TextL, W: number, H: number) => (layoutText(measureCtx(), l, W).h / H) * 100;

const SMALL = /^(para|como|cómo|desde|hasta|sobre|entre|pero|porque|cuando|cuándo|donde|dónde|with|your|from|that|this|what|when|esta|este|esto|todo|toda|mucho|muchos|muchas|más)$/i;
/** La palabra que va en letras recortadas: una sigla (UGC, IA) o la última palabra fuerte y corta. */
export function keyWord(title: string): [string, string, string] {
  const s = title.replace(/\s+/g, ' ').trim();
  const words = s.split(' ');
  const bare = (w: string) => w.replace(/^[¿¡«"“(]+|[?!.,:;»"”)…]+$/g, '');
  let i = words.findIndex((w) => /^[A-ZÁÉÍÓÚÑ]{2,5}$/.test(bare(w)) && !/^(NO|SI|SÍ|DE|LA|EL|MI|TU|YO)$/.test(bare(w)));
  if (i < 0 && words.length > 2) for (let k = words.length - 1; k > 0; k--) { const b = bare(words[k]); if (b.length >= 4 && b.length <= 9 && !SMALL.test(b)) { i = k; break; } }
  if (i < 0) return [s, '', ''];
  return [words.slice(0, i).join(' '), bare(words[i]), words.slice(i + 1).join(' ')];
}
/** Primera frase corta como título; lo demás es el texto. */
function parts(text: string): [string, string] {
  const nl = text.indexOf('\n');
  if (nl > 0 && nl < 60) return [text.slice(0, nl).trim(), text.slice(nl + 1).replace(/\s+/g, ' ').trim()];
  const s = text.replace(/\s+/g, ' ').trim();
  const m = /^(.{3,44}?[.:?!…])\s+(.{10,})$/.exec(s);
  return m ? [m[1].replace(/[.:]$/, ''), m[2]] : ['', s];
}
const phrases = (t: string) => (t.match(/[^.!?…]+[.!?…]*/g) ?? []).map((x) => x.trim()).filter(Boolean);

function heading(b: Brand, title: string, size: SizeKey, on: boolean, mid: number, room: number): Layer[] {
  const { w: W, h: H } = SIZES[size];
  const [a, key, z] = keyWord(title);
  const T = (t: string, max: number, hi: number) => fill(brandText(b, 'title', t, { wrap: 80, align: 'center', lh: 1.02, z: 500 }, on), W, H, max, hi);
  if (!key) return [{ ...T(a, 13, room), y: mid }];
  const cut = fill(brandText(b, 'title', key, { bg: 'cut', wrap: 76, upper: key.length < 6, color: b.ink, shadow: false, align: 'center', z: 510 }), W, H, key.length < 5 ? 21 : 15, room * 0.42);
  const share = a && z ? 0.29 : 0.56;
  const top = a ? T(a, 12.5, room * share) : null;
  const end = z ? T(z, 12.5, room * share) : null;
  const hs = [top, cut, end].map((l) => (l ? high(l, W, H) : 0));
  const gap = 1.4;
  let y = mid - (hs[0] + hs[1] + hs[2] + gap * ((top ? 1 : 0) + (end ? 1 : 0))) / 2;
  const out: Layer[] = [];
  [top, cut, end].forEach((l, k) => {
    if (!l) return;
    out.push({ ...l, y: y + hs[k] / 2 });
    y += hs[k] + gap;
  });
  const first = out[0] as TextL;
  const t = layoutText(measureCtx(), first, W);
  out.push(shape('rayos', on ? CREAM : b.ink, { x: Math.max(7, 50 - (t.w / W) * 50 - 2.5), y: first.y - (hs[top ? 0 : 1] / 2) - 1.5, w: 11, r: 0.8, stroke: 0.75, rot: -18, z: 505 }));
  return out;
}

export function recCover(b: Brand, title: string, sub: string, frame: string, size: SizeKey): Slide {
  const s = newSlide(b);
  const tall = size === '916';
  const on = Boolean(frame);
  s.bg = on ? { ...photoBg(frame, b), dim: 34 } : { ...s.bg, kind: 'color', pattern: 'paper' };
  const ink = on ? CREAM : b.ink;
  // La frase corta y su flecha van juntas: la flecha empieza donde termina la letra.
  const say = sub ? fill(brandText(b, 'label', sub, { rot: -4, wrap: 70, color: ink, shadow: on, z: 520 }), SIZES[size].w, SIZES[size].h, 5.8, 6) : null;
  const sw = say ? (layoutText(measureCtx(), say, SIZES[size].w).w / SIZES[size].w) * 100 : 0;
  const sx = Math.min(62, 74 - sw / 2);
  s.layers = [
    ...(on ? [] : [shape('cuadro', b.bg2, { x: 78, y: 1, w: 74, r: 0.34, rot: 4, z: 2, shadow: true }), shape('roto', KRAFT, { x: 50, y: 99, w: 112, r: 0.26, z: 3, shadow: true }), stars({ x: 26, y: 8, w: 30 })]),
    ...heading(b, title, size, on, tall ? 34 : 39, tall ? 32 : 46),
    ...(say ? [{ ...say, x: sx, y: tall ? 63 : 74 }, curl(ink, { x: sx + sw / 2 + 11, y: tall ? 63.3 : 74.5 })] : []),
    brandText(b, 'handle', b.handle, { x: 50, y: tall ? 72 : 93, color: ink, shadow: on, z: 520 })
  ];
  return s;
}
/** Tres láminas que se turnan: título en tira de papel, tarjetas y foto con hoja rota. */
export function recPoint(b: Brand, i: number, n: number, text: string, frame: string, size: SizeKey = '45'): Slide {
  const { w: W, h: H } = SIZES[size];
  const up = size === '916' ? 1.35 : 1;
  const s = newSlide(b);
  s.bg = { ...s.bg, kind: 'color', pattern: 'paper' };
  const [head, rest] = parts(text);
  const line = phrases(rest);
  const T = (t: string, at: Partial<TextL>, max: number, hi: number) => fill(brandText(b, 'title', t, { wrap: 74, align: 'center', lh: 1.04, z: 500, ...at }), W, H, max, hi);
  const B = (t: string, at: Partial<TextL>, max: number, hi: number) => fill(brandText(b, 'body', t, { wrap: 66, align: 'center', lh: 1.24, z: 500, ...at }), W, H, max, hi);
  const foot: Layer[] = [brandText(b, 'handle', b.handle, { x: 50, y: 95, z: 520 })];
  const scrap = (y: number, color: string, kind: 'roto' | 'cuadro', x = 50) => shape(kind, color, { x, y, w: 118, r: 0.3, z: 2, shadow: true });
  // Con dos o tres frases cortas, cada una va en su tarjeta; si no, no se inventan tarjetas.
  const cards = line.length >= 2 && line.length <= 3 && line.every((x) => x.length < 130);
  const k = cards && i % 2 === 0 ? 1 : frame && i % 2 ? 2 : cards ? 1 : 0;
  if (k === 1) {
    const top = head ? 27 : 14;
    const each = (84 - top) / line.length;
    const r = (((each - 2.6) / 100) * H) / (W * 0.72);
    s.layers = [
      scrap(100, i % 2 ? b.bg2 : KRAFT, 'cuadro'),
      stars({ x: 88, y: 5, w: 24 }),
      ...(head ? [T(head, { y: 16 }, 9.5, 15)] : []),
      ...line.flatMap((t, j): Layer[] => {
        const y = top + each * (j + 0.5);
        return [shape('rect', '#FFFFFF', { panel: 'claro', tint: 88, round: 16, soft: 0, y, w: 72, r, shadow: true, rot: j % 2 ? 0.7 : -0.7, z: 20 + j }), B(t, { y, wrap: 62, rot: j % 2 ? 0.7 : -0.7 }, 5.8 * up, each - 5)];
      }),
      ...foot
    ];
  } else if (k === 2) {
    const body = B(rest, { y: 74, wrap: 66 }, 5.8 * up, 21);
    s.layers = [
      scrap(2, b.bg2, 'cuadro', 40),
      pic(frame, { frame: 'polaroid', w: 40, x: 50, y: size === '916' ? 34 : 33, rot: i % 4 === 1 ? 4 : -4, z: 30 }),
      ...(head ? [{ ...T(head, {}, 7.6, 9), y: 59.5 }] : []),
      shape('roto', CREAM, { y: head ? 77 : 74, w: 78, r: ((head ? 0.27 : 0.33) * H) / (W * 0.78), z: 12, shadow: true, rot: -0.8 }),
      { ...body, y: head ? 77 : 74 },
      ...foot
    ];
  } else {
    const strip = head ? T(head, { wrap: 66 }, 7.8, 11) : null;
    const y = 54;
    s.layers = [
      scrap(100, i % 2 ? b.bg2 : KRAFT, 'roto'),
      stars({ x: 14, y: 90 }),
      ...(strip
        ? [shape('tape', '#FFFFFF', { y: 19, w: 78, r: (((high(strip, W, H) + 5) / 100) * H) / (W * 0.78), rot: -1.2, z: 20, shadow: true }), { ...strip, y: 19, rot: -1.2 }]
        : [brandText(b, 'title', String(i + 1), { bg: 'cut', size: 15, y: 20, color: b.ink, shadow: false, align: 'center', z: 500 })]),
      shape('roto', CREAM, { y, w: 80, r: (0.44 * H) / (W * 0.8), z: 10, shadow: true, rot: 0.6 }),
      B(rest, { y, wrap: 64 }, 7 * up, 34),
      ...(i < n - 1 ? [brandText(b, 'label', 'sigue leyendo', { x: 62, y: 83, size: 4.6, z: 520 }), curl(b.ink, { x: 85, y: 84 })] : []),
      ...foot
    ];
  }
  s.script = text;
  return s;
}
export function recEnd(b: Brand, cta: string, size: SizeKey = '45'): Slide {
  const s = newSlide(b);
  s.bg = { ...s.bg, kind: 'color', pattern: 'paper' };
  s.layers = [
    shape('cuadro', b.bg2, { x: 30, y: 1, w: 90, r: 0.3, rot: -3, z: 2, shadow: true }),
    shape('roto', KRAFT, { y: 100, w: 118, r: 0.3, z: 3, shadow: true }),
    stars({ x: 84, y: 16 }),
    ...heading(b, cta, size, false, 42, 40),
    brandText(b, 'label', 'sígueme para más', { x: 50, y: size === '916' ? 64 : 72, size: 5.8, rot: -3, z: 520 }),
    shape('heart', b.accent, { x: 74, y: size === '916' ? 66 : 75.5, w: 5, r: 0.92, rot: 12, z: 520 }),
    brandText(b, 'handle', b.handle, { y: 94, size: 3.4, z: 520 })
  ];
  s.script = cta;
  return s;
}
export function recPost(b: Brand, quote: string, frame = ''): Slide {
  const s = recCover(b, quote, 'guárdalo', frame, '45');
  s.script = quote;
  return s;
}

/**
 * Tres estilos de carrusel sacados de las referencias que eligió Dailin el 2026-12-24:
 * «Marcador» (mesa de trabajo, hoja y resaltador), «Degradado» (color difuminado, palabra grande en cursiva y ventana)
 * y «Guía» (burbujas, título gordito y tarjetas). «Pantalla de iPhone» es del 2026-12-25, como el teléfono de su portafolio. Se tomó la manera de diseñar; textos, colores y dibujos son suyos.
 */
import { HOUSE, SIZES, brandText, layoutText, measureCtx, newSlide, type Bg, type Brand, type ImgL, type Layer, type Look, type ShapeKind, type ShapeL, type SizeKey, type Slide, type TextL } from './design';
import { uid } from './mediastore';
import { seedOf, topicsOf } from './topics';
import { PAPEL, isNight, nichoOf } from './nicho';

const WHITE = '#FFFFFF';
const shape = (kind: ShapeKind, color: string, at: Partial<ShapeL>): ShapeL => ({ id: uid(), type: 'shape', kind, color, x: 50, y: 50, w: 40, r: 1, rot: 0, opacity: 1, stroke: 0, ...at });
const pic = (fileId: string, at: Partial<ImgL>): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 50, rot: 0, opacity: 1, flip: false, cut: false, ...at });

// ---------- Medir ----------
const sizeOf = (l: TextL, W: number, H: number) => {
  const t = layoutText(measureCtx(), l, W);
  return { w: (t.w / W) * 100, h: (t.h / H) * 100 };
};
/** La letra más grande que cabe en ese alto (en %), sin partir palabras ni dejar una sola palabra corta al final. */
export function fill(l: TextL, size: SizeKey, max: number, room: number): TextL {
  const { w: W, h: H } = SIZES[size];
  const wrap = l.wrap ?? 84;
  let o = { ...l, size: max };
  for (; o.size > 3.4; o = { ...o, size: Math.round((o.size - 0.2) * 10) / 10 }) {
    const t = sizeOf(o, W, H);
    if (t.h <= room && t.w <= wrap + 0.1) break;
  }
  const lines = layoutText(measureCtx(), o, W).lines;
  // Una palabra sola en la última línea se ve olvidada: se estrecha un poco el renglón para repartir.
  if (lines.length > 1 && !lines[lines.length - 1].includes(' ') && lines[lines.length - 1].length < 9) {
    for (let w = wrap - 4; w > wrap * 0.6; w -= 4) {
      const n = layoutText(measureCtx(), { ...o, wrap: w }, W).lines;
      if (n.length > lines.length) break;
      if (n[n.length - 1].includes(' ')) return { ...o, wrap: w };
    }
  }
  return o;
}
/** Reparte varios textos de arriba a abajo dentro de una franja y los centra. */
export function column(ls: TextL[], size: SizeKey, top: number, bottom: number, gap: number): TextL[] {
  const { w: W, h: H } = SIZES[size];
  const hs = ls.map((l) => sizeOf(l, W, H).h);
  let y = (top + bottom - hs.reduce((a, b) => a + b, 0) - gap * (ls.length - 1)) / 2;
  return ls.map((l, i) => {
    const o = { ...l, y: y + hs[i] / 2 };
    y += hs[i] + gap;
    return o;
  });
}
/** Alinea a la izquierda desde el borde `at` (en %). */
const left = (l: TextL, size: SizeKey, at: number): TextL => ({ ...l, align: 'left', x: at + sizeOf(l, SIZES[size].w, SIZES[size].h).w / 2 });

const RATIO = { square: 1, tall: 1.25, wide: 0.66 } as const;
/** La foto más grande que cabe en esa franja, con su forma. Nunca tapa el texto ni se sale. */
function photoIn(fileId: string, size: SizeKey, y0: number, y1: number, maxW: number, at: Partial<ImgL> = {}, shape: keyof typeof RATIO = 'square'): ImgL {
  const w = Math.min(maxW, ((y1 - y0) * SIZES[size].h) / (SIZES[size].w * RATIO[shape]));
  return pic(fileId, { shape, w, y: (y0 + y1) / 2, shadow: true, border: 2, borderColor: WHITE, z: 60, ...at });
}

// ---------- Leer el texto ----------
/** Separa la idea principal de su explicación. No inventa: si no hay dos partes, todo es la idea. */
export function ideaOf(text: string): { head: string; rest: string; list: string[] } {
  const rows = text.split('\n').map((x) => x.replace(/^[\s•\-–\[]+|[\s\]]+$/g, '').trim()).filter(Boolean);
  if (rows.length > 2) return { head: rows[0].replace(/:$/, ''), rest: '', list: rows.slice(1, 6) };
  if (rows.length === 2 && rows[0].length < 70) return { head: rows[0], rest: rows[1], list: [] };
  const s = rows.join(' ').replace(/\s+/g, ' ');
  // Una pregunta se corta en su cierre, nunca en los dos puntos de adentro.
  const m = (s.startsWith('¿') ? /^(¿[^?]{3,80}\?)\s+(.{8,})$/ : /^(.{3,56}?(?:[.?!…]|:| =))\s+(.{8,})$/).exec(s);
  return m ? { head: m[1].replace(/\s*[.:=]$/, ''), rest: m[2], list: [] } : { head: s, rest: '', list: [] };
}
const phrases = (t: string) => (t.match(/[^.!?…]+[.!?…]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
/** «Antes de ponerte un parche en | un granito»: la parte final, que es la que se agranda. */
export function lastBig(text: string): [string, string] {
  const s = text.replace(/\s+/g, ' ').trim();
  const words = s.split(' ');
  if (words.length < 3) return ['', s];
  let i = words.length - 1;
  // Una palabra muy corta sola no luce grande: toma también la anterior.
  if (words[i].length < 5 && i > 1) i--;
  return [words.slice(0, i).join(' '), words.slice(i).join(' ')];
}

type Kit = {
  cover: (b: Brand, title: string, sub: string, frame: string, size: SizeKey) => Slide;
  point: (b: Brand, i: number, n: number, text: string, frame: string, size?: SizeKey) => Slide;
  end: (b: Brand, cta: string, size?: SizeKey) => Slide;
  post: (b: Brand, quote: string, frame: string) => Slide;
};
const base = (b: Brand, bg: Partial<Bg>, layers: Layer[], script: string): Slide => {
  const s = newSlide(b);
  return { ...s, bg: { ...s.bg, kind: 'color', ...bg }, layers, script };
};
const foot = (b: Brand, at: Partial<TextL> = {}) => brandText(b, 'handle', b.handle, { y: 95.5, size: 3, z: 600, ...at });
const curl = (color: string, at: Partial<ShapeL>) => shape('curl', color, { w: 15, r: 0.55, stroke: 0.5, dash: true, z: 470, ...at });

// ---------- Marcador ----------
const YELLOW = '#FFE66B';
const mBg: Partial<Bg> = { pattern: 'tapete' };
const sheet = (size: SizeKey, y: number, h: number, rot: number, at: Partial<ShapeL> = {}) => shape('rect', WHITE, { panel: 'claro', tint: 100, soft: 0, round: 1, w: 87, r: ((h / 100) * SIZES[size].h) / (SIZES[size].w * 0.87), y, rot, shadow: true, z: 5, ...at });
const tape = (color: string, at: Partial<ShapeL>) => shape('tape', color, { w: 24, r: 0.24, z: 40, opacity: 0.86, ...at });
const mark = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'title', t, { bg: 'box', bgColor: YELLOW, color: b.ink, align: 'left', wrap: 74, lh: 1.02, z: 500, ...at });
const tag = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'label', `[${t}]`, { z: 510, ...at });
const marcador: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    const [y0, y1] = tall ? [14, 82] : [7, 91];
    const cut = frame ? y0 + (y1 - y0) * 0.5 : y1 - 13;
    const t = left(fill(mark(b, title, { wrap: 76 }), size, 16, cut - y0 - 7), size, 12);
    const h = sizeOf(t, SIZES[size].w, SIZES[size].h).h;
    const y = frame ? y0 + 6 + h / 2 : (y0 + y1) / 2 - 3;
    const below = y + h / 2;
    const extra: Layer[] = [];
    if (frame) {
      const p = photoIn(frame, size, below + 3.5, y1 - 4, 54, { rot: -2 }, tall ? 'tall' : 'square');
      const from = 12 + p.w + 4;
      extra.push({ ...p, x: 12 + p.w / 2 }, { ...left(fill(tag(b, sub, { wrap: 88 - from, lh: 1.16 }), size, 5.4, 16), size, from), y: p.y - 3 }, curl(b.ink, { x: from + 9, y: p.y + 9 }));
    } else extra.push({ ...left(tag(b, sub), size, 12), y: Math.min(y1 - 5, below + 6) }, curl(b.ink, { x: 76, y: Math.min(y1 - 5, below + 6.5) }));
    return base(b, mBg, [sheet(size, (y0 + y1) / 2, y1 - y0, -1.2), tape(b.bg2, { x: 80, y: y0 + 0.5, rot: 8 }), { ...t, y }, ...extra, foot(b, { color: WHITE })], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const [y0, y1] = tall ? [16, 80] : [8, 90];
    const { head, rest, list } = ideaOf(text);
    const photo = frame && i % 2 === 0 && !list.length ? frame : '';
    const y2 = photo ? y0 + (y1 - y0) * 0.56 : y1 - 6;
    const top = y0 + 13;
    const big = left(fill(mark(b, head, rest || list.length ? { wrap: 74 } : { bgColor: i % 2 ? b.bg2 : YELLOW, wrap: 74 }), size, rest || list.length ? 11.5 : 14.5, (y2 - top) * (rest || list.length ? 0.5 : 0.92)), size, 12);
    const more = list.length
      ? list.map((x) => left(fill(brandText(b, 'body', x, { wrap: 60, align: 'left', lh: 1.15, z: 500 }), size, 6, 7.5), size, 22))
      : rest ? [left(fill(brandText(b, 'body', rest, { wrap: 72, align: 'left', lh: 1.26, z: 500 }), size, 7.8, (y2 - top) * 0.46), size, 12)] : [];
    const texts = column([big, ...more], size, top, y2, list.length ? 3 : 4);
    const checks = list.length ? texts.slice(1).flatMap((t): Layer[] => [shape('rect', b.accent, { w: 5.4, r: 1, x: 15.5, y: t.y, stroke: 0.6, z: 500 }), shape('underline', b.accent, { w: 5.6, r: 0.7, x: 16.4, y: t.y - 0.6, rot: -36, stroke: 0.8, z: 501 })]) : [];
    return base(b, mBg, [
      sheet(size, (y0 + y1) / 2, y1 - y0, i % 2 ? 1 : -1),
      tape(i % 2 ? YELLOW : b.bg2, { x: i % 2 ? 78 : 24, y: y0 + 0.4, rot: i % 2 ? 7 : -7 }),
      ...(n > 1 ? [{ ...left(tag(b, `${i + 1} de ${n}`, { size: 4 }), size, 12), y: y0 + 7.5 }] : []),
      ...texts, ...checks,
      ...(photo ? [photoIn(photo, size, y2 + 1, y1 - 3.5, 74, { rot: 1 }, 'wide')] : i < n - 1 ? [curl(b.ink, { x: 80, y: y1 - 5 })] : []),
      foot(b, { color: WHITE })
    ], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    const [y0, y1] = tall ? [24, 74] : [13, 86];
    const t = left(fill(mark(b, cta, { bgColor: b.bg2 }), size, 14, 34), size, 12);
    const [a, c] = column([t, left(tag(b, 'sígueme para más', { size: 5 }), size, 12)], size, y0 + 5, y1 - 5, 5);
    return base(b, mBg, [sheet(size, (y0 + y1) / 2, y1 - y0, 1.4), tape(YELLOW, { x: 50, y: y0 + 0.4, rot: -3 }), a, c, shape('heart', b.accent, { w: 8, r: 0.92, x: 80, y: c.y, rot: 12, z: 520 }), foot(b, { color: WHITE, size: 3.8 })], cta);
  },
  post(b, quote, frame) {
    const s = marcador.cover(b, quote, 'guárdalo', frame, '45');
    return { ...s, layers: s.layers.filter((l) => !(l.type === 'shape' && l.kind === 'curl')) };
  }
};

// ---------- Degradado ----------
const aBg: Partial<Bg> = { pattern: 'aurora' };
const ital = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'title', t, { wrap: 88, lh: 0.98, z: 500, ...at });
const plain = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'title', t, { font: b.bodyFont, color: b.ink, wrap: 80, lh: 1.08, z: 500, ...at });
/** Primera parte derecha y el final grande en cursiva. */
function duo(b: Brand, text: string, size: SizeKey, top: number, bottom: number, max = 21): TextL[] {
  const [a, z] = lastBig(text);
  const room = bottom - top;
  const share = a.length > 34 ? 0.56 : a.length > 16 ? 0.46 : 0.34;
  const small = a ? fill(plain(b, a), size, Math.min(10, max * 0.5), room * share) : null;
  const big = fill(ital(b, z), size, max, room * (a ? 1 - share - 0.04 : 0.95));
  return column(small ? [small, big] : [big], size, top, bottom, 0.6);
}
const badge = (b: Brand, t: string, at: Partial<TextL>) => brandText(b, 'small', t, { font: b.bodyFont, size: 4, bg: 'pill', bgColor: b.accent, color: WHITE, upper: false, shadow: false, z: 520, rot: -4, ...at });
const windowOf = (size: SizeKey, y0: number, y1: number) => shape('rect', WHITE, { panel: 'ventana', tint: 94, soft: 0, round: 5, edge: true, w: 84, r: (((y1 - y0) / 100) * SIZES[size].h) / (SIZES[size].w * 0.84), y: (y0 + y1) / 2, shadow: true, z: 10 });
const degradado: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    const texts = duo(b, title, size, tall ? 14 : 7, frame ? (tall ? 42 : 43) : tall ? 72 : 76, 27);
    const y = tall ? 79 : frame ? 88.5 : 85;
    const say = fill(brandText(b, 'label', sub, { rot: -3, z: 520, wrap: 60 }), size, 7, 6);
    const sw = sizeOf(say, SIZES[size].w, SIZES[size].h).w;
    return base(b, aBg, [
      ...texts,
      ...(frame ? [photoIn(frame, size, tall ? 45 : 46, tall ? 74 : 84, 84, {}, tall ? 'square' : 'wide')] : []),
      { ...say, x: 42, y }, curl(b.accent, { x: 42 + sw / 2 + 12, y: y + 0.4 }),
      foot(b)
    ], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const { head, rest, list } = ideaOf(text);
    const [t0, end] = tall ? [14, 80] : [6, 91];
    const alone = !rest && !list.length;
    const photo = frame && (alone || i % 2 === 1) && !list.length ? frame : '';
    // Una idea sola va grande y sin ventana vacía; con explicación, la explicación va en la ventana.
    if (alone && !photo) return base(b, aBg, [
      ...duo(b, head, size, t0 + 10, end - 8, 25),
      ...(n > 1 ? [badge(b, `${i + 1}/${n}`, { x: 50, y: t0 + 4, size: 5.8 })] : []),
      shape('underline', b.accent, { y: end - 4, w: 34, r: 0.16, stroke: 0.9, z: 400 }), foot(b)
    ], text);
    const mid = t0 + (end - t0) * (head.length > 44 ? 0.46 : 0.38);
    const inner = mid + 8;
    const body: TextL[] = list.length
      ? column(list.map((x) => fill(brandText(b, 'body', x, { wrap: 66, bg: 'pill', bgColor: b.bg2, color: b.ink, lh: 1.2, z: 500 }), size, 6, 6.4)), size, inner, end - 3, 3)
      : rest ? column([fill(brandText(b, 'body', rest, { wrap: 70, lh: 1.26, z: 500 }), size, 8.4, photo ? (end - inner) * 0.36 : end - inner - 5)], size, photo ? end - (end - inner) * 0.4 : inner, end - 2, 0) : [];
    return base(b, aBg, [
      ...duo(b, head, size, t0, mid - 3, 19),
      windowOf(size, mid + 1, end),
      ...(photo ? [photoIn(photo, size, inner - 0.6, rest ? end - (end - inner) * 0.4 : end - 2.5, 76, { shadow: false, border: 0 }, 'wide')] : []),
      ...body,
      ...(n > 1 ? [badge(b, `${i + 1}/${n}`, { x: 87, y: mid + 1, size: 5.4, rot: 6 })] : []),
      foot(b)
    ], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    return base(b, aBg, [
      ...duo(b, cta, size, tall ? 24 : 14, tall ? 62 : 66, 25),
      brandText(b, 'label', 'sígueme para más', { y: tall ? 68 : 76, rot: -3, z: 520 }),
      badge(b, b.handle, { y: tall ? 75 : 86, rot: 0, size: 4.4 })
    ], cta);
  },
  post(b, quote, frame) {
    const s = degradado.cover(b, quote, 'guárdalo', frame, '45');
    return { ...s, layers: s.layers.filter((l) => !(l.type === 'shape' && l.kind === 'curl')).map((l) => (l.type === 'text' && l.role === 'label' ? { ...l, x: 50 } : l)) };
  }
};

// ---------- Guía ----------
const gBg: Partial<Bg> = { pattern: 'burbujas' };
const puff = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'title', t, { wrap: 82, lh: 1.12, z: 500, ...at });
const pill = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'label', t, { z: 520, ...at });
const card = (size: SizeKey, x: number, y0: number, y1: number, w: number, rot = 0) => shape('rect', WHITE, { panel: 'claro', tint: 94, soft: 0, round: 14, x, w, r: (((y1 - y0) / 100) * SIZES[size].h) / ((SIZES[size].w * w) / 100), y: (y0 + y1) / 2, rot, shadow: true, z: 20 });
const guia: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    const [y0, y1] = frame ? (tall ? [13, 42] : [6, 44]) : tall ? [20, 66] : [10, 74];
    const [t] = column([fill(puff(b, title, { wrap: 86 }), size, 17, y1 - y0)], size, y0, y1, 0);
    return base(b, gBg, [
      t,
      ...(frame ? [photoIn(frame, size, tall ? 45 : 46.5, tall ? 77 : 86, 70, { border: 3 }, tall ? 'tall' : 'square')] : []),
      pill(b, sub, frame && !tall ? { y: 87.5, size: 5 } : { y: tall ? 81 : 82 }), foot(b)
    ], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const { head, rest, list } = ideaOf(text);
    const [t0, end] = tall ? [15, 79] : [6, 91];
    const alone = !rest && !list.length;
    const photo = frame && !list.length && (alone || i % 2 === 0) ? frame : '';
    const num = n > 1 ? [pill(b, String(i + 1), { x: 50, y: t0 + 2.8, size: 6.4 })] : [];
    const from = n > 1 ? t0 + 8 : t0;
    if (alone) {
      const cut = photo ? from + (end - from) * 0.44 : end - 4;
      const [t] = column([fill(puff(b, head), size, 15, cut - from)], size, from, cut, 0);
      return base(b, gBg, [...num, t, ...(photo ? [photoIn(photo, size, cut + 2.5, end - 0.5, 70, { border: 3 }, tall ? 'tall' : 'square')] : []), foot(b)], text);
    }
    const mid = from + (end - from) * (head.length > 40 ? 0.42 : 0.33);
    const [t] = column([fill(puff(b, head), size, 13, mid - from - 1)], size, from, mid - 1, 0);
    const two = phrases(rest);
    const T = (x: string, wrap: number, max: number, room: number) => fill(brandText(b, 'body', x, { wrap, lh: 1.24, z: 500 }), size, max, room);
    const layers: Layer[] = [];
    if (list.length) {
      const each = (end - mid - 1) / list.length;
      list.forEach((x, k) => { const y = mid + 1 + each * k; layers.push(card(size, 50, y + 0.8, y + each - 0.8, 80, k % 2 ? 0.6 : -0.6), { ...T(x, 70, 6, each - 4), y: y + each / 2 }); });
    } else if (photo) {
      layers.push(photoIn(photo, size, mid + 3, end - 1, 42, { x: 26.5, border: 3, rot: -2 }, 'tall'), card(size, 72, mid + 3, end - 1, 45, 1), { ...T(rest, 37, 6, end - mid - 10), x: 72, y: (mid + end) / 2 + 1, rot: 1 });
    } else if (two.length === 2 && two.every((x) => x.length > 14 && x.length < 90)) {
      // Dos frases: dos tarjetas, una al lado de la otra en 4:5 y una encima de la otra en vertical.
      two.forEach((x, k) => {
        if (tall) { const h = (end - mid - 3) / 2; const y = mid + 2 + (h + 1.5) * k; layers.push(card(size, 50, y, y + h, 82), { ...T(x, 70, 7.4, h - 5), y: y + h / 2 }); }
        else layers.push(card(size, k ? 73 : 27, mid + (k ? 6 : 2), end - (k ? 1 : 5), 43, k ? 1.4 : -1.4), { ...T(x, 35, 6.8, end - mid - 14), x: k ? 73 : 27, y: (mid + end) / 2 + (k ? 2.5 : -1.5), rot: k ? 1.4 : -1.4 });
      });
    } else layers.push(card(size, 50, mid + 2, end - 1, 82, -0.8), { ...T(rest, 68, 9.4, end - mid - 10), y: (mid + end) / 2 + 0.5, rot: -0.8 });
    return base(b, gBg, [...num, t, ...layers, foot(b)], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    const [t] = column([fill(puff(b, cta, { wrap: 84 }), size, 17, tall ? 34 : 50)], size, tall ? 26 : 14, tall ? 62 : 66, 0);
    return base(b, gBg, [t, pill(b, 'sígueme para más', { y: tall ? 68 : 75 }), shape('heart', b.accent, { w: 8, r: 0.92, x: 80, y: tall ? 73 : 82, rot: 14, z: 520 }), foot(b, { y: tall ? 76 : 86, size: 4.2 })], cta);
  },
  post: (b, quote, frame) => guia.cover(b, quote, 'guárdalo', frame, '45')
};

// ---------- Pantalla de iPhone ----------
/** Colores de iPhone que se ofrecen con un toque; después puede ponerle cualquiera. */
export const SHELLS: [string, string][] = [['Negro', '#14110E'], ['Blanco', '#F4F1EC'], ['Rosa', '#F7A9C8'], ['Azul', '#7FAEE0'], ['Lila', '#C3B1EE'], ['Verde', '#A9C9A4'], ['Dorado', '#DDBE93'], ['Rojo', '#C4161C']];
export const phoneLayer = (fileId = '', at: Partial<ImgL> = {}): ImgL => pic(fileId, { shape: 'phone', w: 40, border: 3.4, borderColor: '#14110E', screen: WHITE, shadow: true, ...at });
const TALL = 2.07;
/** Lugar de un iPhone que empieza en `top` (en %) y se sale por abajo si no cabe. */
const from = (size: SizeKey, w: number, top: number) => top + (w * TALL * SIZES[size].w) / SIZES[size].h / 2;
/** Fondos que se turnan: papel, liso y cuadrícula, para que las láminas no se vean iguales. */
const pBg = (b: Brand, i: number): Partial<Bg> => ([{ color: b.bg, pattern: 'paper' as const }, { color: b.bg2, pattern: 'dots' as const }, { color: '#FFF6E6', pattern: 'grid' as const }])[i % 3];
const big = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'title', t, { wrap: 88, z: 500, ...at });
const thin = (b: Brand, t: string, at: Partial<TextL> = {}) => brandText(b, 'label', t, { wrap: 80, z: 510, ...at });
const pantalla: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    const [y0, y1] = tall ? [12, 39] : [7.5, 43];
    const w = tall ? 48 : 38;
    const top = y1 + (tall && frame ? 8 : 3);
    const [t] = column([fill(big(b, title), size, 21, y1 - y0)], size, y0, y1, 0);
    const inside = tall ? 28 : 24;
    return base(b, pBg(b, 0), [
      t,
      phoneLayer(frame, { w, y: from(size, w, top), z: 60, screen: b.bg2 }),
      // Sin foto, la pantalla lleva el texto: nunca queda un teléfono vacío.
      ...(frame ? [tall ? { ...fill(thin(b, sub), size, 8, 4.5), y: y1 + 4 } : fill(thin(b, sub, { x: 84.5, y: 68, rot: -8, wrap: 26 }), size, 7, 20)] : [{ ...fill(thin(b, sub, { wrap: w - 12 }), size, 12, 20), y: top + inside }]),
      foot(b, { y: tall ? 9.5 : 4.2 })
    ], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const { head, rest, list } = ideaOf(text);
    const bg = pBg(b, i + 1);
    const num = n > 1 ? `${i + 1} de ${n}` : '';
    if (frame && !list.length) {
      // Con captura: el teléfono entero a un lado y la idea al otro.
      const side = i % 2 ? 1 : -1;
      const w = tall ? 38 : 34;
      const x = side < 0 ? 24 : 76;
      const tx = side < 0 ? 71 : 29;
      const [y0, y1] = tall ? [22, 76] : [12, 88];
      const texts = column([
        ...(num ? [thin(b, num, { size: 6, wrap: 44 })] : []),
        fill(big(b, head, { wrap: 50 }), size, 12.5, (y1 - y0) * (rest ? 0.46 : 0.8)),
        ...(rest ? [fill(brandText(b, 'body', rest, { wrap: 48, lh: 1.24, z: 500 }), size, 5.6, (y1 - y0) * 0.4)] : [])
      ], size, y0, y1, 3).map((l) => ({ ...l, x: tx }));
      return base(b, bg, [phoneLayer(frame, { w, x, y: 49, rot: side * 3, z: 60 }), ...texts, foot(b, { y: tall ? 88 : 96 })], text);
    }
    // Sin captura: la idea se lee dentro de la pantalla, como en una app.
    const w = tall ? 70 : 60;
    const top = tall ? 15 : 12;
    const [y0, y1] = tall ? [23, 78] : [24, 93];
    const inner = w - 11;
    const h = fill(big(b, head, { wrap: inner }), size, rest || list.length ? 12 : 17, (y1 - y0) * (rest || list.length ? 0.42 : 0.86));
    const more = list.length
      ? list.map((x) => fill(brandText(b, 'body', x, { wrap: inner - 6, bg: 'pill', bgColor: b.bg2, lh: 1.2, z: 500 }), size, 5.6, 7)).map((l, _, all) => ({ ...l, size: Math.min(...all.map((x) => x.size)) }))
      : rest ? [fill(brandText(b, 'body', rest, { wrap: inner, lh: 1.28, z: 500 }), size, 6.6, (y1 - y0) * 0.46)] : [];
    return base(b, bg, [
      phoneLayer('', { w, y: from(size, w, top), z: 5, borderColor: SHELLS[[2, 3, 0][i % 3]][1] }),
      ...column([h, ...more], size, y0, y1, list.length ? 3.4 : 4),
      ...(num ? [thin(b, num, { y: tall ? 11 : 6.4, size: 6.4 })] : [])
    ], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    const w = tall ? 64 : 52;
    const top = tall ? 17 : 12;
    const texts = column([fill(big(b, cta, { wrap: w - 9 }), size, 15, tall ? 32 : 40), thin(b, 'sígueme para más', { wrap: w - 10, size: tall ? 7.4 : 5.7 }), brandText(b, 'handle', b.handle, { size: tall ? 4.2 : 3.6, z: 500 })], size, tall ? 27 : 26, tall ? 74 : 92, 4);
    return base(b, pBg(b, 0), [phoneLayer('', { w, y: from(size, w, top), z: 5, screen: b.bg2 }), ...texts, shape('heart', b.accent, { w: 11, r: 0.92, x: 50 + w / 2, y: top + 12, rot: 14, z: 520 })], cta);
  },
  post: (b, quote, frame) => pantalla.cover(b, quote, 'guárdalo', frame, '45')
};
/** Cuatro maneras de acomodar el iPhone en la diapositiva abierta. */
export const PHONE_SPOTS: { id: string; label: string; at: (size: SizeKey) => Partial<ImgL>[] }[] = [
  { id: 'entero', label: 'Entero', at: (z) => [{ w: z === '916' ? 48 : z === '45' ? 38 : 31, y: 50 }] },
  { id: 'abajo', label: 'Se asoma', at: (z) => [{ w: z === '916' ? 60 : 50, y: from(z, z === '916' ? 60 : 50, 45) }] },
  { id: 'lado', label: 'Inclinado', at: (z) => [{ w: z === '916' ? 48 : z === '45' ? 38 : 31, x: 58, y: 52, rot: -10 }] },
  { id: 'dos', label: 'Dos', at: (z) => { const w = z === '916' ? 38 : z === '45' ? 32 : 27; return [{ w, x: 29, y: 47, rot: -6 }, { w, x: 71, y: 54, rot: 6, borderColor: SHELLS[2][1] }]; } }
];

// ---------- Tú y la cursiva ----------
const FLAT = /^(de|del|la|el|los|las|un|una|unos|unas|y|o|a|al|en|con|sin|por|para|que|qué|se|me|te|le|lo|mi|mis|tu|tus|su|sus|es|son|soy|no|sí|si|ya|más|mas|muy|como|cómo|cuando|cuándo|esto|esta|este|eso|esa|ese|hay|casi|todo|toda|todos|todas|solo|sola|pero|porque|desde|hasta|mejor|quién|quien|cuál|cual|donde|dónde|the|an|of|to|in|for|with|and|or|is|are|my|your|it|that|this|how|what|when|i|you|vamos|ver|voy|estoy|tengo|tiene|hace|hacer|puede|dije|dijo|nunca|siempre|así|ahora|aunque|aquí|quiere|quieran|quieres|pueden|puedes|sale|salen|haces|hacen|hice|gusta|dicen|decir|tener|estar|esta|igual|otra|otro|\p{L}+(?:ando|iendo))$/iu;
const naked = (w: string) => w.replace(/^[¿¡«"“(]+|[?!.,:;»"”)…]+$/g, '');
/** Parte una frase en tres: cómo empieza, la palabra clave (una o dos, la que va gigante en cursiva) y cómo termina. */
export function trio(text: string): [string, string, string] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  if (words.length < 3) return ['', words.join(' '), ''];
  const good = (w = '') => naked(w).length >= 4 && !FLAT.test(naked(w));
  // La clave no cruza un punto ni una coma: «Mi app edita. Yo apruebo» nunca da «edita. Yo».
  const stops = (w: string) => /[.,:;!?…»”)]$/.test(w);
  let best = -1;
  let top = -1;
  words.forEach((w, i) => {
    if (!good(w)) return;
    const n = naked(w).length;
    const score = 1 + (i / words.length) * 1.4 + (n >= 5 && n <= 10 ? 1 : 0) - (n > 12 ? 1 : 0);
    if (score > top) { top = score; best = i; }
  });
  if (best < 0) best = words.length - 1;
  let [a, z] = [best, best];
  const long = (i: number, j: number) => words.slice(i, j + 1).join(' ').length;
  if (z + 1 < words.length && !stops(words[z]) && good(words[z + 1]) && long(a, z + 1) <= 15) z++;
  else if (a > 0 && !stops(words[a - 1]) && good(words[a - 1]) && long(a - 1, z) <= 15) a--;
  else if (a > 0 && /^(mi|mis|tu|tus|la|el|un|una|no|sin)$/i.test(words[a - 1]) && long(a - 1, z) <= 11) a--;
  return [words.slice(0, a).join(' '), words.slice(a, z + 1).join(' '), words.slice(z + 1).join(' ')];
}
const NIGHT = '#121A3E';
const deep: Partial<Bg> = { kind: 'grad', color: '#2A3474', color2: '#0F1535', calm: true };
const milk: Partial<Bg> = { kind: 'grad', color: '#FFF9F1', color2: '#FFE6EF', calm: true };
const blush: Partial<Bg> = { kind: 'grad', color: '#FFD9E8', color2: '#FFBFD8', calm: true };
const onMe = (fileId: string, n = 0): Partial<Bg> => ({ kind: 'img', fileId, fade: NIGHT, calm: true, zoom: n ? 1.08 : 1 });
type Ink = { sans: string; key: string };
const PALE: Ink = { sans: '#FFFFFF', key: '#FFC2DA' };
/** La palabra clave nunca se parte: baja de tamaño hasta caber en un renglón. */
function oneLine(l: TextL, size: SizeKey, max: number, room: number): TextL {
  let o = fill({ ...l, wrap: 400 }, size, max, room);
  while (o.size > 6 && sizeOf(o, SIZES[size].w, SIZES[size].h).w > (l.wrap ?? 90)) o = { ...o, size: Math.round((o.size - 0.2) * 10) / 10 };
  return { ...o, wrap: 98 };
}
/** Las tres partes, una debajo de otra. La cursiva manda: siempre es la más grande. */
function stackOf(b: Brand, text: string, size: SizeKey, top: number, bottom: number, ink: Ink, o: { on?: boolean; at?: number; max?: number; wrap?: number; low?: boolean } = {}): TextL[] {
  const [pre, key, post] = trio(text);
  const room = bottom - top;
  const wrap = o.wrap ?? 86;
  const max = o.max ?? 25;
  const T = (t: string, share: number) => fill(brandText(b, 'title', t, { color: ink.sans, wrap, z: 500, align: o.at === undefined ? 'center' : 'left' }, o.on), size, Math.min(9.4, max * 0.4), room * share);
  const long = (t: string) => (t.length > 44 ? 0.36 : t.length > 20 ? 0.26 : 0.15);
  const ls = [
    ...(pre ? [T(pre, long(pre))] : []),
    oneLine(brandText(b, 'label', key, { color: ink.key, wrap: wrap + 4, z: 510, align: o.at === undefined ? 'center' : 'left' }, o.on), size, max, room * (pre && post ? 0.5 : 0.66)),
    ...(post ? [T(post, long(post))] : [])
  ];
  // Las dos partes rectas llevan la misma letra: se lee como una sola frase.
  const s = Math.min(...ls.filter((l) => l.role === 'title').map((l) => l.size), 99);
  const same = ls.map((l) => (l.role === 'title' ? { ...l, size: s } : l));
  const { w: W, h: H } = SIZES[size];
  const used = same.reduce((n, l) => n + sizeOf(l, W, H).h, 0) + 0.8 * (same.length - 1);
  const from = o.low ? Math.max(top, bottom - used) : top;
  const set = column(same, size, from, o.low ? bottom : bottom, 0.8);
  return o.at === undefined ? set : set.map((l) => ({ ...left(l, size, o.at!), y: l.y }));
}
/** El gancho de un video: arriba, sobre la sombra, para no tapar su cara ni los subtítulos. */
export const headTrio = (b: Brand, text: string): TextL[] => stackOf(b, text, '916', 11, 34, PALE, { on: true, max: 21, wrap: 74 });
const stroke = (color: string, at: Partial<ShapeL>) => shape('underline', color, { w: 34, r: 0.1, stroke: 0.7, z: 505, ...at });
const under = (ls: TextL[], size: SizeKey) => { const l = ls[ls.length - 1]; const q = sizeOf(l, SIZES[size].w, SIZES[size].h); return { bottom: l.y + q.h / 2, left: l.x - q.w / 2, w: q.w }; };
const me = (b: Brand, light: boolean, at: Partial<TextL> = {}) => foot(b, { color: light ? '#FFFFFF' : b.ink, ...at });
const cursiva: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    if (frame) {
      // Tu cara queda libre: todo el texto va en la mitad de abajo, sobre el color que sube.
      const low = tall ? 77 : 89;
      const t = stackOf(b, title, size, tall ? 52 : 53, low - 4, PALE, { on: true, at: 7, low: true });
      const e = under(t, size);
      return base(b, onMe(frame), [...t, stroke('#FFFFFF', { x: 7 + Math.min(40, e.w) / 2, y: e.bottom + 1.6, w: Math.min(40, e.w) }), me(b, true, { y: tall ? 81 : 95.5, x: 50 })], title);
    }
    const [y0, y1] = tall ? [20, 68] : [14, 78];
    const t = stackOf(b, title, size, y0, y1, PALE, { max: 29 });
    const e = under(t, size);
    return base(b, deep, [...t, stroke('#FFC2DA', { y: e.bottom + 2.6, w: 30 }), brandText(b, 'label', sub, { size: 6.4, color: '#FFFFFF', y: Math.min(tall ? 77 : 89, e.bottom + (tall ? 6 : 8)), z: 500 }), me(b, true, { y: tall ? 81 : 95.5 })], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const { head, rest, list } = ideaOf(text);
    const [y0, y1] = tall ? [18, 77] : [9, 90];
    const alone = !rest && !list.length;
    if (frame && alone && i % 2 === 0) {
      const t = stackOf(b, head, size, tall ? 52 : 54, tall ? 76 : 88, PALE, { on: true, at: 7, low: true });
      return base(b, onMe(frame, i + 1), [...t, me(b, true, { y: tall ? 81 : 95.5 })], text);
    }
    const turnBg = [milk, blush, deep][i % 3];
    const dark = turnBg === deep;
    const ink: Ink = dark ? PALE : { sans: b.ink, key: b.accent };
    const num = n > 1 ? [brandText(b, 'number', String(i + 1), { size: 13, color: ink.key, x: 12, y: y0 + 3, z: 500 })] : [];
    const at = n > 1 ? y0 + 10 : y0;
    if (alone) return base(b, turnBg, [...num, ...stackOf(b, head, size, at, y1 - 4, ink, { max: 27 }), me(b, dark, { y: tall ? 81 : 95.5 })], text);
    const mid = at + (y1 - at) * (head.length > 44 ? 0.5 : 0.42);
    const t = stackOf(b, head, size, at, mid - 2, ink, { max: 20 });
    // La explicación va en una nota de papel un poco girada, como apuntada a mano por ella.
    const rot = i % 2 ? 1.6 : -1.6;
    const note = shape('rect', '#FFFFFF', { panel: 'claro', tint: 100, soft: 0, round: 2, w: 84, r: (((y1 - mid - 2) / 100) * SIZES[size].h) / (SIZES[size].w * 0.84), y: (mid + y1) / 2 + 1, rot, shadow: true, z: 20 });
    const body = (list.length ? list : [rest]).map((x) => fill(brandText(b, 'body', list.length ? `✓  ${x}` : x, { color: b.ink, wrap: 70, z: 500, align: 'left', rot }), size, 6.8, (y1 - mid - 12) / Math.max(1, list.length)));
    const s = Math.min(...body.map((l) => l.size));
    return base(b, turnBg, [...num, ...t, note, ...column(body.map((l) => ({ ...l, size: s })), size, mid + 3, y1 - 1, 2.6).map((l) => ({ ...left(l, size, 15), y: l.y })), me(b, dark, { y: tall ? 81 : 95.5 })], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    const t = stackOf(b, cta, size, tall ? 24 : 16, tall ? 66 : 72, { sans: b.ink, key: b.accent }, { max: 28 });
    const e = under(t, size);
    return base(b, blush, [...t, stroke(b.accent, { y: e.bottom + 2.6, w: 30 }), brandText(b, 'title', 'sígueme para más', { size: 5, y: tall ? 73 : 83, z: 500 }), me(b, false, { y: tall ? 78 : 90, size: 4 })], cta);
  },
  post: (b, quote, frame) => cursiva.cover(b, quote, 'guárdalo', frame, '45')
};

// ---------- Limpio ----------
/**
 * El rebrand de Dailin (28 dic 2026): un papel de color por nicho, un producto y un título con la palabra clave en cursiva.
 * El papel llega en `b.bg` (lo pone `conPapel`). Sin degradados, sin stickers y sin dibujos de fondo: solo su estrella, que la pone la firma.
 */
const flat = (color: string): Partial<Bg> => ({ kind: 'color', color, clean: true });
const EDGE = 7.4;
/** Las tres partes de la frase. Un nombre con «Dr.» y dos opciones con «/» no se parten. */
function keyed(text: string): { t: string; key: boolean }[] {
  let [pre, key, post] = trio(text.replace(/\s+\/\s+/g, '/'));
  const m = /^(.*?)\s*((?:Dra?|Sra?)\.)$/.exec(pre);
  if (m) [pre, key] = [m[1], `${m[2]} ${key}`];
  return [{ t: pre, key: false }, { t: key, key: true }, { t: post, key: false }].filter((x) => x.t);
}
/** Empieza recto, la clave en cursiva y termina recto, todo del mismo tamaño y a la izquierda. */
function serif(b: Brand, text: string, size: SizeKey, top: number, bottom: number, max: number, o: { wrap?: number; low?: boolean } = {}): TextL[] {
  const { w: W, h: H } = SIZES[size];
  const wrap = o.wrap ?? 85;
  const parts = keyed(text);
  let ls: TextL[] = [];
  for (let s = max; s > 4; s = Math.round((s - 0.3) * 10) / 10) {
    ls = parts.map((x) => brandText(b, x.key ? 'label' : 'title', x.t, { size: s, wrap, align: 'left', z: 500 }));
    const q = ls.map((l) => sizeOf(l, W, H));
    if (q.every((x) => x.w <= wrap + 0.1) && q.reduce((n, x) => n + x.h, 0) <= bottom - top) break;
  }
  const used = ls.reduce((n, l) => n + sizeOf(l, W, H).h, 0);
  const y0 = o.low ? bottom - used : top;
  return column(ls, size, y0, y0 + used, 0).map((l) => ({ ...left(l, size, EDGE), y: l.y }));
}
const endOf = (ls: TextL[], size: SizeKey) => { const l = ls[ls.length - 1]; return l.y + sizeOf(l, SIZES[size].w, SIZES[size].h).h / 2; };
const say = (b: Brand, t: string, y: number, size: SizeKey, at: Partial<TextL> = {}) => ({ ...left(brandText(b, 'small', t, { z: 500, wrap: 70, ...at }), size, EDGE), y });
const limpio: Kit = {
  cover(b, title, sub, frame, size) {
    const tall = size === '916';
    // En vertical todo empieza más abajo: así entra en el recorte del perfil y no lo tapan los botones.
    const y0 = tall ? 15 : 6.5;
    const name = PAPEL[nichoOf(title)].bg === b.bg ? PAPEL[nichoOf(title)].label : '';
    const from0 = y0 + (tall ? 3 : 4);
    const phone = isNight(b);
    if (!frame && !phone) {
      const t = serif(b, title, size, from0, tall ? 74 : 82, 19, { wrap: 80 });
      return base(b, flat(b.bg), [...(name ? [say(b, name, y0, size)] : []), ...t, say(b, sub, tall ? 79 : 93, size, { size: 4 })], title);
    }
    const t = serif(b, title, size, from0, tall ? 40 : 37, 14, { wrap: 74 });
    const top = endOf(t, size) + (tall ? 3 : 4);
    const w = tall ? 62 : 52;
    const art: Layer[] = phone
      ? [phoneLayer(frame, { w, y: from(size, w, top), z: 60, borderColor: '#F4F1EC', screen: PAPEL.piel.bg, shadow: false }),
        // Sin foto, la pantalla lleva el texto: nunca queda un teléfono vacío.
        ...(frame ? [] : [{ ...oneLine(brandText({ ...b, bg: '#FFFFFF' }, 'label', sub, { wrap: w - 14, z: 510 }), size, 11, 12), y: top + (tall ? 20 : 24) }])]
      : [pic(frame, { shape: 'tall', w: 100 - EDGE * 2, y: top + ((100 - EDGE * 2) * 1.25 * SIZES[size].w) / SIZES[size].h / 2, z: 60 })];
    return base(b, flat(b.bg), [...(name ? [say(b, name, y0, size)] : []), ...t, ...art], title);
  },
  point(b, i, n, text, frame, size = '45') {
    const tall = size === '916';
    const { head, rest, list } = ideaOf(text);
    const [y0, y1] = tall ? [15, 78] : [7, 93];
    // Adentro descansa en blanco, menos en tech, que sigue de noche.
    const p: Brand = isNight(b) ? b : { ...b, bg: PAPEL.perfume.bg };
    const num = n > 1 ? `${i + 1} de ${n}` : '';
    if (list.length) {
      const t = serif(p, head, size, y0 + 4, y0 + 30, 12);
      const top = endOf(t, size) + 5;
      const each = Math.min(13, (y1 - top) / list.length);
      const rows = list.map((x) => fill(brandText(p, 'title', x, { wrap: 85, align: 'left', z: 500, lh: 1.06 }), size, 7, each - 3));
      const s = Math.min(...rows.map((l) => l.size));
      return base(p, flat(p.bg), [
        ...(num ? [say(p, num, y0, size)] : []), ...t,
        ...rows.flatMap((l, k): Layer[] => [shape('line', isNight(p) ? '#FFFFFF' : p.ink, { w: 100 - EDGE * 2, r: 0.01, y: top + each * k, stroke: 0.3, z: 400 }), { ...left({ ...l, size: s }, size, EDGE), y: top + each * (k + 0.5) }])
      ], text);
    }
    const body = rest ? fill(brandText(p, 'body', rest, { wrap: 84, align: 'left', z: 500 }), size, 5.8, 22) : null;
    const bh = body ? sizeOf(body, SIZES[size].w, SIZES[size].h).h : 0;
    const low = body ? y1 - bh - 3 : y1;
    const pic0 = frame ? photoIn(frame, size, y0 - (tall ? 0 : 1), tall ? 44 : 50, 100 - EDGE * 2, { shadow: false, border: 0 }, 'wide') : null;
    const photo = pic0 && { ...pic0, x: EDGE + pic0.w / 2 };
    const roof = photo ? photo.y + (photo.w * RATIO.wide * SIZES[size].w) / SIZES[size].h / 2 + 7 : y0 + 5;
    const t = serif(p, head, size, roof, low, photo ? 12 : 17, { low: true });
    return base(p, flat(p.bg), [
      ...(photo ? [photo] : []),
      ...(num ? [say(p, num, photo ? roof - 3 : y0, size)] : []),
      ...t, ...(body ? [{ ...left(body, size, EDGE), y: y1 - bh / 2 }] : [])
    ], text);
  },
  end(b, cta, size = '45') {
    const tall = size === '916';
    const y1 = tall ? 74 : 87;
    return base(b, flat(b.bg), [...serif(b, cta, size, tall ? 28 : 24, y1, 17, { low: true }), say(b, b.handle, y1 + 5, size, { size: 4 })], cta);
  },
  post: (b, quote, frame) => limpio.cover(b, quote, frame ? 'guárdalo' : b.handle, frame, '45')
};
// ---------- Feed concept ----------
/**
 * La marca de Dailin, limpia (2 ene 2027: «Todo debe ser limpio. La que habla en la foto es el producto»).
 * La foto va de borde a borde y derecha; el título es pequeño, en cursiva azul marino, en una franja lisa debajo. Nunca encima del producto.
 * Sin cinta, papel roto, marcos, sombras ni stickers. Un post de una imagen es solo su foto.
 */
const plainBg = (b: Brand): Partial<Bg> => ({ kind: 'color', color: b.bg, clean: true, calm: true });
function cursive(b: Brand, text: string, size: SizeKey, max: number, room: number, upper: boolean, wrap = 85): TextL {
  return left(fill(brandText(b, 'title', text, { align: 'left', wrap, z: 500, upper }), size, max, room), size, EDGE);
}
/** La foto a todo lo ancho. En post y carrusel va arriba y la franja del título abajo; en vertical al revés, lejos de los botones de Instagram. */
const wide100 = (fileId: string, size: SizeKey) => {
  const tall = size === '916';
  const h = ((tall ? 1.25 : 1) * SIZES[size].w * 100) / SIZES[size].h;
  return { photo: pic(fileId, { shape: tall ? 'tall' : 'square', flat: true, w: 100, y: tall ? 100 - h / 2 : h / 2, z: 10 }), from: tall ? 13 : h };
};
/** El texto de la franja, centrado a lo alto. */
function band(b: Brand, head: string, rest: string, size: SizeKey, from0: number): TextL[] {
  const to = size === '916' ? 29 : 100;
  const room = to - from0 - (size === '916' ? 3 : 4.5);
  const t = cursive(b, head, size, rest ? 5.4 : 6.4, rest ? room * 0.42 : room, head.length <= 44, 78);
  const ls = rest ? [t, left(fill(brandText(b, 'body', rest, { align: 'left', wrap: 85, z: 500, lh: 1.26 }), size, 3.9, room * 0.55), size, EDGE)] : [t];
  return column(ls, size, from0, to, 0.9);
}
const feed: Kit = {
  cover(b, title, _sub, frame, size) {
    if (!frame) {
      const t = cursive(b, title, size, 10.5, 46, title.length <= 60, 78);
      return base(b, plainBg(b), column([t], size, 0, size === '916' ? 92 : 100, 0), title);
    }
    const { photo, from: y } = wide100(frame, size);
    return base(b, plainBg(b), [photo, ...band(b, title, '', size, y)], title);
  },
  point(b, _i, _n, text, frame, size = '45') {
    const { head, rest, list } = ideaOf(text);
    const more = list.length ? list.join('\n') : rest;
    if (frame) {
      const { photo, from: y } = wide100(frame, size);
      return base(b, plainBg(b), [photo, ...band(b, head, list.length ? list.join(' · ') : rest, size, y)], text);
    }
    const t = cursive(b, head, size, more ? 8 : 9.5, 40, head.length <= 44, 80);
    const body = more ? [left(fill(brandText(b, 'body', more, { align: 'left', wrap: 78, z: 500, lh: list.length ? 1.6 : 1.32 }), size, 4.8, 34), size, EDGE)] : [];
    return base(b, plainBg(b), column([t, ...body], size, 0, size === '916' ? 92 : 100, 3), text);
  },
  end(b, cta, size = '45') {
    const t = cursive(b, cta, size, 9, 40, cta.length <= 44, 78);
    return base(b, plainBg(b), column([t, left(brandText(b, 'small', b.handle, { z: 500 }), size, EDGE)], size, 0, size === '916' ? 92 : 100, 3), cta);
  },
  // La foto sola: lo que dice el post va en el caption.
  post: (b, quote, frame) => (frame ? base(b, plainBg(b), [pic(frame, { shape: 'tall', flat: true, w: 100, z: 10 })], quote) : feed.cover(b, quote, '', '', '45'))
};
/** El gancho de un video: pequeño, blanco y sin cajas. Arriba, para no tapar el producto ni su cara. */
export function headClean(b: Brand, text: string): TextL[] {
  const l = cursive(b, text, '916', 6.6, 12, true, 74);
  return [{ ...l, color: WHITE, shadow: true, y: 11 + sizeOf(l, SIZES['916'].w, SIZES['916'].h).h / 2 }];
}
/** El gancho de un video en etiquetas: blancas, y la clave en rosa. Arriba, para no tapar su cara. */
export function headTags(b: Brand, text: string): TextL[] {
  const parts = keyed(text);
  const one = (x: { t: string; key: boolean }, s: number) => brandText(b, 'title', x.t, { font: 'intertight', color: b.ink, size: s, wrap: 72, lh: 1.12, bg: 'pill', bgColor: x.key ? b.accent : WHITE, shadow: false, align: 'left', z: 500 });
  const { w: W, h: H } = SIZES['916'];
  let s = 8.4;
  while (s > 4.4 && parts.some((x) => sizeOf(one(x, s), W, H).w > 72.1)) s = Math.round((s - 0.2) * 10) / 10;
  // Si con un poco menos cada parte cabe en su renglón, mejor: nada de palabras sueltas.
  const oneRow = (q: number) => parts.every((x) => layoutText(measureCtx(), one(x, q), W).lines.length === 1);
  for (let q = s; q >= 6.2; q = Math.round((q - 0.2) * 10) / 10) if (oneRow(q)) { s = q; break; }
  while (s > 4.4 && parts.reduce((n, x) => n + sizeOf(one(x, s), W, H).h + 1.6, 0) > 23) s = Math.round((s - 0.2) * 10) / 10;
  const ls = parts.map((x) => one(x, s));
  const used = ls.reduce((n, l) => n + sizeOf(l, W, H).h, 0) + 1.6 * (ls.length - 1);
  return column(ls, '916', 11, 11 + used, 1.6).map((l) => ({ ...left(l, '916', 9), y: l.y }));
}

/** Una lámina de producto, igual en todos los estilos: su foto grande arriba, limpia, y debajo qué es y en qué ayuda. */
export function productPoint(b: Brand, i: number, text: string, fileId: string): Slide {
  const { head, rest, list } = ideaOf(text);
  const more = list.length ? list.join('\n') : rest;
  if (b.look === 'feed') return feed.point(b, i, 1, text, fileId);
  if (b.look === 'limpio') {
    const p: Brand = isNight(b) ? b : { ...b, bg: PAPEL.perfume.bg };
    const t = serif(p, head, '45', 63, more ? 78 : 92, 11);
    return base(p, flat(p.bg), [photoIn(fileId, '45', 5, 59, 85.2, { shadow: false, border: 0 }), ...t, ...(more ? [{ ...left(fill(brandText(p, 'body', more, { wrap: 85, align: 'left', z: 500 }), '45', 4.8, 13), '45', EDGE), y: endOf(t, '45') + 8 }] : [])], text);
  }
  const cur = b.look === 'cursiva';
  const room = more ? 14 : 24;
  const title = cur ? stackOf(b, head, '45', 63, 63 + room, { sans: b.ink, key: b.accent }, { max: 13 }) : column([fill(brandText(b, 'title', head, { wrap: 86, lh: 1.04, z: 500, align: 'center' }), '45', 9, room)], '45', 63, 63 + room, 0);
  const body = more ? column([fill(brandText(b, 'body', more, { wrap: 86, lh: 1.22, z: 500, align: 'center' }), '45', 5.2, 13)], '45', 79, 92, 0) : [];
  return base(b, cur ? (i % 2 ? blush : milk) : {}, [photoIn(fileId, '45', 4, 61, 90), ...title, ...body, me(b, false)], text);
}

/** El estilo de un carrusel si no eligió uno: el de su marca. El color sale del nicho (`conPapel`), y en tech lleva su iPhone. */
export const bestLook = (_head: string, _body = ''): Look => HOUSE;
/** El que salía solo antes del 25 de diciembre de 2026: sirve para saber si un carrusel guardado lo eligió ella. */
export function oldLook(head: string, body = ''): Look {
  const top = topicsOf(head, body)[0];
  if (top && 'bfcm'.includes(top)) return 'guia';
  return top === 't' ? 'pantalla' : (['marcador', 'degradado', 'guia'] as const)[seedOf(head) % 3];
}
const KITS: Partial<Record<Look, Kit>> = { marcador, degradado, guia, pantalla, cursiva, limpio, feed };
export const kitOf = (look: Look): Kit | undefined => KITS[look];

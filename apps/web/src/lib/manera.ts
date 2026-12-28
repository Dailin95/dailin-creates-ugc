// «Mi manera»: el último diseño que Dailin guardó sirve de molde para los próximos posts.
// Copia lugares, letras, colores, formas y stickers; solo cambia el texto (que sale de su guion) y las fotos.
import { DEFAULT_BRAND, SIZES, STYLE_AT, boundsOf, brandText, isPaper, isSticker, layoutText, measureCtx, roleOf, stack, fixOrder, type Brand, type DesignMode, type Doc, type ImgL, type Layer, type Slide, type TextL } from './design';
import { downCloud, fetchFile, fitImage, isFondo, upCloud, knownStickers, type Sticker } from './cloudfiles';
import { artTopics, seedOf, shuffled, topicList, topicsOf, withTexture, type Topic } from './topics';
import { uid } from './mediastore';
import { isPub } from './brandphotos';
import { buildCarousel } from './repurpose';

export type Manera = { doc: Doc; at: number };
const KEY = (m: DesignMode, prev = false) => `dc_manera_v1_${m}${prev ? '_antes' : ''}`;
const read = (k: string): Manera | null => {
  try {
    const m = JSON.parse(localStorage.getItem(k) ?? 'null') as Manera | null;
    return m?.doc?.slides?.length ? m : null;
  } catch {
    return null;
  }
};
const write = (k: string, m: Manera) => {
  try {
    localStorage.setItem(k, JSON.stringify(m));
  } catch { /* sin almacenamiento */ }
};
export const maneraOf = (mode: DesignMode) => read(KEY(mode));
/** El molde que se usa solo. Uno guardado antes de «Tú y la cursiva» ya no manda; sigue disponible en el editor. */
export const maneraAuto = (mode: DesignMode) => { const m = maneraOf(mode); return m && m.at > STYLE_AT ? m : null; };
export const maneraBefore = (mode: DesignMode) => read(KEY(mode, true));

const LEARN = 'dc_manera_aprende';
export const learns = () => {
  try {
    return localStorage.getItem(LEARN) !== 'no';
  } catch {
    return true;
  }
};
export const setLearns = (on: boolean) => {
  try {
    localStorage.setItem(LEARN, on ? 'si' : 'no');
  } catch { /* sin almacenamiento */ }
};

/** ¿Tiene algo que enseñar? Un diseño casi vacío no reemplaza tu manera. */
export const worthLearning = (d: Doc) => d.slides.some((s) => s.layers.some((l) => l.type === 'text' && l.text.trim())) && d.slides.reduce((n, s) => n + s.layers.length, 0) >= 2;

/** Guarda el diseño como tu manera, en este dispositivo y en tu espacio privado (las fotos van achicadas). */
export async function saveManera(mode: DesignMode, d: Doc): Promise<void> {
  const old = maneraOf(mode);
  const m: Manera = { doc: { ...d, cur: 0, script: undefined, from: undefined, slides: d.slides.map((s) => ({ ...s, script: undefined })) }, at: Date.now() };
  if (old) write(KEY(mode, true), old);
  write(KEY(mode), m);
  const ids = new Set<string>();
  for (const s of d.slides) {
    if (s.bg.kind === 'img' && s.bg.fileId && !isPaper(s.bg)) ids.add(s.bg.fileId);
    for (const l of s.layers) {
      if (l.type === 'img' && l.fileId && !isSticker(l.fileId)) ids.add(l.fileId);
      if (l.type === 'text' && l.font.startsWith('custom:')) ids.add(l.font.slice(7));
    }
  }
  for (const id of ids) {
    if (isPub(id) || isFondo(id)) continue; // ya está en el sitio o en tu colección
    const f = await fetchFile(id);
    if (f) await upCloud(`diseno/${id}`, f.kind === 'font' ? f.blob : await fitImage(f.blob, 1400, true));
  }
  await upCloud(`estilo/${mode}.json`, new Blob([JSON.stringify(m)], { type: 'application/json' }));
}
export async function undoManera(mode: DesignMode): Promise<boolean> {
  const p = maneraBefore(mode);
  if (!p) return false;
  const m = { ...p, at: Date.now() };
  write(KEY(mode), m);
  await upCloud(`estilo/${mode}.json`, new Blob([JSON.stringify(m)], { type: 'application/json' }));
  return true;
}
/** Trae la manera guardada desde otro dispositivo si es más nueva. */
export async function syncManera(mode: DesignMode): Promise<Manera | null> {
  const here = maneraOf(mode);
  try {
    const b = await downCloud(`estilo/${mode}.json`);
    const there = b ? (JSON.parse(await b.text()) as Manera) : null;
    if (there?.doc?.slides?.length && there.at > (here?.at ?? 0)) {
      write(KEY(mode), there);
      return there;
    }
  } catch { /* sin conexión: se usa la de aquí */ }
  return here;
}

// ---------- Stickers según el tema ----------
const SHINY = ['brillo__corazon-rosa', 'brillo__mariposa', 'brillo__flor-durazno', 'rosa__lazo', 'brillo__corazon-con-lazo'];
/** Estos van con cualquier tema cuando nada más le va. */
const CALM: Topic[] = ['a', 'h', 'c'];
/** De una estación o una fiesta: solo salen si el post habla de eso. */
const SEASONAL: Topic[] = ['n', 'o', 'r'];
/** Cuando se acaban los de un tema, estos son los más parecidos. */
const KIN: Partial<Record<Topic, Topic[]>> = { f: ['b', 'a'], b: ['h'], d: ['p', 't'], p: ['t'], t: ['p'], g: ['t'], m: ['b'], e: ['h'], v: ['g'], h: ['c'], c: ['h'], a: ['h'] };
/** Cuántas veces es más alto que ancho; las hojas lo dejan escrito en el nombre. */
const tall = (id: string) => Number(/-r(\d+)/.exec(id)?.[1] ?? 100) / 100;
const HALF = /-(corte|bajo)\./;
/** Stickers que van con esos temas, en orden. Sin personas (no puede parecer que es ella) ni los cortados por un lado. */
export function poolFor(topics: Topic[], list: Sticker[], used: Set<string>, seed: number, ok: (s: Sticker, tags: string) => boolean = (s, t) => !HALF.test(s.id) && !t.includes('y')): string[] {
  const tags = artTopics(list);
  const out: string[] = [];
  const off = SEASONAL.filter((k) => !topics.includes(k));
  for (const k of [...new Set([...topics.slice(0, 1), ...(KIN[topics[0]] ?? []), ...topics.slice(1)])].slice(0, 5)) {
    const fit = list.filter((s) => {
      const t = tags.get(s.id) ?? '';
      return t.includes(k) && !t.includes('x') && !used.has(s.id) && !out.includes(s.id) && !off.some((x) => t.includes(x)) && ok(s, t);
    });
    // Los que solo son de ese tema van primero.
    out.push(...shuffled(fit, (s) => s.id, seed).sort((a, b) => topicList(tags.get(a.id)).length - topicList(tags.get(b.id)).length).map((s) => s.id));
  }
  return out;
}
/** Lo que dice una lámina solo cuenta si va con el tema del post: una palabra suelta («descansa») no trae una vela a un post de tu app. */
const within = (text: string, mood: Topic[]): Topic[] => {
  const ok = [...mood, ...(KIN[mood[0]] ?? [])];
  return topicsOf(text).filter((k) => !ok.length || ok.includes(k));
};
/** Elige un sticker de la colección que vaya con el texto (o con el tema del post). Vacío si nada le va. */
export function stickerFor(text: string, list: Sticker[], used: Set<string>, shiny = false, mood: Topic[] = []): string {
  if (shiny) return SHINY.map((n) => list.find((s) => s.id.startsWith(`stk:${n}.`) && !used.has(s.id))?.id).find(Boolean) ?? '';
  const seed = seedOf(text);
  return poolFor(within(text, mood), list, used, seed)[0] ?? poolFor(mood, list, used, seed)[0] ?? '';
}
export const stickerLayer = (fileId: string, at: Partial<ImgL> = {}): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 26, rot: 0, opacity: 1, flip: false, cut: false, z: 900, ...at });

/** Pone un sticker solo donde no tape texto ni fotos con marco. */
export function oneSticker(s: Slide, size: Doc['size'], list: Sticker[], used: Set<string>, text: string, mood: Topic[] = []): Slide {
  if (s.bg.clean || s.layers.some((l) => l.type === 'img' && isSticker(l.fileId))) return s;
  // Encima de ella no va ningún sticker.
  if (s.bg.calm && s.bg.kind === 'img') return s;
  const id = stickerFor(text, list, used, false, mood) || stickerFor('', list, used, true);
  if (!id) return s;
  const { w: W, h: H } = SIZES[size];
  const g = measureCtx();
  // La hoja de Marcador (z 5) es fondo: encima sí puede ir un sticker.
  const boxes = s.layers.filter((l) => !(l.type === 'text' && l.role === 'deco' && !/\p{L}/u.test(l.text)) && !(l.type === 'shape' && l.panel && l.z === 5)).map((l) => {
    const b = boundsOf(g, l, W, () => undefined);
    return { x: (l.x / 100) * W, y: (l.y / 100) * H, w: b.w, h: b.h };
  });
  const q = tall(id);
  for (const [x, y] of [[80, 80], [20, 80], [80, 14], [20, 14], [50, 80], [50, 16], [80, 30], [20, 30]] as const) {
    for (const w of [30, 24, 18]) {
      const px = (w / 100) * W * Math.min(1.1, Math.sqrt(1 / q));
      const cx = (x / 100) * W;
      const cy = (y / 100) * H;
      if (boxes.every((b) => Math.abs(b.x - cx) > (b.w + px) / 2 + 12 || Math.abs(b.y - cy) > (b.h + px * q) / 2 + 12) && cy - (px * q) / 2 > -H * 0.02 && cy + (px * q) / 2 < H * 1.02) {
        used.add(id);
        return { ...s, layers: [...s.layers.filter((l) => !(l.type === 'text' && l.role === 'deco' && !/\p{L}/u.test(l.text))), stickerLayer(id, { x, y, w: (px / W) * 100, rot: x > 50 ? 6 : -6 })] };
      }
    }
  }
  return s;
}
/** Stickers cortados de una hoja: `recortes__hoja-ab12-7-r180-bajo.webp` (r180: es 1,8 veces más alto que ancho). */
const RECORTE = /^stk:recortes__/;
export const isCollage = (d: Doc) => d.slides.some((s) => s.bg.pattern === 'paper');
/** Collage: un sticker grande cruza cada corte y otro más pequeño vive en una esquina. Nunca tapan texto ni fotos. */
export function dressCollage(d: Doc, list: Sticker[] = knownStickers(), mood?: Topic[]): Doc {
  if (!list.length || d.slides.some((s) => s.layers.some((l) => l.type === 'img' && isSticker(l.fileId)))) return d;
  const { w: W, h: H } = SIZES[d.size];
  const g = measureCtx();
  const say = (s: Slide) => s.script ?? s.layers.map((l) => (l.type === 'text' ? l.text : '')).join(' ');
  // Cada post empieza en otro sticker, pero el mismo post siempre sale igual.
  const words = d.slides.map(say).join('\n');
  const seed = seedOf(words);
  const topics = mood?.length ? mood : topicsOf(say(d.slides[0]), words);
  const cut = (s: Sticker) => RECORTE.test(s.id);
  const used = new Set<string>();
  const extra: Layer[][] = d.slides.map(() => []);
  type Box = { x: number; y: number; w: number; h: number };
  const taken: Box[] = d.slides.flatMap((s, j) => s.layers.filter((l) => l.type === 'text' || l.type === 'img' || (l.type === 'shape' && (l.kind === 'curl' || l.panel || (l.kind === 'roto' && l.w < 95)))).map((l) => {
    const b = boundsOf(g, l, W, () => undefined);
    return { x: j * W + (l.x / 100) * W, y: (l.y / 100) * H, w: b.w, h: b.h };
  }));
  const free = (b: Box) => taken.every((t) => Math.abs(t.x - b.x) > (t.w + b.w) / 2 + 8 || Math.abs(t.y - b.y) > (t.h + b.h) / 2 + 8);
  const put = (j: number, spots: [number, number][], sizes: number[], text: string, floor = false) => {
    const here = [...new Set([...within(text, topics), ...topics])];
    // Primero los recortados de tus hojas que van con lo que dice la diapositiva; luego cualquier otro del tema.
    // Abajo sí puede salir una persona: es parte del collage. Los cortados por un lado se ponen a mano.
    const id = floor ? poolFor(here, list, used, seed, (s) => cut(s) && /-bajo\./.test(s.id))[0]
      : poolFor(here, list, used, seed, (s, t) => cut(s) && !HALF.test(s.id) && !t.includes('y'))[0] ?? (stickerFor(text, list, used, false, topics) || poolFor(CALM, list, used, seed)[0] || stickerFor('', list, used, true));
    if (!id) return false;
    const q = tall(id);
    for (const w of sizes) for (const [x, y] of spots) {
      const pw = (w / 100) * W * Math.min(1.1, Math.sqrt(1 / q));
      const ph = pw * q;
      const cy = floor ? H - ph / 2 : (y / 100) * H;
      const box = { x: j * W + (x / 100) * W, y: cy, w: pw * 0.92, h: ph * 0.92 };
      if (!free(box)) continue;
      used.add(id);
      taken.push(box);
      extra[j].push(stickerLayer(id, { x, y: (cy / H) * 100, w: (pw / W) * 100, rot: floor ? 0 : x > 50 ? 7 : -7, shadow: true }));
      return true;
    }
    return false;
  };
  const n = d.slides.length;
  d.slides.forEach((s, j) => {
    const t = say(s);
    // En el corte: arriba y abajo se turnan para que el ojo siga hacia la próxima.
    if (j < n - 1) {
      const at: [number, number][] = j % 2 ? [[100, 14], [100, 32], [100, 86]] : [[100, 88], [100, 84], [100, 55], [100, 14]];
      put(j, at, [38, 32, 27, 22], t);
    }
    put(j, j % 2 ? [[8, 88], [92, 88], [10, 12], [90, 12]] : [[8, 14], [90, 12], [9, 88], [91, 88]], [30, 25, 20], t);
    if (j === 0 || j === n - 1) put(j, [[20, 90], [80, 90]], [34, 28, 22], t, true);
  });
  return { ...d, slides: d.slides.map((s, j) => ({ ...s, layers: [...s.layers, ...extra[j]] })) };
}
/** Suma pocos stickers y con motivo: portada, uno que cruza a la segunda, y donde el tema lo pide. */
export function dressUp(d: Doc, list: Sticker[] = knownStickers(), about?: Topic[]): Doc {
  if (!list.length || d.slides.some((s) => s.bg.clean)) return d;
  if (isCollage(d)) return dressCollage(d, list, about);
  const used = new Set<string>();
  const say = (s: Slide) => s.script ?? s.layers.map((l) => (l.type === 'text' ? l.text : '')).join(' ');
  // Marcador, Degradado y Guía ya vienen compuestos: un sticker por lámina y solo donde queda libre.
  if (d.slides.some((s) => s.bg.calm || ['tapete', 'aurora', 'burbujas'].includes(s.bg.pattern ?? ''))) {
    const about2 = about?.length ? about : topicsOf(say(d.slides[0]), d.slides.map(say).join('\n'));
    return { ...d, slides: d.slides.map((s) => oneSticker(s, d.size, list, used, say(s), about2)) };
  }
  const n = d.slides.length;
  const mood = about?.length ? about : topicsOf(say(d.slides[0]), d.slides.map(say).join('\n'));
  return {
    ...d,
    slides: d.slides.map((s0, i) => {
      let s = s0;
      const put = (id: string, at: Partial<ImgL>) => {
        used.add(id);
        add.push(stickerLayer(id, at));
      };
      const add: Layer[] = [];
      if (i === 0) {
        s = oneSticker(s, d.size, list, used, say(s), mood);
        const sh = n > 1 ? stickerFor('', list, used, true) : '';
        if (sh) put(sh, { x: 100, y: 22, w: 20, rot: -10 });
      } else if (i === n - 1) {
        const id = stickerFor('', list, used, true);
        if (id) put(id, { x: 50, y: 20, w: 26, rot: -6 });
      } else {
        const id = stickerFor(say(s), list, used, false, mood);
        if (id) put(id, { x: 81, y: 18, w: 22 * Math.min(1.1, Math.sqrt(1 / tall(id))), rot: i % 2 ? 6 : -6 });
      }
      const keep = add.length ? s.layers.filter((l) => !(l.type === 'text' && l.role === 'deco' && !/\p{L}/u.test(l.text))) : s.layers;
      return { ...s, layers: [...keep, ...add] };
    })
  };
}

/** Los fondos lisos llevan el dibujo de su tema. Un diseño que ya trae su papel se queda como está. */
export function textured(d: Doc, topics: Topic[]): Doc {
  if (!topics.length || d.slides.some((s) => s.bg.pattern || s.bg.clean)) return d;
  return { ...d, slides: d.slides.map((s) => ({ ...s, bg: withTexture(s.bg, topics[0]) })) };
}

// ---------- Poner texto nuevo en tu molde ----------
/** Baja el tamaño hasta que el texto ocupe más o menos lo mismo que ocupaba el tuyo. Nunca lo agranda. */
export function fitText(l: TextL, text: string, W: number, H: number, room: number): TextL {
  const g = measureCtx();
  const was = layoutText(g, l, W).h;
  const max = l.text ? Math.max(was * 1.12, H * room) : H * room;
  let next: TextL = { ...l, text };
  while (next.size > 3.2) {
    const t = layoutText(g, next, W);
    if (t.h <= max && t.w <= (W * Math.max(90, l.wrap ?? 0)) / 100) break;
    next = { ...next, size: Math.round((next.size - 0.2) * 100) / 100 };
  }
  // Que no se salga por arriba ni por abajo.
  const half = (layoutText(g, next, W).h / 2 / H) * 100;
  return { ...next, y: Math.min(96 - half, Math.max(4 + half, next.y)) };
}
/** Reparte una frase entre varios títulos, según cuánto texto tenía cada uno. */
function share(text: string, parts: number[]): string[] {
  const words = text.split(/\s+/);
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  const out: string[] = [];
  let from = 0;
  let acc = 0;
  parts.forEach((p, i) => {
    acc += p;
    const to = i === parts.length - 1 ? words.length : Math.max(from + 1, Math.min(words.length - (parts.length - 1 - i), Math.round((acc / total) * words.length)));
    out.push(words.slice(from, to).join(' '));
    from = to;
  });
  return out;
}
function split(block: string): [string, string] {
  const nl = block.indexOf('\n');
  if (nl > 0) return [block.slice(0, nl).trim(), block.slice(nl + 1).trim()];
  const m = /^(.{3,60}?[:.?!…=])\s+(.{12,})$/s.exec(block);
  return m ? [m[1].replace(/[:=]$/, '').trim(), m[2].trim()] : ['', block];
}

function fillSlide(tpl: Slide, block: string, i: number, n: number, from: number, W: number, H: number, frame: string, list: Sticker[], used: Set<string>, mood: Topic[]): Slide {
  const isTxt = (l: Layer): l is TextL => l.type === 'text';
  const texts = tpl.layers.filter(isTxt).filter((l) => l.text.trim());
  const flat = (l: TextL) => l.text.trim();
  const isNum = (l: TextL) => /^\d{1,2}[.)]?$/.test(flat(l));
  const isCount = (l: TextL) => /^\d+\s*\/\s*\d+$/.test(flat(l));
  const main = texts.filter((l) => !isNum(l) && !isCount(l) && ['title', 'body'].includes(roleOf(l))).sort((a, b) => a.y - b.y);
  const titles = main.filter((l) => roleOf(l) === 'title');
  const bodies = main.filter((l) => roleOf(l) === 'body');
  const put = new Map<string, TextL | null>(main.map((l) => [l.id, null]));
  const [head, rest] = split(block);
  const big = (ls: TextL[]) => [...ls].sort((a, b) => layoutText(measureCtx(), b, W).h - layoutText(measureCtx(), a, W).h)[0];
  const cover = i === 0 || i === n - 1;
  if (cover && titles.length && block.split(/\s+/).length >= titles.length) {
    const bits = share(block, titles.map((l) => l.text.length));
    titles.forEach((l, k) => put.set(l.id, fitText(l, bits[k], W, H, titles.length > 1 ? 0.12 : 0.24)));
  } else if (titles.length && bodies.length && head) {
    const t = big(titles);
    const b = big(bodies);
    put.set(t.id, fitText(t, head, W, H, 0.12));
    put.set(b.id, fitText(b, rest, W, H, 0.28));
  } else if (main.length) {
    const l = bodies.length ? big(bodies) : big(titles);
    put.set(l.id, fitText(l, block, W, H, 0.34));
  }
  const swap = Boolean(frame);
  const layers = tpl.layers.flatMap((l): Layer[] => {
    const id = uid();
    if (l.type === 'text') {
      if (put.has(l.id)) {
        const p = put.get(l.id);
        return p ? [{ ...p, id, behind: swap ? false : p.behind }] : [];
      }
      if (isNum(l)) return [{ ...l, id, text: String(i).padStart(flat(l).replace(/\D/g, '').length, '0') + flat(l).replace(/\d/g, '') }];
      if (isCount(l)) return [{ ...l, id, text: `${i + 1}/${n}` }];
      if (/\d/.test(l.text) && roleOf(l) === 'label' && from > 0) return [{ ...l, id, text: l.text.replace(String(from), String(i)) }];
      return [{ ...l, id }];
    }
    if (l.type === 'shape') return [{ ...l, id }];
    if (isSticker(l.fileId)) {
      const s = stickerFor(block, list, used, false, mood);
      if (s) used.add(s);
      return [{ ...l, id, ...(s ? { fileId: s, origId: s } : {}) }];
    }
    if (l.cut && swap) return [];
    return [swap ? { ...l, id, fileId: frame, origId: frame, cx: 0, cy: 0, cz: 1 } : { ...l, id }];
  });
  if (main.length === 0) layers.push({ ...brandText(DEFAULT_BRAND, 'title', block, { y: 50, size: 7 }), z: 999 });
  const bg = swap && tpl.bg.kind === 'img' && !isPaper(tpl.bg) ? { ...tpl.bg, fileId: frame } : tpl.bg;
  return { ...tpl, id: uid(), bg, layers, script: block };
}

/** Un carrusel nuevo con tu molde: portada, puntos y cierre salen de tus diapositivas. */
export function fromManera(m: Doc, blocks: string[], frames: string[] = [], list: Sticker[] = knownStickers()): Doc {
  const { w: W, h: H } = SIZES[m.size];
  const src = fixOrder(m, stack(m)).slides;
  const n = blocks.length;
  const mids = src.length > 2 ? src.slice(1, -1) : [src[Math.min(1, src.length - 1)]];
  const used = new Set<string>();
  const mood = topicsOf(blocks[0], blocks.join('\n'));
  const slides = blocks.map((b, i) => {
    const k = i === 0 ? 0 : i === n - 1 && src.length > 1 ? src.length - 1 : src.indexOf(mids[(i - 1) % mids.length]);
    return fillSlide(src[k], b, i, n, k, W, H, frames.length ? frames[i % frames.length] : '', list, used, mood);
  });
  // Una foto o banda que cruzaba todo el carrusel se estira al largo nuevo.
  const N = src.length;
  if (slides[0] && N > 1)
    slides[0] = { ...slides[0], layers: slides[0].layers.map((l) => (l.type !== 'text' && l.w > 110 ? ({ ...l, w: l.w * Math.max(1, n / N), x: n > N ? l.x * (n / N) : l.x } as Layer) : l)) };
  return { size: m.size, slides, cur: 0, script: blocks.join('\n\n') };
}

/** Carrusel desde un guion: con tu manera si ya la tienes; si no, con tu estilo y tus stickers. */
export function autoCarousel(script: string, b: Brand, frames: string[] = [], list: Sticker[] = knownStickers(), m = maneraAuto('carousel')): Doc | null {
  const blocks = script.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).slice(0, 20);
  if (!blocks.length) return null;
  if (blocks.length === 1) blocks.push('Guárdalo para después.');
  if (m) return fromManera(m.doc, blocks, frames, list);
  const d = buildCarousel(blocks[0], blocks.slice(1, -1), blocks[blocks.length - 1], b, '45', frames[0] ?? '', frames);
  return { ...dressUp(d, list), script };
}

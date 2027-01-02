// «1 video → 6 piezas»: del guion de un video salen reel, post, carrusel y 3 historias con tu estilo.
// Todo el texto sale de tu guion; no se inventan cifras ni experiencias.
import { brandText, newSlide, photoBg, type Brand, type Doc, type ImgL, type SizeKey, type Slide, type TextL } from './design';
import { conPapel } from './nicho';
import { column, fill, ideaOf, kitOf, productPoint } from './estudio';
import { recCover, recEnd, recPoint, recPost } from './recortes';
import { truckCover, truckEnd, truckPoint, truckPost } from './truck';
import { MAX_SLIDES, spokenText, type Side } from './scriptSections';
import { putFile, uid } from './mediastore';
import { turn } from './brandphotos';

export type Source = { title: string; hook: string; body: string; cta: string; caption?: string; /** Post y carrusel propios, si el guion los trae. */ side?: Side; /** La foto que puso ella para cada «Foto: …» del guion. */ pics?: Record<string, string> };
/** La foto que va en esa lámina (-1: el post), si ya la puso. */
export const picAt = (s: Source, at: number): string => s.pics?.[s.side?.shots?.find((x) => x.at === at)?.what ?? ''] ?? '';
export type Parts = { hook: string; points: string[]; quote: string; cta: string };

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const short = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);

function sentences(t: string): string[] {
  return (t.match(/[^.!?…]+[.!?…]*/g) ?? []).map(clean).filter((x) => x.length > 2);
}

/** Separa el guion en gancho, puntos, frase destacada y cierre. */
export function extractParts(src: Source): Parts {
  const spoken = spokenText(src.body || '').trim();
  const paras = spoken.split(/\n\s*\n/).map(clean).filter(Boolean);
  const sents = sentences(spoken);
  const hook = clean(src.hook) || sents[0] || clean(src.title);
  let points: string[];
  if (paras.length >= 3) points = paras;
  else {
    points = [];
    for (let i = 0; i < sents.length; i += 2) points.push([sents[i], sents[i + 1]].filter(Boolean).join(' '));
  }
  const hk = hook.toLowerCase().slice(0, 30);
  points = points.filter((p) => !p.toLowerCase().startsWith(hk));
  const cta = clean(src.cta) || (points.length > 2 ? points[points.length - 1] : '') || 'Guárdalo para cuando lo necesites.';
  if (!clean(src.cta) && points.length > 2) points = points.slice(0, -1);
  points = points.slice(0, 7).map((p) => short(p, 190));
  const pool = sents.filter((s) => !s.toLowerCase().startsWith(hk));
  const fit = pool.filter((s) => {
    const n = s.split(' ').length;
    return n >= 5 && n <= 18;
  });
  const quote = short(fit[0] ?? pool[0] ?? hook, 120);
  return { hook: short(hook, 110), points, quote, cta: short(cta, 120) };
}

const doc = (size: SizeKey, slides: Slide[]): Doc => ({ size, slides, cur: 0 });

/** Títulos largos bajan de tamaño para no pasar de 3 o 4 líneas. */
const fit = (t: string, max: number) => Math.max(7.5, Math.min(max, max - (t.length - 24) * 0.09));
const lab = (b: Brand, t: string) => (b.look === 'pop' ? `[ ${t.toLowerCase()} ]` : t);
const sparkly = (b: Brand) => b.look === 'pop' || b.look === 'scrapbook' || b.look === 'butter';
function stars(b: Brand, at: [number, number][]): TextL[] {
  if (!sparkly(b)) return [];
  return at.map(([x, y], i) => brandText(b, 'deco', b.look === 'butter' ? '✦' : '★', { x, y, size: i % 2 ? 4.5 : 6.5 }));
}
function polaroid(fileId: string, x = 50, y = 60, rot = -4, w = 60): ImgL {
  return { id: uid(), type: 'img', fileId, origId: fileId, x, y, w, rot, opacity: 1, flip: false, cut: false, frame: 'polaroid' };
}
/** Portada según tu estilo: foto de fondo (Rosa pop, Editorial, Mi marca) o polaroid (Libreta, Mantequilla). */
/** Título grande y su etiqueta debajo, medidos: nunca se tapan. */
function headline(b: Brand, title: string, sub: string, on: boolean, tall: boolean, from: number, to: number): TextL[] {
  const size: SizeKey = tall ? '916' : '45';
  const t = fill(brandText(b, 'title', title, { wrap: 84, lh: 1.06 }, on), size, b.look === 'pop' ? 15 : 14, (to - from) * 0.8);
  return column([t, brandText(b, 'label', lab(b, sub), { size: b.look === 'mia' || b.look === 'pop' ? 4.6 : 7 }, on)], size, from, to, 4);
}
/** Una idea por lámina: la idea grande y su explicación debajo. */
function idea(b: Brand, text: string, from: number, to: number, on = false): TextL[] {
  const { head, rest, list } = ideaOf(text);
  const more = list.length ? list.join('\n') : rest;
  const t = fill(brandText(b, 'title', head, { wrap: 82, lh: 1.08, align: 'center' }, on), '45', more ? 11 : 13.5, (to - from) * (more ? 0.5 : 0.9));
  return column(more ? [t, fill(brandText(b, 'body', more, { wrap: 78, lh: 1.28, bg: 'none', ...(on ? { color: '#FFFFFF', shadow: true } : {}) }, on), '45', b.bodyFont === 'caveat' ? 8.6 : 6.6, (to - from) * 0.42)] : [t], '45', from, to, 5);
}
function coverSlide(b: Brand, title: string, sub: string, frame: string, tall: boolean): Slide {
  const kit = kitOf(b.look);
  if (kit) return kit.cover(b, title, sub.replace(/\s*[→↓]$/, '').toLowerCase(), frame, tall ? '916' : '45');
  if (b.look === 'truck') return truckCover(b, title, sub.replace(/\s*[→↓]$/, '').toLowerCase(), frame, tall ? '916' : '45');
  if (b.look === 'recortes') return recCover(b, title, sub.replace(/\s*[→↓]$/, '').toLowerCase(), frame, tall ? '916' : '45');
  const s = newSlide(b);
  const polar = b.look === 'butter' || b.look === 'scrapbook';
  if (frame && !polar) {
    s.bg = { ...photoBg(frame, b), dim: 46 };
    const pop = b.look === 'pop';
    s.layers = [
      ...headline(b, title, sub, true, tall, tall ? 22 : 18, tall ? 74 : 84),
      brandText(b, 'handle', b.handle, pop ? { y: 4, x: 20 } : { y: 93 }, true),
      ...stars(b, [[84, tall ? 24 : 18], [16, tall ? 60 : 74], [88, tall ? 70 : 80]])
    ];
  } else if (frame) {
    s.layers = [
      brandText(b, 'title', title, { y: tall ? 15 : 16, size: fit(title, 9) }),
      polaroid(frame, 50, tall ? 56 : 60, -4, tall ? 64 : 54),
      brandText(b, 'label', lab(b, sub), { y: tall ? 88 : 92 }),
      ...stars(b, [[86, 30], [12, 72], [80, 86]])
    ];
    s.bg = { ...s.bg, kind: b.look === 'butter' ? 'grad' : 'color' };
  } else {
    s.layers = [
      ...headline(b, title, sub, false, tall, tall ? 22 : 14, tall ? 74 : 84),
      brandText(b, 'handle', b.handle, { y: 92 }),
      ...stars(b, [[84, 18], [14, 76], [86, 82]])
    ];
  }
  return s;
}
function pointSlide(b: Brand, i: number, n: number, text: string, frame: string): Slide {
  const kit = kitOf(b.look);
  if (kit) return kit.point(b, i, n, text, frame);
  if (b.look === 'truck') return truckPoint(b, i, n, text, frame);
  if (b.look === 'recortes') return recPoint(b, i, n, text, frame);
  const s = newSlide(b);
  const num = String(i + 1).padStart(2, '0');
  // Una sí y una no con foto: se ven fondos distintos y el texto descansa.
  if (frame && b.look !== 'pop' && i % 2 === 0) {
    s.bg = { ...photoBg(frame, b), dim: 58 };
    s.layers = [
      brandText(b, 'number', num, { y: 13, size: 11, color: '#FFFFFF', shadow: true }, true),
      ...idea(b, text, 22, 86, true),
      brandText(b, 'handle', b.handle, { y: 91, x: 22 }, true)
    ];
    s.script = text;
    return s;
  }
  if (b.look === 'pop' && frame) {
    s.bg = { ...photoBg(frame, b), zoom: 1.15 };
    s.layers = [
      brandText(b, 'title', num, { y: 20, size: 14 }, true),
      fill(brandText(b, 'body', text, { y: 62, wrap: 70 }, true), '45', 6.4, 30),
      brandText(b, 'handle', b.handle, { y: 4, x: 20 }, true),
      ...stars(b, [[86, 16], [14, 86]])
    ];
  } else {
    if (b.look === 'editorial' && i % 2 === 0) s.bg = { ...s.bg, color: b.bg2 };
    s.layers = [
      brandText(b, 'number', num, { y: 13, size: 11 }),
      ...idea(b, text, 22, 86),
      brandText(b, 'small', `${i + 1}/${n}`, { y: 91, x: 84 }),
      brandText(b, 'handle', b.handle, { y: 91, x: 22 }),
      ...stars(b, [[84, 16]])
    ];
  }
  s.script = text;
  return s;
}
function endSlide(b: Brand, cta: string): Slide {
  const kit = kitOf(b.look);
  if (kit) return kit.end(b, cta);
  if (b.look === 'truck') return truckEnd(b, cta);
  if (b.look === 'recortes') return recEnd(b, cta);
  const s = newSlide(b);
  s.bg = { ...s.bg, kind: 'grad' };
  s.layers = [
    ...headline(b, cta, 'Sígueme para más', false, false, 18, 78).map((l) => ({ ...l, align: 'center' as const })),
    brandText(b, 'handle', b.handle, { y: 86, size: 3.8 }),
    ...stars(b, [[16, 18], [84, 26], [80, 88]])
  ];
  s.script = cta;
  return s;
}

/** Portada del reel: cuadro del video de fondo (si hay) y el gancho. */
export function buildReelCover(p: Parts, b: Brand, frame = ''): Doc {
  const s = coverSlide(b, p.hook, 'El video completo, aquí', frame, true);
  s.script = p.hook;
  return doc('916', [s]);
}

/** Post 4:5 con la frase más fuerte del video. */
export function buildPost(p: Parts, b: Brand, frame = ''): Doc {
  const kit = kitOf(b.look);
  if (kit) return doc('45', [{ ...kit.post(b, p.quote, frame), script: p.quote }]);
  if (b.look === 'truck') return doc('45', [truckPost(b, p.quote, frame)]);
  if (b.look === 'recortes') return doc('45', [recPost(b, p.quote, frame)]);
  const s = newSlide(b);
  if (frame) {
    s.bg = { ...photoBg(frame, b), dim: 45 };
    s.layers = [brandText(b, 'title', p.quote, { y: 50, size: fit(p.quote, 9.5) }, true), brandText(b, 'handle', b.handle, { y: 91 }, true), ...stars(b, [[84, 14]])];
  } else if (b.look === 'scrapbook' || b.look === 'pop') {
    s.layers = [brandText(b, 'label', lab(b, 'Nota para ti'), { y: 22 }), brandText(b, 'body', p.quote, { y: 52, size: 5.6 }), brandText(b, 'handle', b.handle, { y: 90 }), ...stars(b, [[84, 18], [14, 78]])];
  } else {
    s.layers = [brandText(b, 'number', '“', { y: 22, size: 22 }), brandText(b, 'title', p.quote, { y: 50, size: 8, align: 'center' }), brandText(b, 'handle', b.handle, { y: 90 }), ...stars(b, [[84, 18]])];
  }
  s.script = p.quote;
  return doc('45', [s]);
}

/** Carrusel: portada + un punto por diapositiva + cierre. Cada diapositiva lleva su guion. */
export function buildCarousel(hook: string, points: string[], cta: string, b: Brand, size: SizeKey = '45', frame = '', frames: string[] = [], pics: string[] = []): Doc {
  const pts = points.slice(0, 18);
  const cover = coverSlide(b, hook, 'Desliza →', frame, size === '916');
  cover.script = hook;
  const pool = frames.length ? frames : frame ? [frame] : [];
  const body = pts.map((t, i) => pics[i + 1] ? productPoint(b, i, t, pics[i + 1]) : pointSlide(b, i, pts.length, t, pool.length ? pool[(i + 1) % pool.length] : ''));
  return doc(size, [cover, ...body, endSlide(b, cta)]);
}
/** Convierte un guion escrito (un bloque por diapositiva, separados por una línea en blanco) en carrusel. */
export function carouselFromScript(script: string, b: Brand, size: SizeKey = '45'): Doc | null {
  const blocks = script.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  b = conPapel(b, blocks[0] ?? '', script);
  if (blocks.length === 0) return null;
  if (blocks.length === 1) return buildCarousel(blocks[0], [], 'Guárdalo para después.', b, size);
  if (blocks.length === 2) return buildCarousel(blocks[0], [blocks[1]], 'Guárdalo para después.', b, size);
  return buildCarousel(blocks[0], blocks.slice(1, -1), blocks[blocks.length - 1], b, size);
}

/** 3 historias: avance del video, el tip y una pregunta para que respondan. */
export function buildStories(p: Parts, b: Brand, frames: string[]): Doc {
  const at = (i: number) => (frames.length ? frames[i % frames.length] : '');
  const f1 = at(0);
  const f2 = at(1);
  const f3 = at(2);
  const a = coverSlide(b, p.hook, 'Video nuevo', f1, true);
  // Estos dos estilos ya traen sus láminas completas.
  const kit = kitOf(b.look);
  const own = Boolean(kit) || b.look === 'truck' || b.look === 'recortes';
  if (!own) a.layers.push(brandText(b, 'small', 'Está en mi perfil ↓', { y: 82 }, Boolean(f1) && b.look !== 'butter' && b.look !== 'scrapbook'));
  a.script = 'Avance: sube esta historia cuando publiques el reel y añade el sticker de enlace al reel.';
  const tip = p.points[0] ?? p.quote;
  const t = kit ? kit.point(b, 0, 1, tip, f2, '916') : b.look === 'truck' ? truckPoint(b, 0, 1, tip, f2, '916') : own ? recPoint(b, 1, 2, tip, f2, '916') : newSlide(b);
  const on = Boolean(f2);
  if (!own) t.bg = on ? { ...photoBg(f2, b), dim: 45 } : { ...t.bg, kind: 'grad' };
  if (!own) t.layers = [brandText(b, 'label', lab(b, 'Tip rápido'), { y: 26 }, on), brandText(b, 'body', tip, { y: 50, size: b.look === 'scrapbook' || b.look === 'pop' ? 5.4 : 6.5 }, on), brandText(b, 'handle', b.handle, { y: 90 }, on), ...stars(b, [[84, 20], [16, 70]])];
  t.script = tip;
  // Si tu cierre ya es una pregunta, esa es la que preguntas en la historia.
  const ask = /^¿?[^.!]*\?\s*$/.test(p.cta) ? p.cta : '¿Tú qué harías?';
  const q = coverSlide(b, ask, 'Responde en la caja ↓', f3, true);
  q.script = 'Pregunta: añade el sticker de pregunta o encuesta de Instagram debajo del texto.';
  return doc('916', [a, t, q]);
}

export type Pieces = { reel: Doc; post: Doc; carousel: Doc; stories: Doc; /** Las tomas animadas del reel (9:16). */ clips?: Doc; /** Blog, correo y otros textos que cambiaste a mano. */ texts?: Partial<Record<'blog' | 'correo' | 'social' | 'threads' | 'pin', string>>; captions: { reel: string; post: string; carousel: string } };

/** «Historia de color»: portada 3×3 pegada y 3 o 4 de esas fotos en grande. Sin letras, stickers ni estrella. */
export function buildColor(src: Source, b: Brand): Doc {
  const list = src.side?.shots?.filter((x) => x.at >= 0) ?? [];
  const cell = (i: number, at: Partial<ImgL>): ImgL => ({ id: `${CELL}${i}-${uid()}`, type: 'img', fileId: src.pics?.[list[i].what] ?? '', origId: src.pics?.[list[i].what] ?? '', x: 50, y: 50, w: 100, rot: 0, opacity: 1, flip: false, cut: false, shape: 'tall', flat: true, z: 10 + i, ...at });
  const bg = { ...newSlide(b).bg, kind: 'color' as const, color: '#F1E7D8', clean: true, calm: true };
  // Las que van en grande se reparten por la cuadrícula, para que no queden todas arriba.
  const order = [4, 0, 8, 2, 6, 1, 3, 5, 7];
  const grid = { ...newSlide(b), bg, script: '', layers: list.slice(0, 9).map((_, i) => cell(i, { x: ((order[i] % 3) + 0.5) * (100 / 3), y: (Math.floor(order[i] / 3) + 0.5) * (100 / 3), w: 100 / 3 + 0.1 })) };
  return doc('45', [grid, ...list.flatMap((x, i) => (x.at > 0 ? [{ ...newSlide(b), bg, script: '', layers: [cell(i, {})] }] : []))]);
}
const CELL = 'hc';
/** Pone una foto en todos sus lugares de una historia que ella ya movió a mano. */
export const putCell = (d: Doc, src: Source, what: string, fileId: string): Doc => {
  const i = (src.side?.shots?.filter((x) => x.at >= 0) ?? []).findIndex((x) => x.what === what);
  return { ...d, slides: d.slides.map((s) => ({ ...s, layers: s.layers.map((l) => (l.type === 'img' && l.id.startsWith(`${CELL}${i}-`) ? { ...l, fileId, origId: fileId, cx: 0, cy: 0, cz: 1 } : l)) })) };
};

export function buildAll(src: Source, b: Brand, frames: string[]): Pieces {
  const p = extractParts(src);
  b = conPapel(b, `${src.title} ${src.hook}`, src.body);
  const side = src.side;
  // Con texto propio, el post y el carrusel complementan el reel. Sin él salen del guion, pero nunca pasan de 5 láminas.
  const own = side?.carousel.length ? side.carousel : null;
  const pts = own ? own.slice(1, -1) : (p.points.length ? p.points : [p.quote]).slice(0, MAX_SLIDES - 2);
  const cover = own ? own[0] : p.hook;
  const end = own ? own[own.length - 1] : p.cta;
  // Cada pieza empieza en otra foto: portada, post, carrusel e historias no repiten fondo mientras haya fotos.
  const at = (i: number) => (frames.length ? frames[i % frames.length] : '');
  return {
    reel: buildReelCover(p, b, at(0)),
    post: buildPost(side?.post ? { ...p, quote: side.post } : p, b, picAt(src, -1) || at(1)),
    carousel: side?.color ? buildColor(src, b) : buildCarousel(cover, pts, end, b, '45', picAt(src, 0) || at(2), turn(frames, 2), [cover, ...pts].map((_, i) => picAt(src, i))),
    stories: buildStories(p, b, turn(frames, 3)),
    captions: {
      // Si el guion ya trae su caption, ese es el del reel.
      reel: (src.caption ? [src.caption, src.caption.includes(p.cta) ? '' : p.cta] : [p.hook, p.points.slice(0, 2).join('\n\n'), p.cta]).filter(Boolean).join('\n\n'),
      post: side?.post ? side.postCaption || side.post : [p.quote, p.hook, p.cta].filter(Boolean).join('\n\n'),
      carousel: ((own || side?.color) && side?.carouselCaption) || [cover, `Desliza para ver los ${pts.length} puntos →`, end].join('\n\n')
    }
  };
}

/** Saca cuadros del video (al 20 %, 50 % y 80 %) y los guarda en «Mis fotos». */
export async function grabFrames(file: File, at = [0.2, 0.5, 0.8]): Promise<string[]> {
  // Copia binaria del archivo: el video solo se lee como datos, nunca como texto ni HTML.
  const data = file.slice(0, file.size, /^video\//.test(file.type) ? file.type : 'video/mp4');
  const url = URL.createObjectURL(data);
  if (!url.startsWith('blob:')) throw new Error('No pude abrir ese video.');
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = encodeURI(url); // un blob: no cambia; así nunca puede leerse como HTML
  try {
    await new Promise<void>((res, rej) => {
      v.onloadedmetadata = () => res();
      v.onerror = () => rej(new Error('No pude abrir ese video. Prueba con un .mp4 o .mov.'));
    });
    await v.play().catch(() => undefined);
    v.pause();
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1;
    const ids: string[] = [];
    const k = Math.min(1, 1440 / Math.max(v.videoWidth, v.videoHeight, 1));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(v.videoWidth * k));
    c.height = Math.max(1, Math.round(v.videoHeight * k));
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const name = file.name.replace(/\.[^.]+$/, '');
    for (let i = 0; i < at.length; i++) {
      await new Promise<void>((res) => {
        const done = () => res();
        v.addEventListener('seeked', done, { once: true });
        v.currentTime = Math.min(dur - 0.05, dur * at[i]);
        setTimeout(done, 4000);
      });
      g.drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.9));
      if (!blob) continue;
      const f = await putFile('img', `${name} · cuadro ${i + 1}`, blob);
      ids.push(f.id);
    }
    return ids;
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute('src');
    v.load();
  }
}

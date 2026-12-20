// «1 video → 6 piezas»: del guion de un video salen reel, post, carrusel y 3 historias con tu estilo.
// Todo el texto sale de tu guion; no se inventan cifras ni experiencias.
import { brandText, newSlide, photoBg, type Brand, type Doc, type SizeKey, type Slide } from './design';
import { spokenText } from './scriptSections';
import { putFile } from './mediastore';

export type Source = { title: string; hook: string; body: string; cta: string };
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

/** Portada del reel: cuadro del video de fondo (si hay) y el gancho. */
export function buildReelCover(p: Parts, b: Brand, frame = ''): Doc {
  const s = frame ? { ...newSlide(b), bg: photoBg(frame, b) } : newSlide(b);
  const on = Boolean(frame);
  s.layers = [brandText(b, 'title', p.hook, { y: 38, size: 9.5 }, on), brandText(b, 'handle', b.handle, { y: 93 }, on)];
  s.script = p.hook;
  return doc('916', [s]);
}

/** Post 4:5 con la frase más fuerte del video. */
export function buildPost(p: Parts, b: Brand): Doc {
  const s = newSlide(b);
  s.layers = [
    brandText(b, 'number', '“', { y: 22, size: 22 }),
    brandText(b, 'title', p.quote, { y: 50, size: 8 }),
    brandText(b, 'handle', b.handle, { y: 90 })
  ];
  s.script = p.quote;
  return doc('45', [s]);
}

/** Carrusel: portada + un punto por diapositiva + cierre. Cada diapositiva lleva su guion. */
export function buildCarousel(hook: string, points: string[], cta: string, b: Brand, size: SizeKey = '45', frame = ''): Doc {
  const pts = points.slice(0, 8);
  const cover = frame ? { ...newSlide(b), bg: photoBg(frame, b) } : newSlide(b);
  const on = Boolean(frame);
  cover.layers = [
    brandText(b, 'title', hook, { y: 44, size: 9.5 }, on),
    brandText(b, 'small', 'Desliza →', { y: 80 }, on),
    brandText(b, 'handle', b.handle, { y: 92 }, on)
  ];
  cover.script = hook;
  const body = pts.map((t, i) => {
    const s = newSlide(b);
    s.layers = [
      brandText(b, 'number', String(i + 1).padStart(2, '0'), { y: 20 }),
      brandText(b, 'body', t, { y: 52, size: t.length > 120 ? 5 : 6 }),
      brandText(b, 'small', `${i + 1}/${pts.length}`, { y: 90, x: 84 }),
      brandText(b, 'handle', b.handle, { y: 90, x: 22 })
    ];
    s.script = t;
    return s;
  });
  const end = newSlide(b);
  end.bg = { ...end.bg, kind: 'grad' };
  end.layers = [brandText(b, 'title', cta, { y: 46, size: 8.5 }), brandText(b, 'small', 'Sígueme para más', { y: 70 }), brandText(b, 'handle', b.handle, { y: 80 })];
  end.script = cta;
  return doc(size, [cover, ...body, end]);
}

/** Convierte un guion escrito (un bloque por diapositiva, separados por una línea en blanco) en carrusel. */
export function carouselFromScript(script: string, b: Brand, size: SizeKey = '45'): Doc | null {
  const blocks = script.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  if (blocks.length === 0) return null;
  if (blocks.length === 1) return buildCarousel(blocks[0], [], 'Guárdalo para después.', b, size);
  if (blocks.length === 2) return buildCarousel(blocks[0], [blocks[1]], 'Guárdalo para después.', b, size);
  return buildCarousel(blocks[0], blocks.slice(1, -1), blocks[blocks.length - 1], b, size);
}

/** 3 historias: avance del video, el tip y una pregunta para que respondan. */
export function buildStories(p: Parts, b: Brand, frames: string[]): Doc {
  const f1 = frames[0] ?? '';
  const f3 = frames[2] ?? frames[1] ?? '';
  const a = f1 ? { ...newSlide(b), bg: photoBg(f1, b) } : newSlide(b);
  a.layers = [brandText(b, 'small', 'Video nuevo', { y: 22 }, Boolean(f1)), brandText(b, 'title', p.hook, { y: 40, size: 8.5 }, Boolean(f1)), brandText(b, 'small', 'Míralo en mi perfil ↓', { y: 82 }, Boolean(f1))];
  a.script = 'Avance: sube esta historia cuando publiques el reel y añade el sticker de enlace al reel.';
  const tip = p.points[0] ?? p.quote;
  const t = newSlide(b);
  t.bg = { ...t.bg, kind: 'grad' };
  t.layers = [brandText(b, 'small', 'Tip rápido', { y: 24 }), brandText(b, 'body', tip, { y: 50, size: 6.5 }), brandText(b, 'handle', b.handle, { y: 90 })];
  t.script = tip;
  const q = f3 ? { ...newSlide(b), bg: photoBg(f3, b) } : newSlide(b);
  q.layers = [brandText(b, 'title', '¿Tú qué harías?', { y: 30, size: 9 }, Boolean(f3)), brandText(b, 'small', 'Responde en la caja ↓', { y: 72 }, Boolean(f3))];
  q.script = 'Pregunta: añade el sticker de pregunta o encuesta de Instagram debajo del texto.';
  return doc('916', [a, t, q]);
}

export type Pieces = { reel: Doc; post: Doc; carousel: Doc; stories: Doc; captions: { reel: string; post: string; carousel: string } };

export function buildAll(src: Source, b: Brand, frames: string[]): Pieces {
  const p = extractParts(src);
  const pts = p.points.length ? p.points : [p.quote];
  return {
    reel: buildReelCover(p, b, frames[0] ?? ''),
    post: buildPost(p, b),
    carousel: buildCarousel(p.hook, pts, p.cta, b, '45', frames[1] ?? ''),
    stories: buildStories(p, b, frames),
    captions: {
      reel: [p.hook, pts.slice(0, 2).join('\n\n'), p.cta].filter(Boolean).join('\n\n'),
      post: [p.quote, p.hook, p.cta].filter(Boolean).join('\n\n'),
      carousel: [p.hook, `Desliza para ver los ${pts.length} puntos →`, p.cta].join('\n\n')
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
  v.src = url;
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

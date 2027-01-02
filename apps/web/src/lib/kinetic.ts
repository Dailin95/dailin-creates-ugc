/**
 * Tomas animadas con la edición que Dailin aprobó en el capítulo 2 de The UGC Delusion (2026-12-25, `herramientas/ugc-delusion`):
 * la frase entra al ritmo de su voz, lo importante en letra gigante suelta, algo se mueve siempre y cada golpe suena distinto.
 * Nada de cuadros para el texto ni de swipe. Son capas normales: se editan en el lienzo.
 */
import { SIZES, brandText, layoutText, measureCtx, newSlide, photoBg, type Brand, type ImgL, type Layer, type ShapeKind, type ShapeL, type Slide, type TextL } from './design';
import type { InFx, LoopFx } from './fx';
import { uid } from './mediastore';
import { keyScore } from './substyle';

const LINK = new Set('a al con cuando como cual de del desde donde el en entre es esa ese esta este hasta la las lo los mi mis ni o para pero por porque que se si sin su sus tu tus un una unos unas y e u ya the a an and or but of to in on for with is are that my your so as at by from it its when who'.split(' '));
// Palabras largas que no dicen nada solas: no se agrandan si hay otra mejor.
const DULL = /^(quisi|estab|estoy|estar|crea[nd]|fuer|tuvie|pudie|diera|parec|teng|tien|ten[ií]a|solament|simplement|realment|precisament|exactament|necesariament|cambiand|descubriend|exploran|experimenta|despu[eé]s|tambi[eé]n|ahora|cuando|mientras|empie|empec|poder|hacer|hacert|siquiera|personas|parte$|algo|muchas?|muchos?|muchisim|muchísim|quier|quer[ií]a|quedar|demasiad)/i;
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const link = (w: string | undefined) => Boolean(w && LINK.has(bare(w)));
export type Beat = { text: string; key: boolean; /** Palabras que se han dicho antes de esta parte (0 a 1). */ at: number };

/** Parte la frase en renglones: palabras chicas y, en cada idea, la que importa aparte. */
export function beatsOf(say: string): Beat[] {
  const all = say.split(/\s+/).filter(Boolean);
  const ideas: number[][] = [];
  let cur: number[] = [];
  all.forEach((w, i) => {
    cur.push(i);
    if (/[.,;:!?…]["»”)]*$/.test(w)) {
      ideas.push(cur);
      cur = [];
    }
  });
  if (cur.length) ideas.push(cur);
  // Una idea larga se corta cerca de la mitad, nunca después de «de», «que», «la»…
  const cut = (x: number[]): number[][] => {
    if (x.length <= 8) return [x];
    let best = 0;
    for (let k = 3; k <= x.length - 3; k++) {
      if (link(all[x[k - 1]])) continue;
      const cost = (n: number) => Math.abs(n - x.length / 2) - (link(all[x[n]]) ? 2.6 : link(all[x[n + 1]]) ? 0.8 : 0);
      if (!best || cost(k) < cost(best)) best = k;
    }
    return best ? [...cut(x.slice(0, best)), ...cut(x.slice(best))] : [x];
  };
  const size = all.reduce((a, w) => a + w.length + 1, 0);
  const at = all.map((_, i) => all.slice(0, i).reduce((a, w) => a + w.length + 1, 0) / size);
  const out: Beat[] = [];
  const push = (ids: number[], key: boolean) => ids.length && out.push({ text: ids.map((i) => all[i]).join(' '), key, at: at[ids[0]] });
  for (const idea of ideas.flatMap(cut)) {
    const last = idea.length - 1;
    // Un nombre propio de dos o más palabras (Red Mile Deli) siempre va grande y completo.
    const cap = (j: number) => j <= last && /^[A-ZÁÉÍÓÚÑ]/.test(all[idea[j]].replace(/^[^\p{L}]+/u, ''));
    const name = (j: number) => cap(j) && (j > 0 || cap(1));
    const first = idea.findIndex((_, j) => name(j) && j < last && name(j + 1));
    let k = -1;
    let from = -1;
    if (first >= 0) {
      from = first;
      k = first;
      while (k < last && name(k + 1)) k++;
    } else {
      const score = (j: number) => {
        const w = all[idea[j]];
        const n = link(w) ? 0 : keyScore(w);
        return n ? (DULL.test(bare(w)) ? 0.3 : n + (j === last ? 1.5 : 0)) : 0;
      };
      idea.forEach((_, j) => { if (score(j) > 0 && (k < 0 || score(j) >= score(k))) k = j; });
      // Una idea de una o dos palabras cortas es toda importante.
      if (k < 0) { push(idea, idea.length <= 2 && !link(all[idea[last]])); continue; }
      if (score(k) < 1 && all.length > idea.length) { push(idea, false); continue; }
      from = k;
      const long = (j: number) => idea.slice(j, k + 1).map((i) => all[i]).join(' ').length;
      while (from > 0 && k - from < 2 && !link(all[idea[from - 1]]) && bare(all[idea[from - 1]]).length > 3 && !DULL.test(bare(all[idea[from - 1]])) && long(from - 1) <= 24) from--;
    }
    push(idea.slice(0, from), false);
    push(idea.slice(from, k + 1), true);
    push(idea.slice(k + 1), false);
  }
  return out;
}

/** Una frase larga va en golpes cortos: cada uno con su letra grande y su foto. Nunca parte una idea. */
export function pagesOf(say: string): string[] {
  const bits = say.match(/[^.,;:!?…]+[.,;:!?…]*["»”)]*\s*/g)?.map((x) => x.trim()).filter(Boolean) ?? [say];
  const out: string[] = [];
  const add = (x: string) => {
    const prev = out[out.length - 1];
    if (prev && (prev.length + x.length <= 56 || x.length < 14 || prev.length < 14)) out[out.length - 1] = `${prev} ${x}`;
    else out.push(x);
  };
  for (const b of bits) {
    const w = b.split(/\s+/);
    if (b.length <= 78) { add(b); continue; }
    let best = 0;
    for (let k = 4; k <= w.length - 3; k++) {
      if (link(w[k - 1])) continue;
      const cost = (n: number) => Math.abs(w.slice(0, n).join(' ').length - b.length / 2) - (link(w[n]) ? 14 : 0);
      if (!best || cost(k) < cost(best)) best = k;
    }
    if (!best) add(b);
    else { add(w.slice(0, best).join(' ')); out.push(w.slice(best).join(' ')); }
  }
  return out;
}

const shape = (kind: ShapeKind, color: string, at: Partial<ShapeL>): ShapeL => ({ id: uid(), type: 'shape', kind, color, x: 50, y: 50, w: 40, r: 1, rot: 0, opacity: 1, stroke: 0, ...at });
const pic = (fileId: string, at: Partial<ImgL>): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 60, rot: 0, opacity: 1, flip: false, cut: false, ...at });
const round = (n: number) => Math.round(n * 100) / 100;
/** Cómo entra cada palabra importante: nunca dos seguidas igual. */
const KEYS: { in: InFx; loop: LoopFx }[] = [{ in: 'stamp', loop: 'float' }, { in: 'pop', loop: 'jelly' }, { in: 'drop', loop: 'float' }, { in: 'stop', loop: 'none' }, { in: 'zoom', loop: 'beat' }];
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); return r * 0.3 + g * 0.59 + b * 0.11; };

/** Tamaño de partida de una palabra importante. */
const x0 = (l: TextL, k: number, odd: boolean): TextL => ({ ...l, size: round((odd ? 20 : 21) * k) });
type Tone = { small: string; one: string; two: string; shadow: boolean };
/** Los renglones, lo más grandes que caben, entre `top` y `bottom` (% del alto). Lejos del caption y los botones de Instagram. */
function rows(b: Brand, say: string, secs: number, n: number, tone: Tone, top: number, bottom: number): TextL[] {
  const { w: W, h: H } = SIZES['916'];
  const g = measureCtx();
  const caps = b.upper;
  const left = 8;
  const wrap = 79;
  const beats = beatsOf(say);
  const end = Math.max(0.6, Math.min(secs * 0.92 - 0.35, secs - 0.5));
  let keyN = 0;
  const make = (k: number) => beats.map((x, i): TextL => {
    const odd = x.key && keyN++ % 2 === 1;
    const text = x.key ? x.text.replace(/[,;:.…]+$/, '') : x.text;
    const base = { wrap, align: 'left' as const, z: 500 + i, shadow: tone.shadow, bg: 'none' as const };
    if (!x.key) return brandText(b, 'title', text, { ...base, size: round((caps ? 8.4 : 6.6) * Math.min(1, k)), color: tone.small, lh: caps ? 1.06 : 1.12 });
    let l = brandText(b, odd ? 'title' : 'label', text, { ...base, font: odd ? b.titleFont : 'instrument', upper: odd && caps, size: round((odd ? 23 : 22) * k), color: odd ? tone.two : tone.one, lh: odd ? 0.98 : 0.96, rot: odd ? -2 : 0 });
    // Una palabra importante va en un solo renglón; dos que quedarían chicas se ponen una encima de la otra.
    const fit = (x: TextL): TextL => { let y = x; while (y.size > 7 && layoutText(g, { ...y, wrap: 999 }, W).w > (W * wrap) / 100) y = { ...y, size: round(y.size - 0.4) }; return y; };
    const one = fit(l);
    const parts = text.split(' ');
    l = one;
    if (one.size < 15 && parts.length > 1) {
      const cuts = parts.slice(1).map((_, c) => `${parts.slice(0, c + 1).join(' ')}\n${parts.slice(c + 1).join(' ')}`);
      const two = cuts.map((t) => fit({ ...x0(l, k, odd), text: t, lh: odd ? 0.92 : 0.86 })).sort((p, q) => q.size - p.size)[0];
      if (two.size > one.size * 1.15) l = two;
    }
    return l;
  });
  const tall = (ls: TextL[]) => ls.reduce((a, l) => a + (layoutText(g, l, W).h / H) * 100 + 0.7, 0);
  let k = 1.35;
  let ls = make(k);
  while (k > 0.45 && tall(ls) > bottom - top) {
    k -= 0.04;
    keyN = 0;
    ls = make(k);
  }
  let y = top + Math.max(0, (bottom - top - tall(ls)) * 0.42);
  let hit = n;
  return ls.map((l, i) => {
    const t = layoutText(g, l, W);
    const h = (t.h / H) * 100;
    const at = round(0.05 + beats[i].at * end);
    const fx = beats[i].key ? { ...KEYS[hit++ % KEYS.length], at } : { in: 'up' as const, len: 0.24, at };
    const out = { ...l, x: left + (t.w / W) * 50, y: round(y + h / 2), fx };
    y += h + 0.7;
    return out;
  });
}

/** Un golpe sin foto: solo letras y color. Tres fondos que se turnan: noche con rayos, papel claro y tu color. */
function bare9(b: Brand, s: Slide, text: string, n: number, secs: number, truck: boolean): Slide {
  const light = '#FFF6E9';
  const sun = truck ? '#FFD35C' : b.star ?? '#FFD84D';
  const k = n % 3;
  const night = truck || lum(b.ink) < 110 ? b.ink : '#121A3E';
  const bold = lum(b.accent) > 120;
  const paper = lum(b.bg) > 170 ? b.bg : light;
  const strong = lum(b.accent) < 150 ? b.accent : '#C2185B';
  const tone: Tone = k === 0 ? { small: light, one: sun, two: bold ? b.accent : b.look === 'feed' ? '#A9C8EA' : '#FF8A78', shadow: true } : k === 1 ? { small: night, one: strong, two: night, shadow: false } : bold ? { small: night, one: night, two: light, shadow: false } : { small: light, one: sun, two: light, shadow: true };
  const ray = k === 0 ? shape('sol', truck ? '#0B2F47' : b.accent, { w: 250, x: 50, y: 45, z: 2, opacity: truck ? 1 : 0.22, fx: { in: 'none', loop: 'turn', at: 0 } }) : k === 2 ? shape('sol', '#FFFFFF', { w: 250, x: 50, y: 45, z: 2, opacity: 0.14, fx: { in: 'none', loop: 'turn', at: 0 } }) : null;
  const stars = [{ x: 84, y: 14, w: 15 }, { x: 16, y: 78, w: 9 }].map((q, i) => shape('star', k === 2 && bold ? light : sun, { ...q, z: 30, rot: i ? -12 : 10, fx: { in: 'pop', loop: 'float', at: round(0.2 + i * 0.25) } }));
  return { ...s, bg: { ...s.bg, kind: 'color', color: k === 0 ? night : k === 1 ? paper : b.accent, pattern: k === 1 ? 'dots' : undefined }, layers: [...(ray ? [ray] : []), ...(truck && k === 1 ? [shape('check', b.accent, { y: 2.2, w: 104, r: 0.05, z: 5 })] : []), ...stars, ...rows(b, text, secs, n, tone, 20, 75)], secs, script: text };
}

/** Un golpe de la toma. `n` cambia el fondo para que dos seguidos no se parezcan. */
export function kineticSlide(b: Brand, say: string, n: number, frame: string, secs: number, end: boolean): Slide {
  const { w: W, h: H } = SIZES['916'];
  const s = newSlide(b);
  const text = say.trim();
  const truck = b.look === 'truck';
  const light = '#FFF6E9';
  const pop = truck ? '#FF8A78' : lum(b.accent) > 120 ? b.accent : b.bg2;
  const sun = truck ? '#FFD35C' : b.star ?? '#FFD84D';
  if (!frame && !end) return bare9(b, s, text, n, secs, truck);
  const kind = end ? 2 : n % 3;
  const foot = end ? [brandText(b, 'handle', b.handle, { x: 47, y: 72, size: 4.6, color: light, z: 520, fx: { in: 'pop', at: round(secs * 0.55) } })] : [];
  if (kind === 0) {
    // Su foto llena el cuadro y se va acercando.
    s.bg = { ...photoBg(frame, b), dim: 42, move: n % 2 ? 'out' : 'in' };
    s.layers = [...rows(b, text, secs, n, { small: light, one: sun, two: pop, shadow: true }, 15, 76), ...foot];
  } else if (kind === 1) {
    // Papel claro: el texto arriba y la foto rota que sube y se queda flotando.
    const photoH = ((W * 0.62 * 1.04) / H) * 100;
    s.bg = { ...s.bg, kind: 'color', color: b.bg, pattern: truck ? undefined : 'dots' };
    s.layers = [
      ...(truck ? [shape('check', b.accent, { y: 2.2, w: 104, r: 0.05, z: 5 })] : []),
      pic(frame, { shape: 'torn', w: 104, y: 98 - photoH / 2, z: 10, fx: { in: 'up', loop: 'float', at: 0, len: 0.4 } }),
      ...rows(b, text, secs, n, { small: b.ink, one: b.accent, two: b.ink, shadow: false }, 9, 97 - photoH)
    ];
  } else {
    // Color fuerte con rayos que giran y, si hay foto, una polaroid grande que cae.
    const red = truck && n % 2 === 1;
    const base = truck ? (red ? b.accent : b.ink) : lum(b.ink) < 110 ? b.ink : '#121A3E';
    const side = Boolean(frame) && !end;
    s.bg = { ...s.bg, kind: 'color', color: base };
    s.layers = [
      shape('sol', truck ? (red ? '#D92B31' : '#0B2F47') : b.accent, { w: 250, x: 50, y: side ? 25 : 45, z: 2, opacity: truck ? 1 : 0.3, fx: { in: 'none', loop: 'turn', at: 0 } }),
      ...(side ? [pic(frame, { frame: 'polaroid', w: 50, x: 54, y: 25, rot: n % 2 ? 4 : -4, z: 40, fx: { in: 'drop', loop: 'float', at: 0, len: 0.55 } })] : []),
      ...rows(b, text, secs, n, { small: light, one: sun, two: red ? light : pop, shadow: true }, side ? 46.5 : 18, side ? 79 : end ? 66 : 76),
      ...foot
    ];
  }
  return { ...s, secs, script: say };
}

/** La toma completa, golpe por golpe. Entre todos duran lo que dura la frase. */
export function kineticSlides(b: Brand, say: string, n: number, frames: string[], secs: number, end: boolean): Slide[] {
  const parts = end ? [say] : pagesOf(say);
  const size = parts.reduce((a, x) => a + x.length + 4, 0);
  return parts.map((x, i) => kineticSlide(b, x, n + i, frames.length ? frames[(n + i) % frames.length] : '', round(((secs - 0.8) * (x.length + 4)) / size + (i === parts.length - 1 ? 0.8 : 0)), end));
}

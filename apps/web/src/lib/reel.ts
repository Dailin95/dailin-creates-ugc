/** Un guion convertido en reel, toma por toma: cuándo sales tú, qué grabas sin salir y qué animaciones se hacen solas.
 *  Reglas fijas sobre tu guion y tus TOMAS, sin IA ni costo. Las animaciones son diapositivas 9:16: se editan en el lienzo. */
import { brandText, newSlide, photoBg, type Brand, type Doc, type Layer, type Slide } from './design';
import { parseScript, spokenText } from './scriptSections';
import { kineticSlides } from './kinetic';
import type { Need } from './needs';
import { uid } from './mediastore';

export type Who = 'tu' | 'anim' | 'toma';
/** `more`: los golpes que siguen en la misma toma. `say`: lo que se oye. `how`: qué grabar o qué enseña. `ready`: nombre de una animación que ya existe. `slide`: su diapositiva. */
export type Scene = { id: string; who: Who; say: string; how: string; secs: number; ready?: string; slide?: string; more?: string[]; /** Lo que Dailin tiene que subir para que se haga. */ need?: Need; /** La foto que ella escogió para esta toma. */ pic?: string; /** Ella la quiere solo con letras. */ plain?: boolean };

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const sentences = (t: string) => (t.match(/[^.!?…]+[.!?…]*/g) ?? []).map((x) => x.trim()).filter((x) => x.length > 1);
/** Unas 150 palabras por minuto, con un respiro. */
export const speakTime = (t: string) => Math.round(Math.max(2.5, words(t) / 2.5 + 0.6) * 2) / 2;
const CLOSE = /s[ií]gueme|gu[aá]rdal|link en|follow|save (this|it)|comenta/i;

/** Lo que se dice, en frases: primero el gancho si no está ya en el guion. */
function linesOf(hook: string, body: string): string[] {
  const said = spokenText(body).split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const out = said.flatMap((l) => {
    if (l.length <= 170) return [l];
    const bits: string[] = [];
    for (const s of sentences(l)) {
      if (bits.length && (bits[bits.length - 1] + s).length < 130) bits[bits.length - 1] += ` ${s}`;
      else bits.push(s);
    }
    return bits;
  });
  const h = hook.trim();
  if (h && !flat(out.slice(0, 2).join(' ')).startsWith(flat(h).slice(0, 40))) out.unshift(h);
  return out;
}
type Take = { text: string; who: Who; quote: string; name: string };
function takesOf(body: string): Take[] {
  const t = parseScript(body).sections.find((s) => s.label === 'Tomas')?.text ?? '';
  return t.split('\n').flatMap((l): Take[] => {
    const m = /^\s*\d+[.)]\s*(?:\([^)]*\)\s*)?(.{3,})$/.exec(l);
    if (!m) return [];
    const text = m[1].trim();
    const f = flat(text);
    const made = /^animacion/.test(f);
    const name = made ? /«([^»]+)»/.exec(text)?.[1].trim() ?? '' : '';
    const quote = [...text.matchAll(/«([^»]+)»/g)].map((x) => x[1]).filter((x) => x !== name).join(' ');
    const who: Who = made ? 'anim' : /^tu\b(?! (perfume|producto|mano|ba|cocina|escritorio|pantalla))|a camara|camara frontal|tu cara|on camera|to camera|hablando/.test(f) ? 'tu' : /pantalla|screen|captura|texto en|animad/.test(f) ? 'anim' : 'toma';
    return [{ text: text.replace(/[:,]?\s*(con tu voz encima)?[:,]?\s*«[^»]+»\.?$/i, '').trim() || text, who, quote, name }];
  });
}
/** Reparte frases entre tomas, en orden: las que traen la frase entre comillas mandan. */
function share(lines: string[], takes: Take[]): string[][] {
  const out: string[][] = takes.map(() => []);
  const pin = new Map<number, [number, number]>();
  let from = 0;
  takes.forEach((t, k) => {
    const q = flat(t.quote);
    if (!q) return;
    const a = lines.findIndex((l, i) => i >= from && (q.includes(flat(l)) || flat(l).includes(q)));
    if (a < 0) return;
    let z = a;
    while (z + 1 < lines.length && q.includes(flat(lines[z + 1]))) z++;
    pin.set(k, [a, z]);
    from = z + 1;
  });
  if (!pin.has(0) && lines.length) pin.set(0, [0, 0]);
  let k = 0;
  let i = 0;
  while (k < takes.length) {
    const p = pin.get(k);
    if (p) {
      out[k] = lines.slice(Math.min(i, p[0]), p[1] + 1);
      i = p[1] + 1;
      k++;
      continue;
    }
    let end = k;
    while (end < takes.length && !pin.has(end)) end++;
    const stop = end < takes.length ? pin.get(end)![0] : lines.length;
    let gap = lines.slice(i, stop);
    // Más tomas que frases: se separan por oraciones.
    if (gap.length < end - k) gap = gap.flatMap(sentences);
    const n = end - k;
    for (let j = 0; j < n; j++) out[k + j] = gap.slice(Math.round((j * gap.length) / n), Math.round(((j + 1) * gap.length) / n));
    i = stop;
    k = end;
  }
  if (i < lines.length && out.length) out[out.length - 1].push(...lines.slice(i));
  return out;
}

export function planReel(hook: string, body: string): Scene[] {
  const lines = linesOf(hook, body);
  if (!lines.length) return [];
  const takes = takesOf(body);
  const mk = (who: Who, say: string, how: string, ready = ''): Scene => ({ id: uid(), who, say, how, secs: say ? speakTime(say) : 3, ...(ready ? { ready } : {}) });
  if (takes.length >= 2) return share(lines, takes).map((l, i) => mk(takes[i].who, l.join(' '), takes[i].text, takes[i].name));
  // Sin TOMAS: abres tú, las ideas van animadas, vuelves cada tres y el cierre va animado.
  return lines.map((l, i) => {
    const last = i === lines.length - 1;
    const me = i === 0 || (last ? !CLOSE.test(l) : i % 3 === 0 && i < lines.length - 2);
    return mk(me ? 'tu' : 'anim', l, me ? (i === 0 ? 'A cámara, sin saludar.' : last ? 'A cámara, para cerrar.' : 'A cámara, como si le contaras a una amiga.') : 'Animación con tu voz encima.');
  });
}

// ---------- Animaciones ----------
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const trim = (s: string) => s.replace(/^[\s,;:.…]+|[\s,;:.…]+$/g, '');
/** «El menú, los precios y lo que hay» o «Alma busca. Maya escribe. Cleo diseña.» → puntos que entran uno por uno. */
export function itemsOf(say: string): { head: string; items: string[] } | null {
  const ss = sentences(say);
  const tidy = (xs: string[]) => xs.map(trim).filter(Boolean).map((x) => cap(x.replace(/^(y|and|o|or)\s+/i, '')));
  const ok = (xs: string[]) => xs.length >= 3 && xs.length <= 6 && xs.every((x) => x.length <= 30 && words(x) <= 5);
  const run = tidy(ss);
  if (ok(run)) return { head: '', items: run.slice(0, 5) };
  // Solo listas de verdad («logo, menú y página»): una frase con comas no se corta en pedazos.
  for (const [i, x] of ss.entries()) {
    const m = /^(.{3,60}?):\s*(.+)$/.exec(x);
    const segs = trim(m ? m[2] : x).split(/,\s*/);
    if (/^(si|para|cuando|como|aunque|porque|mientras|despu[eé]s|antes|pero|if|when|for|as|while|because|but)\b/i.test(segs[0])) continue;
    const k = segs.findIndex((y, j) => j > 0 && /(^|\s)(y|e|and)\s+\S/i.test(y));
    if (k < 1) continue;
    const raw = [...segs.slice(0, k), ...segs[k].split(/(?:^|\s+)(?:y|e|and)\s+/i)].map(trim).filter(Boolean);
    let head = m ? trim(m[1]) : trim(ss[i - 1] ?? '').slice(0, 60);
    // «Le hice logo, menú y página» → «Le hice» arriba y los tres puntos debajo.
    const w = raw[0].split(' ');
    if (!m && w.length > 1 && raw.slice(1).every((y) => words(y) === 1)) {
      head = w.slice(0, -1).join(' ');
      raw[0] = w[w.length - 1];
    }
    const xs = tidy(raw);
    if (ok(xs)) return { head, items: xs.slice(0, 5) };
  }
  return null;
}
const HITS = [{ in: 'stamp', loop: 'float' }, { in: 'pop', loop: 'jelly' }, { in: 'drop', loop: 'float' }, { in: 'stop' }, { in: 'zoom', loop: 'beat' }] as const;

/** Una animación 9:16, en uno o varios golpes. `n` alterna el diseño y la foto para que dos seguidos no se parezcan. */
export function animSlides(b: Brand, say: string, n: number, frames: string[], end: boolean): Slide[] {
  const frame = frames.length ? frames[n % frames.length] : '';
  const truck = b.look === 'truck';
  const list = end ? null : itemsOf(say);
  const secs = Math.min(15, Math.max(3, Math.ceil(speakTime(say) + 0.5)));
  let s: Slide;
  if (list) {
    s = newSlide(b);
    s.bg = frame ? { ...photoBg(frame, b), dim: 62, move: 'in' } : { ...s.bg, kind: truck ? 'color' : 'grad', color: truck ? b.ink : b.bg };
    const on = Boolean(frame) || truck;
    const step = Math.min(12, 52 / list.items.length);
    const top = 50 - (step * (list.items.length - 1)) / 2 + (list.head ? 5 : 0);
    const layers: Layer[] = list.head ? [brandText(b, 'title', list.head, { y: top - step - 7, size: list.head.length > 30 ? 7.5 : 10, wrap: 82, align: 'center' }, on)] : [];
    const tones = on ? ['#FFD35C', '#FFF6E9', truck ? '#FF8A78' : b.bg2] : [b.accent, b.ink];
    list.items.forEach((x, i) => {
      const cur = i % 2 === 1;
      const size = Math.min(cur ? 15 : 13.5, 185 / Math.max(6, x.length));
      layers.push(brandText(b, cur ? 'label' : 'title', x, { y: top + i * step, size, wrap: 84, align: 'center', font: cur ? 'instrument' : b.titleFont, upper: !cur && b.upper, color: tones[i % tones.length], bg: 'none', shadow: on, rot: cur ? 2 : -2, z: 21 + i }));
    });
    s.layers = layers;
    const each = Math.max(0.45, (secs - 1.8) / list.items.length);
    s = { ...s, layers: s.layers.map((l, k): Layer => { const i = k - (list.head ? 1 : 0); return { ...l, fx: i < 0 ? { in: 'up', at: 0.05 } : { ...HITS[i % HITS.length], at: Math.round((0.35 + i * each) * 100) / 100 } } as Layer; }) };
  } else return kineticSlides(b, say, n, frames, secs, end);
  return [{ ...s, secs, script: say }];
}

/** De dónde sale la foto de una toma: `photos`, las que van con lo que dice; `need`, lo que falta para hacerla. */
export type Look1 = (x: Scene) => { photos: string[]; need: Need | null };
/** Las diapositivas de las tomas animadas. Las que ya tenían la suya no cambian. La que espera una foto de Dailin no se hace todavía. */
export function clipsFor(scenes: Scene[], b: Brand, look: Look1, had?: Doc): { scenes: Scene[]; doc: Doc | undefined } {
  const old = new Map((had?.slides ?? []).map((s) => [s.id, s]));
  const slides: Slide[] = [];
  let n = 0;
  const out = scenes.map((x, i): Scene => {
    if (x.who !== 'anim') return x.more || x.need ? { ...x, more: undefined, need: undefined } : x;
    const { photos, need } = x.pic || x.plain ? { photos: x.pic ? [x.pic] : [], need: null } : look(x);
    const kept = [x.slide, ...(x.more ?? [])].map((id) => (id ? old.get(id) : undefined)).filter((y) => y !== undefined);
    if (need && !kept.length) return { ...x, slide: undefined, more: undefined, need };
    const mine = kept.length ? kept : animSlides(b, x.say || x.how, n, photos, i === scenes.length - 1 && CLOSE.test(x.say));
    n += mine.length;
    slides.push(...mine);
    const [one, ...more] = mine.map((y) => y.id);
    return { ...x, slide: one, more: more.length ? more : undefined, need: undefined };
  });
  return { scenes: out, doc: slides.length ? { size: '916', slides, cur: 0, touched: had?.touched } : undefined };
}
/** Cómo se reconoce en la Biblioteca la animación de una toma. */
export const animNote = (title: string, n: number) => `Animación: ${title} #${n}`;
export const isAnimNote = (notes: string | null | undefined) => /^Animación:/.test(notes ?? '');
export const isAnimName = (name: string | null | undefined) => /^Toma \d+ - Animaci[oó]n/.test(name ?? '');

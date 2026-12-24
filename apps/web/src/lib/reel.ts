/** Un guion convertido en reel, toma por toma: cuándo sales tú, qué grabas sin salir y qué animaciones se hacen solas.
 *  Reglas fijas sobre tu guion y tus TOMAS, sin IA ni costo. Las animaciones son diapositivas 9:16: se editan en el lienzo. */
import { kitOf } from './estudio';
import { SIZES, animate, brandText, newSlide, photoBg, type Brand, type Doc, type Layer, type ShapeL, type Slide } from './design';
import { parseScript, spokenText } from './scriptSections';
import { recCover, recEnd, recPoint } from './recortes';
import { truckCover, truckEnd, truckPoint } from './truck';
import { uid } from './mediastore';

export type Who = 'tu' | 'anim' | 'toma';
/** `say`: lo que se oye. `how`: qué grabar o qué enseña. `ready`: nombre de una animación que ya existe. `slide`: su diapositiva. */
export type Scene = { id: string; who: Who; say: string; how: string; secs: number; ready?: string; slide?: string };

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
const inkOn = (h: string) => { const [x, y, z] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); return x * 0.3 + y * 0.59 + z * 0.11 < 140 ? '#FFFFFF' : '#17131C'; };
const rect = (color: string, at: Partial<ShapeL>): ShapeL => ({ id: uid(), type: 'shape', kind: 'rect', color, x: 50, y: 50, w: 80, r: 0.16, rot: 0, opacity: 1, stroke: 0, ...at });

/** Una animación 9:16. `n` alterna el diseño para que dos seguidas no se parezcan. */
export function animSlide(b: Brand, say: string, n: number, frame: string, end: boolean): Slide {
  const { w: W, h: H } = SIZES['916'];
  const truck = b.look === 'truck';
  const list = end ? null : itemsOf(say);
  const secs = Math.min(15, Math.max(3, Math.ceil(speakTime(say) + 0.5)));
  const text = trim(say);
  let s: Slide;
  if (list) {
    s = newSlide(b);
    s.bg = frame ? { ...photoBg(frame, b), dim: 62, move: 'in' } : { ...s.bg, kind: truck ? 'color' : 'grad', color: truck ? b.ink : b.bg };
    const on = Boolean(frame) || truck;
    const step = Math.min(12, 52 / list.items.length);
    const top = 50 - (step * (list.items.length - 1)) / 2 + (list.head ? 5 : 0);
    const layers: Layer[] = list.head ? [brandText(b, 'title', list.head, { y: top - step - 7, size: list.head.length > 30 ? 7.5 : 10, wrap: 82, align: 'center' }, on)] : [];
    list.items.forEach((x, i) => {
      layers.push(rect(i % 2 && !on ? b.accent : '#FFFFFF', { y: top + i * step, w: 80, r: (((step - 2) / 100) * H) / (W * 0.8), rot: i % 2 ? 0.8 : -0.8, shadow: true, z: 20 + i * 2 }));
      layers.push(brandText(b, 'body', x, { y: top + i * step, size: x.length > 20 ? 5.4 : 6.6, wrap: 74, color: i % 2 && !on ? inkOn(b.accent) : '#17131C', bg: 'none', shadow: false, rot: i % 2 ? 0.8 : -0.8, z: 21 + i * 2 }));
    });
    s.layers = layers;
    const each = Math.max(0.45, (secs - 1.8) / list.items.length);
    s = { ...s, layers: s.layers.map((l, k): Layer => { const i = Math.floor((k - (list.head ? 1 : 0)) / 2); return { ...l, fx: i < 0 ? { in: 'pop', at: 0.1 } : { in: i % 2 ? 'right' : 'left', at: Math.round((0.35 + i * each) * 100) / 100 } } as Layer; }) };
  } else {
    if (truck) s = end ? truckEnd(b, text, '916') : frame && n % 2 === 0 ? truckCover(b, text, '', frame, '916') : truckPoint(b, n % 3 === 0 ? 2 : n % 3, 0, text, frame, '916');
    else if (kitOf(b.look)) s = end ? kitOf(b.look)!.end(b, text, '916') : kitOf(b.look)!.point(b, n, 1, text, frame, '916');
    else if (b.look === 'recortes') s = end ? recEnd(b, text, '916') : text.length < 70 ? recCover(b, text, '', frame && n % 2 === 0 ? frame : '', '916') : recPoint(b, n, n + 1, text, frame, '916');
    else {
      s = newSlide(b);
      const ss = sentences(text);
      const head = trim(ss[0] ?? text);
      const rest = ss.slice(1).join(' ');
      const on = Boolean(frame);
      s.bg = on ? { ...photoBg(frame, b), dim: 45, move: n % 2 ? 'out' : 'in' } : { ...s.bg, kind: n % 2 || end ? 'grad' : 'color' };
      const size = head.length > 70 ? 7.6 : head.length > 40 ? 9 : 12;
      s.layers = [
        brandText(b, 'title', head, { y: rest ? 41 : 48, size, wrap: 84 }, on),
        ...(rest ? [brandText(b, 'body', rest, { y: 62, size: rest.length > 80 ? 4.8 : 5.6, wrap: 80 }, on)] : []),
        ...(end ? [brandText(b, 'handle', b.handle, { y: 66, size: 4.4 }, on)] : [])
      ];
      // Sin foto, dos formas de tu color para que no quede vacía.
      if (!on) s.layers.push(rect(b.accent, { kind: n % 2 ? 'burst' : 'circle', r: 1, w: 34, x: n % 2 ? 84 : 14, y: 13, opacity: 0.9, z: 1 }), rect(b.accent, { kind: 'underline', r: 0.12, w: 46, y: rest || end ? 77 : 66, stroke: 1, z: 2 }));
    }
    // Los números de página y los textos vacíos son de carrusel: aquí sobran.
    s.layers = s.layers.filter((l) => l.type !== 'text' || (l.text.trim() && !/^\d+( de \d+)?$/.test(l.text.trim()) && !(l.role === 'deco' && flat(l.text) === flat(text))));
    s = animate(s, 'capcut', W, H, () => undefined);
    // Lo que va de borde a borde (toldo, cuadritos) está desde el primer cuadro.
    s.layers = s.layers.map((l) => (l.type === 'shape' && l.w >= 95 ? { ...l, fx: undefined } : l));
  }
  return { ...s, secs, script: say };
}

/** Las diapositivas de las tomas animadas. Las que ya tenían la suya no cambian. */
export function clipsFor(scenes: Scene[], b: Brand, frames: string[], had?: Doc): { scenes: Scene[]; doc: Doc | undefined } {
  const old = new Map((had?.slides ?? []).map((s) => [s.id, s]));
  const slides: Slide[] = [];
  let n = 0;
  const out = scenes.map((x, i): Scene => {
    if (x.who !== 'anim') return x;
    const kept = x.slide ? old.get(x.slide) : undefined;
    const s = kept ?? animSlide(b, x.say || x.how, n, frames.length ? frames[(n + 4) % frames.length] : '', i === scenes.length - 1 && CLOSE.test(x.say));
    n++;
    slides.push(s);
    return { ...x, slide: s.id };
  });
  return { scenes: out, doc: slides.length ? { size: '916', slides, cur: 0, touched: had?.touched } : undefined };
}
/** Cómo se reconoce en la Biblioteca la animación de una toma. */
export const animNote = (title: string, n: number) => `Animación: ${title} #${n}`;
export const isAnimNote = (notes: string | null | undefined) => /^Animación:/.test(notes ?? '');
export const isAnimName = (name: string | null | undefined) => /^Toma \d+ - Animaci[oó]n/.test(name ?? '');

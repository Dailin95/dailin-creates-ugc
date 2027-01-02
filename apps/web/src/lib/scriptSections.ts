import { SALE } from './edicion';
import type { Look } from './design';

export type ScriptSection = { label: string; text: string };

const HEAD = /^(GUION|PREPARACIÓN|TOMAS|EDICIÓN|VOZ|POST|CARRUSEL)\s*(\(.*\))?:?\s*$/;
const NICE: Record<string, string> = { GUION: 'Guion', 'PREPARACIÓN': 'Preparación', TOMAS: 'Tomas', 'EDICIÓN': 'Edición', VOZ: 'Tono', POST: 'Post', CARRUSEL: 'Carrusel' };

// Separa un guion en secciones (GUION, PREPARACIÓN, TOMAS, EDICIÓN, VOZ, POST, CARRUSEL). Un guion sin esos encabezados
// (por ejemplo, uno pasado desde Publicaciones) devuelve cero secciones y se muestra tal cual.
export function parseScript(body: string): { producto: string | null; sections: ScriptSection[] } {
  const sections: ScriptSection[] = [];
  let producto: string | null = null;
  let cur: { label: string; lines: string[] } | null = null;
  const flush = () => {
    if (cur) {
      const text = cur.lines.join('\n').trim();
      if (text) sections.push({ label: cur.label, text });
    }
  };
  for (const raw of body.split('\n')) {
    const line = raw.trimEnd();
    const m = HEAD.exec(line.trim());
    if (m) {
      flush();
      cur = { label: NICE[m[1]] ?? m[1], lines: [] };
    } else if (!cur && /^Producto:/i.test(line.trim())) {
      producto = line.trim().replace(/^Producto:\s*/i, '');
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  flush();
  return { producto, sections };
}

export type Scene = { time: string; label: string; text: string; say: boolean };
/** Guiones escritos por segundos: «0–2 s · GANCHO: …». Los que empiezan con TOMA dicen qué grabar; los demás, qué decir. */
export function scenesOf(body: string): Scene[] {
  return body.split('\n').flatMap((l) => {
    const m = /^(\d+\s*[–-]\s*\d+)\s*s\s*·\s*([^:]{2,80}):\s*(.+)$/.exec(l.trim());
    return m ? [{ time: m[1].replace(/\s/g, ''), label: m[2].trim(), text: m[3].trim(), say: !/^TOMA/i.test(m[2]) }] : [];
  });
}

// Solo lo que se dice en voz alta, para el teleprompter.
export function spokenText(body: string): string {
  const sc = scenesOf(body);
  if (sc.length > 1) return sc.filter((x) => x.say).map((x) => x.text).join('\n\n');
  const g = parseScript(body).sections.find((s) => s.label === 'Guion');
  return g ? g.text : body;
}

export type Tone = { from: string; how: string };
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9$]+/g, ' ').trim();
/** Cómo decir cada parte (sección VOZ): «principio de la frase → tono». Nunca se lee ni sale en los subtítulos. */
export function tonesOf(body: string): Tone[] {
  const t = parseScript(body).sections.find((s) => s.label === 'Tono')?.text ?? '';
  return t.split('\n').flatMap((l) => {
    const m = /^(.+?)\s*→\s*(.+)$/.exec(l.trim());
    return m && plain(m[1]) ? [{ from: plain(m[1]), how: m[2].trim() }] : [];
  });
}
/** Cada línea con su tono. Van en orden, así dos frases que empiezan igual no se confunden; si la frase cambió, su tono no sale. */
export function withTones(text: string, tones: Tone[]): { line: string; how: string | null }[] {
  let next = 0;
  return text.split('\n').map((line) => {
    const l = plain(line);
    const i = l ? tones.findIndex((t, k) => k >= next && (l === t.from || l.startsWith(`${t.from} `))) : -1;
    if (i < 0) return { line, how: null };
    next = i + 1;
    return { line, how: tones[i].how };
  });
}

export type Shot = { at: number; what: string };
/** El post y el carrusel de un video: hablan del mismo tema, pero cuentan otra cosa. No repiten el guion. */
export type Side = { post: string; postCaption: string; carousel: string[]; carouselCaption: string; /** Las fotos reales que hacen falta («Foto: …» en el guion). `at`: lámina, desde 0; -1 es el post. */ shots?: Shot[]; /** La plantilla que pide el guion. */ look?: Look; /** «Historia de color»: solo fotos, sin letras. */ color?: boolean };
/** La portada de una historia de color lleva nueve fotos: las que van en grande y las que faltan para llegar a nueve. */
const NINE = 9;
const LOOK_NAMES: [RegExp, Look][] = [...(SALE ? [] : [[/feed ?concept/i, 'feed'] as [RegExp, Look]]), [/limpio/i, 'limpio'], [/rosa ?pop/i, 'pop'], [/food ?truck/i, 'truck'], [/recortes/i, 'recortes'], [/cursiva/i, 'cursiva'], [/iphone|pantalla/i, 'pantalla'], [/marcador/i, 'marcador'], [/degradado/i, 'degradado'], [/gu[ií]a/i, 'guia']];
const lookNamed = (t: string) => LOOK_NAMES.find(([r]) => r.test(t))?.[1];
/** Portada y cierre incluidos. */
export const MAX_SLIDES = 5;
/** Más de 5 láminas: se quedan la portada, las primeras y el cierre. */
export const capSlides = <T,>(x: T[]): T[] => (x.length <= MAX_SLIDES ? x : [...x.slice(0, MAX_SLIDES - 1), x[x.length - 1]]);
/** Lee las secciones POST y CARRUSEL (una línea en blanco entre láminas; «Caption:» al final de cada una). */
export function sideOf(body: string): Side | undefined {
  const { sections } = parseScript(body);
  const cut = (label: string) => {
    const t = sections.find((s) => s.label === label)?.text ?? '';
    const i = t.search(/^Caption:/im);
    return i < 0 ? { text: t.trim(), caption: '' } : { text: t.slice(0, i).trim(), caption: t.slice(i).replace(/^Caption:\s*/i, '').trim() };
  };
  const p = cut('Post');
  // «Foto: …» dice qué foto va ahí; nunca sale como texto.
  const shots: Shot[] = [];
  const take = (t: string, at: number) => t.split('\n').filter((l) => {
    const m = /^Foto:\s*(.+)$/i.exec(l.trim());
    if (m) shots.push({ at, what: m[1].trim() });
    return !m;
  }).join('\n').trim();
  p.text = take(p.text, -1);
  const c = cut('Carrusel');
  // «Estilo: Food truck» en la primera línea del carrusel escoge su plantilla.
  const st = /^Estilo:\s*(.+)$/im.exec(c.text);
  const look = st ? lookNamed(st[1]) : undefined;
  const color = Boolean(st && /historia de color/i.test(st[1]));
  if (st) c.text = c.text.replace(st[0], '').trim();
  if (color) {
    const big = c.text.split(/\n\s*\n/).map((x) => /^Foto:\s*(.+)$/im.exec(x)?.[1].trim() ?? '').filter((x) => x && !/^portada\b/i.test(x)).slice(0, MAX_SLIDES - 1);
    shots.push(...big.map((what, i) => ({ at: i + 1, what })), ...Array.from({ length: NINE - big.length }, (_, i) => ({ at: 0, what: `Foto ${big.length + i + 1} de las nueve` })));
    return { post: p.text, postCaption: p.caption, carousel: [], carouselCaption: c.caption, shots, color };
  }
  const carousel = capSlides(c.text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)).map(take).filter(Boolean);
  if (!p.text && carousel.length < 3) return undefined;
  return { post: p.text, postCaption: p.caption, carousel: carousel.length < 3 ? [] : carousel, carouselCaption: c.caption, ...(shots.length ? { shots } : {}), ...(look ? { look } : {}) };
}

export const SCRIPT_TEMPLATE = `GUION


TOMAS
1.
2.
3.

EDICIÓN

POST

CARRUSEL
`;

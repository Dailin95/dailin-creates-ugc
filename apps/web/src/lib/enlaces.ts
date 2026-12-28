import { SALE } from './edicion';
import type { Two } from './site';

/** Un botón del centro de links. `url`: dirección completa, o «/…» si es una página de este sitio. */
export type LinkItem = { id: string; es: string; en: string; noteEs: string; noteEn: string; url: string; /** Botón grande de arriba; los demás van en la lista. */ big: boolean; hidden: boolean };
export const PARTS = { videos: 'Mis videos', serie: SALE ? 'Mi serie' : 'The UGC Delusion', demos: 'Demos web', redes: 'Instagram y TikTok' } as const;
export type Part = keyof typeof PARTS;
export type LinkPage = { hi: Two; title: Two; /** Remate del título, resaltado en rosa. */ mark: Two; text: Two; items: LinkItem[]; hide: Part[] };

const item = (id: string, url: string, es: string, en: string, big = false): LinkItem => ({ id, url, es, en, noteEs: '', noteEn: '', big, hidden: false });
/** Los botones con estos id salen solo si lo que abren está a la vista (media kit publicado, paquetes, correo). */
export const DEFAULT_PAGE: LinkPage = {
  hi: SALE ? { es: 'Hola.', en: 'Hi.' } : { es: 'Hola, soy Dailin.', en: "Hi, I'm Dailin." },
  title: { es: 'Aquí está', en: "Here's" },
  mark: { es: 'todo lo mío.', en: 'everything I do.' },
  text: { es: '', en: '' },
  items: [
    item('portafolio', '/', 'Mira mi trabajo', 'See my work', true),
    item('trabajar', '/#contacto', 'Trabaja conmigo', 'Work with me', true),
    item('media-kit', '/media-kit', 'Mi media kit', 'My media kit'),
    item('paquetes', '/#servicios', 'Paquetes y precios', 'Packages & pricing'),
    item('correo', 'mailto:', 'Escríbeme un correo', 'Send me an email')
  ],
  hide: []
};
/** Los que trae la página: se ocultan, no se quitan. */
export const FIXED = DEFAULT_PAGE.items.map((l) => l.id);
export const newLink = (): LinkItem => ({ ...item(Math.random().toString(36).slice(2, 10), '', '', '') });

const str = (v: unknown, max = 200): string => (typeof v === 'string' ? v.slice(0, max) : '');
const two = (v: unknown, d: Two): Two => (v && typeof v === 'object' ? { es: str((v as Two).es), en: str((v as Two).en) } : d);
export function readPage(v: unknown): LinkPage {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const D = DEFAULT_PAGE;
  return {
    hi: two(o.hi, D.hi), title: two(o.title, D.title), mark: two(o.mark, D.mark), text: two(o.text, D.text),
    items: Array.isArray(o.items)
      ? o.items.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').slice(0, 40).map((x, i) => ({ id: str(x.id) || `l${i}`, es: str(x.es), en: str(x.en), noteEs: str(x.noteEs), noteEn: str(x.noteEn), url: str(x.url, 1000), big: x.big === true, hidden: x.hidden === true }))
      : D.items,
    hide: Array.isArray(o.hide) ? o.hide.filter((x): x is Part => typeof x === 'string' && x in PARTS) : []
  };
}
/** Texto en su idioma; si falta, el otro. */
export const say = (t: Two, lang: 'es' | 'en'): string => (lang === 'en' ? t.en || t.es : t.es || t.en).trim();

/** Solo https, páginas de este sitio y el correo. Lo demás no sale. Sin «https://» se completa. */
export function linkUrl(raw: string): string {
  const u = raw.trim();
  if (/^\/(?![/\\])/.test(u)) return u;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(u)) return u;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(u)) return `mailto:${u}`;
  try {
    const x = new URL(/^[a-z][a-z\d+.-]*:/i.test(u) ? u : `https://${u}`);
    return x.protocol === 'https:' && x.hostname.includes('.') ? x.href : '';
  } catch {
    return '';
  }
}

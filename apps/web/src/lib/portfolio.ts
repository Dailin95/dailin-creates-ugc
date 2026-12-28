import { SALE } from './edicion';
import type { Pack } from './packs';
import { supabase } from './supabase';
import { EMPTY_HERO, EMPTY_SITE, readHero, readSite, type HeroCfg, type SiteCfg } from './site';

export type Faq = { q: string; a: string };
/** Proyecto web: se abre en su propia dirección, en otra pestaña. `type` = categoría. `ai` = las imágenes son de IA (muestra el aviso). `hidden` = guardado, pero no sale al público. */
export type Project = { name: string; type: string; type_en: string; text: string; text_en: string; url: string; cover: string; button: string; ai: boolean; hidden: boolean };
export type { Pack } from './packs';
export { packagesToText, textToPackages } from './packs';
export type Content = {
  kicker: string;
  portrait: string;
  /** Foto de «Sobre mí» en Storage. Vacío = la foto incluida en el sitio (public/sobre-mi.jpg). */
  about_photo: string;
  specialties: string[];
  formats: string[];
  services: string[];
  packages: Pack[];
  projects: Project[];
  process: string[];
  faq: Faq[];
  en: ContentEn;
  hero: HeroCfg;
  site: SiteCfg;
};
/** Versión en inglés de los textos del portafolio. Lo vacío cae al español. */
export type ContentEn = {
  headline: string;
  bio: string;
  kicker: string;
  specialties: string[];
  formats: string[];
  services: string[];
  packages: Pack[];
  process: string[];
  faq: Faq[];
};
export const EMPTY_EN: ContentEn = { headline: '', bio: '', kicker: '', specialties: [], formats: [], services: [], packages: [], process: [], faq: [] };
export type Socials = { instagram?: string; tiktok?: string };

export const EMPTY_CONTENT: Content = { kicker: '', portrait: '', about_photo: '', specialties: [], formats: [], services: [], packages: [], projects: [], process: [], faq: [], en: EMPTY_EN, hero: EMPTY_HERO, site: EMPTY_SITE };

export const lines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean);

const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const packs = (v: unknown): Pack[] =>
  Array.isArray(v) ? v.filter((x): x is Pack => !!x && typeof (x as Pack).name === 'string').map((x) => ({ name: x.name, text: typeof x.text === 'string' ? x.text : '', ...(typeof x.price === 'string' && x.price ? { price: x.price } : {}) })) : [];
const faqs = (v: unknown): Faq[] =>
  Array.isArray(v) ? v.filter((x): x is Faq => !!x && typeof (x as Faq).q === 'string' && typeof (x as Faq).a === 'string').map((x) => ({ q: x.q, a: x.a })) : [];

/** Solo enlaces https: lo demás no se muestra. */
export const readProjects = (v: unknown): Project[] =>
  (Array.isArray(v) ? v : [])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ name: str(x.name), type: str(x.type), type_en: str(x.type_en), text: str(x.text), text_en: str(x.text_en), url: str(x.url), cover: str(x.cover), button: str(x.button), ai: x.ai === true, hidden: x.hidden === true }));
export const webUrl = (u: string): string => {
  try {
    const x = new URL(u.trim());
    return x.protocol === 'https:' ? x.href : '';
  } catch {
    return '';
  }
};

function readEn(v: unknown): ContentEn {
  if (!v || typeof v !== 'object') return { ...EMPTY_EN };
  const o = v as Record<string, unknown>;
  return { headline: str(o.headline), bio: str(o.bio), kicker: str(o.kicker), specialties: strs(o.specialties), formats: strs(o.formats), services: strs(o.services), packages: packs(o.packages), process: strs(o.process), faq: faqs(o.faq) };
}

export function readContent(sections: unknown): Content {
  const out: Content = { ...EMPTY_CONTENT, en: { ...EMPTY_EN } };
  if (!Array.isArray(sections)) return out;
  for (const raw of sections) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as { type?: string; items?: unknown };
    if (!Array.isArray(s.items)) continue;
    switch (s.type) {
      case 'kicker':
      case 'portrait':
      case 'about_photo':
        out[s.type] = strs(s.items)[0] ?? '';
        break;
      case 'specialties':
      case 'formats':
      case 'services':
      case 'process':
        out[s.type] = strs(s.items);
        break;
      case 'packages':
        out.packages = packs(s.items);
        break;
      case 'projects':
        out.projects = readProjects(s.items);
        break;
      case 'faq':
        out.faq = faqs(s.items);
        break;
      case 'en':
        out.en = readEn(s.items[0]);
        break;
      case 'hero':
        out.hero = readHero(s.items[0]);
        break;
      case 'site':
        out.site = readSite(s.items[0]);
        break;
    }
  }
  return out;
}

export const writeContent = (c: Content): unknown[] => [
  { type: 'kicker', items: c.kicker ? [c.kicker] : [] },
  { type: 'portrait', items: c.portrait ? [c.portrait] : [] },
  { type: 'about_photo', items: c.about_photo ? [c.about_photo] : [] },
  { type: 'specialties', items: c.specialties },
  { type: 'formats', items: c.formats },
  { type: 'services', items: c.services },
  { type: 'packages', items: c.packages },
  { type: 'projects', items: c.projects },
  { type: 'process', items: c.process },
  { type: 'faq', items: c.faq },
  { type: 'en', items: [c.en] },
  { type: 'hero', items: [c.hero] },
  { type: 'site', items: [c.site] }
];

/** Textos en el idioma pedido: en inglés usa lo escrito en inglés y, si falta, el español. */
export function localize(c: Content, headline: string | null, bio: string | null, lang: 'es' | 'en') {
  if (lang === 'es') return { ...c, headline: headline ?? '', bio: bio ?? '' };
  const pick = <T,>(en: T[], es: T[]) => (en.length ? en : es);
  return {
    ...c,
    kicker: c.en.kicker || c.kicker,
    headline: c.en.headline || headline || '',
    bio: c.en.bio || bio || '',
    specialties: pick(c.en.specialties, c.specialties),
    formats: pick(c.en.formats, c.formats),
    services: pick(c.en.services, c.services),
    packages: pick(c.en.packages, c.packages),
    process: pick(c.en.process, c.process),
    faq: pick(c.en.faq, c.faq)
  };
}

export const faqToText = (f: Faq[]): string => f.map((x) => `${x.q}\n${x.a}`).join('\n\n');

export function textToFaq(t: string): Faq[] {
  return t
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length >= 2)
    .map((b) => ({ q: b[0], a: b.slice(1).join(' ') }));
}

export const handle = (s: string | undefined): string =>
  (s ?? '').trim().replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\/@?/i, '').replace(/^@/, '').replace(/\/.*$/, '');

/** Descripción que marca una pieza como hecha con IA (el portafolio la muestra traducida). */
export const AI_TAG = 'Concepto con IA';
/** Concepto con IA donde sale un producto de una marca real: el aviso dice que la marca no participó. */
export const AI_BRAND_TAG = 'Concepto con IA, sin afiliación con la marca';
export const isAi = (d: string | null): boolean => d === AI_TAG || d === AI_BRAND_TAG;
/** Video hecho con productos propios, sin pago de la marca. */
export const OWN_TAG = 'Muestra propia, no pagada';
/** Las áreas del trabajo. Se deducen de lo que ya tiene cada pieza: tipo, categoría y si está hecha con IA. */
export type Area = 'ugc' | 'tech' | 'campaigns' | 'ai';
export const AREA_NAME: Record<Area, string> = { ugc: 'UGC Content', tech: 'Tech UGC', campaigns: 'Creative Campaigns', ai: 'AI Content Creation' };
export const VIDEO_CATS = ['Skincare y belleza', 'Perfumes', 'Estilo de vida', 'Tech y apps'];
export function areaOf(i: { media_kind: 'video' | 'image' | null; category: string | null; description: string | null }): Area {
  if (i.media_kind === 'video') return isAi(i.description) ? 'ai' : /tech|app/i.test(i.category ?? '') ? 'tech' : 'ugc';
  return /^serie/i.test(i.category ?? '') ? 'ai' : 'campaigns';
}
type Titled = { title: string; media_kind: 'video' | 'image' | null };
/** Las fotos se titulan «Colección — toma». Sin guion largo, la foto queda suelta. */
export const collectionOf = (i: Titled): string => (i.media_kind === 'image' && i.title.includes(' — ') ? i.title.split(' — ')[0].trim() : '');
export const shotOf = (i: Titled): string => (collectionOf(i) ? i.title.split(' — ').slice(1).join(' — ').trim() : i.title);
export const titleOf = (collection: string, shot: string): string => {
  const s = shot.replace(/\s+—\s+/g, ' - ').trim() || 'Foto';
  return collection ? `${collection} — ${s}` : s;
};

/** Foto de «Sobre mí»: la subida desde el editor o la incluida en el sitio. */
export const aboutPhotoUrl = (path: string): string => (path ? mediaUrl(path) : SALE ? '' : `${import.meta.env.BASE_URL}sobre-mi.jpg`);

/** «site/…» = archivo incluido en el sitio (public/); lo demás vive en Storage. */
export const mediaUrl = (path: string): string => path.startsWith('site/') ? `${import.meta.env.BASE_URL}${path.slice(5)}` : supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl;

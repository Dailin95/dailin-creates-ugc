import { supabase } from './supabase';

export type Faq = { q: string; a: string };
export type Pack = { name: string; text: string };
export type Content = {
  kicker: string;
  portrait: string;
  specialties: string[];
  formats: string[];
  services: string[];
  packages: Pack[];
  process: string[];
  faq: Faq[];
};
export type Socials = { instagram?: string; tiktok?: string };

export const EMPTY_CONTENT: Content = { kicker: '', portrait: '', specialties: [], formats: [], services: [], packages: [], process: [], faq: [] };

export const lines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean);

const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function readContent(sections: unknown): Content {
  const out: Content = { ...EMPTY_CONTENT };
  if (!Array.isArray(sections)) return out;
  for (const raw of sections) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as { type?: string; items?: unknown };
    if (!Array.isArray(s.items)) continue;
    switch (s.type) {
      case 'kicker':
      case 'portrait':
        out[s.type] = strs(s.items)[0] ?? '';
        break;
      case 'specialties':
      case 'formats':
      case 'services':
      case 'process':
        out[s.type] = strs(s.items);
        break;
      case 'packages':
        out.packages = s.items
          .filter((x): x is Pack => !!x && typeof (x as Pack).name === 'string')
          .map((x) => ({ name: x.name, text: typeof x.text === 'string' ? x.text : '' }));
        break;
      case 'faq':
        out.faq = s.items
          .filter((x): x is Faq => !!x && typeof (x as Faq).q === 'string' && typeof (x as Faq).a === 'string')
          .map((x) => ({ q: x.q, a: x.a }));
        break;
    }
  }
  return out;
}

export const writeContent = (c: Content): unknown[] => [
  { type: 'kicker', items: c.kicker ? [c.kicker] : [] },
  { type: 'portrait', items: c.portrait ? [c.portrait] : [] },
  { type: 'specialties', items: c.specialties },
  { type: 'formats', items: c.formats },
  { type: 'services', items: c.services },
  { type: 'packages', items: c.packages },
  { type: 'process', items: c.process },
  { type: 'faq', items: c.faq }
];

export const faqToText = (f: Faq[]): string => f.map((x) => `${x.q}\n${x.a}`).join('\n\n');

export function textToFaq(t: string): Faq[] {
  return t
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length >= 2)
    .map((b) => ({ q: b[0], a: b.slice(1).join(' ') }));
}

export const packagesToText = (p: Pack[]): string => p.map((x) => (x.text ? `${x.name} | ${x.text}` : x.name)).join('\n');

export const textToPackages = (t: string): Pack[] =>
  lines(t).map((l) => {
    const i = l.indexOf('|');
    return i < 0 ? { name: l, text: '' } : { name: l.slice(0, i).trim(), text: l.slice(i + 1).trim() };
  });

export const handle = (s: string | undefined): string =>
  (s ?? '').trim().replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\/@?/i, '').replace(/^@/, '').replace(/\/.*$/, '');

export const mediaUrl = (path: string): string => supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl;

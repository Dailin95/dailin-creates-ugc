import { supabase } from './supabase';

export type Faq = { q: string; a: string };
export type Content = { specialties: string[]; services: string[]; faq: Faq[] };
export type Socials = { instagram?: string; tiktok?: string };

export const lines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean);

export function readContent(sections: unknown): Content {
  const out: Content = { specialties: [], services: [], faq: [] };
  if (!Array.isArray(sections)) return out;
  for (const raw of sections) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as { type?: string; items?: unknown };
    if (!Array.isArray(s.items)) continue;
    if (s.type === 'specialties' || s.type === 'services') {
      out[s.type] = s.items.filter((x): x is string => typeof x === 'string');
    } else if (s.type === 'faq') {
      out.faq = s.items
        .filter((x): x is Faq => !!x && typeof (x as Faq).q === 'string' && typeof (x as Faq).a === 'string')
        .map((x) => ({ q: x.q, a: x.a }));
    }
  }
  return out;
}

export const writeContent = (c: Content): unknown[] => [
  { type: 'specialties', items: c.specialties },
  { type: 'services', items: c.services },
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

export const handle = (s: string | undefined): string =>
  (s ?? '').trim().replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\/@?/i, '').replace(/^@/, '').replace(/\/.*$/, '');

export const mediaUrl = (path: string): string => supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl;

import { AI_BRAND_TAG, AI_TAG, OWN_TAG } from './portfolio';
import { supabase } from './supabase';

export type Lang = 'es' | 'en';
export type Kit = {
  intro: string;
  niches: string;
  services: string;
  languages: string;
  audience: string;
  rates: string;
  email: string;
  instagram: string;
  tiktok: string;
  media: string[];
};
export const EMPTY: Kit = { intro: '', niches: '', services: '', languages: '', audience: '', rates: '', email: '', instagram: '', tiktok: '', media: [] };

export const T: Record<Lang, Record<string, string>> = {
  es: { kit: 'Media kit', niches: 'Nichos', services: 'Servicios', languages: 'Idiomas', audience: 'Audiencia', rates: 'Tarifas', contact: 'Contacto', mail: 'Escríbeme' },
  en: { kit: 'Media kit', niches: 'Niches', services: 'Services', languages: 'Languages', audience: 'Audience', rates: 'Rates', contact: 'Contact', mail: 'Email me' }
};

/** Título y aviso de un video que viene del portafolio. El aviso («Muestra propia», «con IA») no se quita: sale también aquí. */
export type About = Record<string, { title: string; note: string }>;
const NOTE: Record<Lang, Record<string, string>> = {
  es: { [OWN_TAG]: OWN_TAG, [AI_TAG]: 'Concepto creado con IA', [AI_BRAND_TAG]: 'Concepto creado con IA, sin afiliación con la marca' },
  en: { [OWN_TAG]: 'Self-made sample, not sponsored', [AI_TAG]: 'AI-created concept', [AI_BRAND_TAG]: 'AI-created concept, not affiliated with the brand' }
};
type Row = { title: string; title_en: string | null; description: string | null; media_path: string };
export async function loadWorks(): Promise<Row[]> {
  const { data } = await supabase.from('portfolio_items').select('title,title_en,description,media_path').eq('is_published', true).eq('media_kind', 'video').order('sort_order');
  return ((data ?? []) as Row[]).filter((x) => x.media_path);
}
export const aboutOf = (rows: Row[], lang: Lang): About => Object.fromEntries(rows.map((r) => [r.media_path, { title: (lang === 'en' && r.title_en) || r.title, note: NOTE[lang][r.description ?? ''] ?? '' }]));
export type { Row as Work };
export const isVideo = (path: string) => /\.(mp4|mov|m4v|webm)$/i.test(path);
export const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

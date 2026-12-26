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
  es: { kit: 'Media kit', niches: 'Nichos', services: 'Servicios', languages: 'Idiomas', audience: 'Audiencia', rates: 'Tarifas', contact: 'Contacto' },
  en: { kit: 'Media kit', niches: 'Niches', services: 'Services', languages: 'Languages', audience: 'Audience', rates: 'Rates', contact: 'Contact' }
};

export const pubUrl = (path: string) => supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl;
export const isVideo = (path: string) => /\.(mp4|mov|m4v|webm)$/i.test(path);
export const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

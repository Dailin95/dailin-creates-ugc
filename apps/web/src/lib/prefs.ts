import { SALE } from './edicion';
import { supabase } from './supabase';
import { loadStyle, saveStyle, type SubStyle } from './substyle';

export type Prefs = {
  name: string;
  /** Solo en la edición que se vende: su marca y su Instagram, para firmas, documentos y diseños. */
  brand: string;
  ig: string;
  lang: 'es' | 'en';
  fmtId: string;
  fit: 'cover' | 'contain';
  reduceMotion: boolean;
  look: 'cristal' | 'sol' | 'cielo' | 'crema';
};

export const DEFAULT_PREFS: Prefs = { name: '', brand: '', ig: '', lang: 'es', fmtId: 'reels', fit: 'cover', reduceMotion: false, look: SALE ? 'cielo' : 'cristal' };
const KEY = 'dc_prefs_v1';

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    /* sin almacenamiento: valores por defecto */
  }
  return DEFAULT_PREFS;
}

export function cachePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignorar */
  }
}

export function applyMotion(p: Prefs) {
  document.documentElement.dataset.motion = p.reduceMotion ? 'reduced' : 'full';
}

/** Estilo del Centro. El portafolio público no lo usa. */
export function applyLook(p: Prefs | null) {
  if (p) document.documentElement.dataset.look = p.look;
  else delete document.documentElement.dataset.look;
}

/** Trae los ajustes guardados en la nube (tabla `settings`) y los deja también en este dispositivo. */
export async function pullPrefs(): Promise<Prefs | null> {
  const { data, error } = await supabase.from('settings').select('language,preferences').maybeSingle();
  if (error || !data) return null;
  const pr = (data.preferences ?? {}) as Partial<Prefs> & { sub?: SubStyle };
  const merged: Prefs = { ...DEFAULT_PREFS, ...pr, lang: data.language === 'en' ? 'en' : 'es' };
  delete (merged as Partial<Prefs> & { sub?: SubStyle }).sub;
  cachePrefs(merged);
  if (pr.sub) saveStyle({ ...loadStyle(), ...pr.sub });
  return merged;
}

export async function pushPrefs(p: Prefs, sub: SubStyle): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  const id = u.user?.id;
  if (!id) return 'No hay sesión iniciada.';
  const { error } = await supabase
    .from('settings')
    .upsert({ owner_id: id, language: p.lang, preferences: { name: p.name, ...(SALE ? { brand: p.brand, ig: p.ig } : {}), fmtId: p.fmtId, fit: p.fit, reduceMotion: p.reduceMotion, look: p.look, sub } }, { onConflict: 'owner_id' });
  if (error) return error.message;
  cachePrefs(p);
  saveStyle(sub);
  return null;
}

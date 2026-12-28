import { SALE, VITRINA } from './edicion';

/** De quién es este Centro. En la edición que se vende sale de Ajustes de cada una; en su página pública, de su portafolio. */
export type Me = { first: string; brand: string; handle: string };
let shown = '';
/** Página pública: el nombre que ella publicó. */
export const showAs = (name: string) => { shown = name.trim(); };
export function me(): Me {
  if (!SALE) return { first: 'Dailin', brand: 'Dailin Creates UGC', handle: '@dailincreatesugc' };
  if (VITRINA) return { first: shown.split(' ')[0], brand: shown || 'Portafolio', handle: '' };
  let p: { name?: string; brand?: string; ig?: string } = {};
  try { p = JSON.parse(localStorage.getItem('dc_prefs_v1') ?? '{}') as typeof p; } catch { /* sin almacenamiento */ }
  const first = (p.name ?? '').trim();
  const ig = (p.ig ?? '').trim().replace(/^@/, '');
  return { first, brand: (p.brand ?? '').trim() || first || 'Mi marca', handle: ig ? `@${ig}` : '' };
}
/** Firma de un correo: su nombre y su marca, sin repetir. */
export const sign = () => { const m = me(); return [...new Set([m.first, m.brand])].filter(Boolean).join('\n'); };

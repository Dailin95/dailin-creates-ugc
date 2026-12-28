/** El rebrand del 28 de diciembre de 2026: cada nicho tiene su papel de color, y un post usa uno solo. Reglas fijas: sin IA ni costo. */
import type { Brand } from './design';
import { topicsOf } from './topics';

export type Nicho = 'pelo' | 'piel' | 'perfume' | 'tech' | 'otro';
export const PAPEL: Record<Nicho, { label: string; bg: string }> = {
  pelo: { label: 'Pelo', bg: '#FF7DB4' },
  piel: { label: 'Skincare', bg: '#BFDCFA' },
  perfume: { label: 'Perfumes', bg: '#FBF8F4' },
  tech: { label: 'Tech', bg: '#121A3E' },
  otro: { label: '', bg: '#FBF8F4' }
};
const HAIR = /(?<!\p{L})(pelo|pelos|cabello|blowout|frizz|shampoo|champ[uú]|acondicionador|peinad\p{L}*|secadora|shark|bare anatomy|rizos|hair)(?!\p{L})/iu;
// El maquillaje comparte el papel rosa: es del mismo mundo y no abre un quinto color.
const MAKEUP = /(?<!\p{L})(maquillaje|makeup|labial\p{L}*|labios|glossy|gloss|rubor|blush)(?!\p{L})/iu;
/** De qué nicho es un post. El título manda; el resto del texto solo decide si el título no dice nada. */
export function nichoOf(head: string, body = ''): Nicho {
  for (const t of [head, body]) {
    if (HAIR.test(t) || MAKEUP.test(t)) return 'pelo';
    const top = topicsOf(t)[0];
    if (top === 'b') return 'piel';
    if (top === 'f') return 'perfume';
    if (top === 't' || top === 'g') return 'tech';
    if (top) return 'otro';
  }
  return 'otro';
}
export const isNight = (b: Pick<Brand, 'bg'>) => b.bg.toUpperCase() === PAPEL.tech.bg;
/** Con «Limpio», la marca toma el papel de su nicho. En los demás estilos no cambia nada. */
export const conPapel = (b: Brand, head: string, body = ''): Brand => (b.look === 'limpio' ? { ...b, bg: PAPEL[nichoOf(head, body)].bg } : b);

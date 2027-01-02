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
/** «Feed concept»: azul cielo para apps, tech y skincare; crema para lo demás. */
export const FEED = { crema: '#F1E7D8', cielo: '#A9C8EA' } as const;
/** De una app, la IA o el teléfono; grabar productos no cuenta. */
export const isApps = (head: string, body = '') => nichoOf(head, body) === 'tech' && (topicsOf(head)[0] ?? topicsOf(body)[0]) === 't';
/** Con «Limpio» y «Feed concept», la marca toma el papel de su nicho. En los demás estilos no cambia nada. */
export function conPapel(b: Brand, head: string, body = ''): Brand {
  if (b.look !== 'limpio' && b.look !== 'feed') return b;
  const n = nichoOf(head, body);
  if (b.look === 'limpio') return { ...b, bg: PAPEL[n].bg };
  const sky = n === 'piel' || isApps(head, body);
  return { ...b, bg: sky ? FEED.cielo : FEED.crema, bg2: sky ? FEED.crema : FEED.cielo };
}

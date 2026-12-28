import { SALE } from './edicion';
/** Fotos propias de las marcas ficticias de «Behind the Business» (hechas con IA, de sus demos).
 *  Viven en el sitio, no en Supabase: el id `pub:archivo` abre la misma foto en cualquier dispositivo. */
const SETS: Record<string, string[]> = SALE ? {} : {
  'red mile deli': ['hero', 'pickup', 'pastrami', 'truck', 'packaging', 'events', 'food', 'catering-packaging', 'breakfast', 'catering'].map((x) => `pub:red-mile-${x}.webp`),
  'casa brownie': ['hero-brownies', 'regalo-lazo-rosa', 'sabor-dulce-de-leche', 'regalos-bolsa-y-cajas', 'sabor-frambuesa', 'sabor-oreo', 'sabor-nuez', 'sabor-clasico'].map((x) => `pub:casa-brownie-${x}.webp`)
};
export const isPub = (id: string) => id.startsWith('pub:');
export const pubUrl = (id: string) => `${import.meta.env.BASE_URL}fondos/${id.slice(4)}`;
export const pubName = (id: string) => id.slice(4).replace(/\.[^.]+$/, '').replace(/-/g, ' ');
/** «Red Mile Deli · La identidad visual» → «Red Mile Deli». */
export const brandOf = (title: string) => (title.includes(' · ') ? title.split(' · ')[0].trim() : '');
export const brandSet = (title: string): string[] => SETS[brandOf(title).toLowerCase()] ?? [];
/** Empieza en otro lugar de la lista: así cada post de la misma marca abre con una foto distinta. */
export const turn = <T,>(xs: T[], n: number): T[] => (xs.length ? xs.map((_, i) => xs[(i + n) % xs.length]) : xs);
const NOTE = { es: 'Marca ficticia creada por mí. Imágenes hechas con IA.', en: 'Fictional brand I made up. Images made with AI.' };
/** El aviso que ya llevan sus posts: con estas fotos no puede parecer un cliente real. */
export const withNote = (caption: string, lang: string) => (/marca ficticia|fictional brand/i.test(caption) ? caption : `${caption}\n\n${lang === 'en' ? NOTE.en : NOTE.es}`);

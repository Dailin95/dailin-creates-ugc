/** Temas de la Galería: para encontrar un clip por lo que se ve, sin importar qué día se grabó. */
export const THEMES = ['Naturaleza', 'Zoo', 'Viajes', 'Aviones', 'Salidas', 'Playa', 'Comida', 'Casa', 'Productos'];
export const NO_THEME = 'Por ordenar';
export const GALLERY = 'Galería';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const HINT: [RegExp, string][] = [
  [/\b(zoo|zoologico|animales?|safari|acuario|aquarium)\b/, 'Zoo'],
  [/\b(avion|aviones|vuelos?|aeropuerto|airport|flight|plane)\b/, 'Aviones'],
  [/\b(playas?|beach|mar)\b/, 'Playa'],
  [/\b(naturaleza|nature|outside|parques?|park|jardin|bosque|montanas?|lago|flores)\b/, 'Naturaleza'],
  [/\b(viajes?|travel|trip|vacaciones|crucero|hotel)\b/, 'Viajes'],
  [/\b(salidas?|paseos?|wynwood|downtown|museo|mall)\b/, 'Salidas'],
  [/\b(comidas?|food|restaurante?s?|cafe|cena|brunch)\b/, 'Comida'],
  [/\b(casa|home|cuarto|cocina|vanity)\b/, 'Casa'],
  [/\b(productos?|perfumes?|skincare|skin care|maquillaje)\b/, 'Productos']
];
/** El tema que dice un nombre de carpeta o proyecto. Si no está claro, nada: no se adivina. */
export function guessTheme(...names: (string | null | undefined)[]): string | null {
  for (const n of names) {
    if (!n) continue;
    const t = plain(n);
    const same = THEMES.find((x) => plain(x) === t);
    if (same) return same;
    const hit = HINT.find(([re]) => re.test(t));
    if (hit) return hit[1];
  }
  return null;
}
export const isGallery = (folder: string) => /^galeria$/.test(plain(folder));
/** Un tema nuevo escrito a mano: si ya existe con otra escritura, se usa el que ya está. */
export function cleanTheme(v: string, known: string[]): string {
  const t = v.trim().replace(/\s+/g, ' ').slice(0, 40);
  return [...THEMES, ...known].find((x) => plain(x) === plain(t)) ?? (t ? t[0].toUpperCase() + t.slice(1) : '');
}
/** Carpeta «Galería/Viajes/Cuba» (de adentro hacia afuera): tema Viajes, lugar Cuba. */
export function fromGallery(path: string[]): { theme: string; place: string } | null {
  const i = path.findIndex(isGallery);
  if (i < 1) return null;
  const theme = cleanTheme(path[i - 1], []);
  return { theme, place: i > 1 ? path[0] : theme };
}

// Protección de duplicados en la Biblioteca: un mismo video (mismo nombre original y mismo tamaño)
// entra una sola vez, venga de «Subir», de «Traer de Drive» o de otra carpeta de Drive.

type Clip = { id: string; filename: string | null; notes: string | null; size_bytes: number | null; project_name: string | null; archived_at?: string | null };

/** Nombre con el que salió del teléfono (IMG_6010.MOV), aunque en la Biblioteca se llame distinto. */
export function originalName(c: Pick<Clip, 'filename' | 'notes'>): string {
  const m = /Archivo original:\s*(.+)$/m.exec(c.notes ?? '');
  return (m ? m[1] : c.filename ?? '').trim().toLowerCase();
}
const key = (name: string, size: number | null) => `${name.trim().toLowerCase()}|${size ?? ''}`;

/** Busca si ya está: mismo nombre original y mismo tamaño (si hay tamaño), en cualquier proyecto. */
export function findDuplicate<T extends Clip>(clips: T[], name: string, size: number | null): T | undefined {
  const k = key(name, size);
  return clips.find((c) => !c.archived_at && (key(originalName(c), c.size_bytes) === k || (size == null && originalName(c) === name.trim().toLowerCase())));
}

/** Copias repetidas dentro de un proyecto: deja la primera y devuelve las demás. */
export function extraCopies<T extends Clip>(list: T[]): T[] {
  const seen = new Set<string>();
  const extra: T[] = [];
  for (const c of list) {
    const k = key(originalName(c), c.size_bytes);
    if (seen.has(k)) extra.push(c);
    else seen.add(k);
  }
  return extra;
}

/**
 * Números que faltan en la serie de la cámara (IMG_6008 … IMG_6033): ayuda a ver qué videos no subieron.
 * Solo cuenta huecos entre el primero y el último; pueden ser fotos o tomas que borraste.
 */
export function missingNumbers(names: string[]): string[] {
  const groups = new Map<string, { nums: Set<number>; width: number; ext: string }>();
  for (const n of names) {
    const m = /^([A-Za-z_]+?)(\d{3,6})\.(\w+)$/.exec(n);
    if (!m) continue;
    const g = groups.get(m[1]) ?? { nums: new Set<number>(), width: m[2].length, ext: m[3] };
    g.nums.add(Number(m[2]));
    groups.set(m[1], g);
  }
  const out: string[] = [];
  for (const [prefix, g] of groups) {
    if (g.nums.size < 3) continue;
    const all = [...g.nums].sort((a, b) => a - b);
    const lo = all[0];
    const hi = all[all.length - 1];
    if (hi - lo > 200) continue;
    for (let i = lo; i <= hi; i++) if (!g.nums.has(i)) out.push(`${prefix}${String(i).padStart(g.width, '0')}`);
  }
  return out;
}

/** En qué grupo de Guiones cae cada uno, según su pieza y su día de grabar. */
export type ScriptPiece = { id: string; hold: boolean; status: string; day: string | null };
export type Group = 'grabar' | 'sin' | 'hechos' | 'marcas';
export const GROUPS: readonly (readonly [Group, string])[] = [['grabar', 'Por grabar'], ['sin', 'Sin fecha'], ['hechos', 'Ya grabados'], ['marcas', 'De marcas']];
export function groupOf(p?: ScriptPiece): Group {
  if (!p) return 'sin';
  if (p.hold) return 'marcas';
  if (['edit', 'ready', 'published'].includes(p.status)) return 'hechos';
  return p.day ? 'grabar' : 'sin';
}

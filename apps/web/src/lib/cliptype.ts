import type { Transcript } from './transcribe';

export type ClipType = 'hablando' | 'broll' | 'pantalla' | 'producto' | 'foto';
export const CLIP_TYPES: { id: ClipType; label: string }[] = [
  { id: 'hablando', label: 'Hablando a cámara' },
  { id: 'broll', label: 'B-roll' },
  { id: 'pantalla', label: 'Grabación de pantalla' },
  { id: 'producto', label: 'Producto' },
  { id: 'foto', label: 'Fotos' }
];

type Clip = { kind: string; clip_type?: string | null; duration_seconds: number | null; width: number | null; height: number | null; notes: string | null; transcript: Transcript | null };

/**
 * Tipo del clip. Manda lo que Dailin eligió; si no, se deduce de señales seguras:
 * foto, forma de pantalla de teléfono, grabado con guion, cuánto se habla o si es una toma muy corta.
 * Devuelve null cuando no hay señal suficiente (se ve en «Por ordenar»).
 */
export function clipType(c: Clip): ClipType | null {
  if (c.clip_type) return c.clip_type as ClipType;
  if (c.kind === 'photo') return 'foto';
  const w = Math.min(c.width ?? 0, c.height ?? 0);
  const h = Math.max(c.width ?? 0, c.height ?? 0);
  // Las cámaras graban 9:16 o 3:4; un iPhone grabando su pantalla sale más alargado (cerca de 0.46).
  if (w > 0 && w / h < 0.5) return 'pantalla';
  if ((c.notes ?? '').startsWith('Guion:')) return 'hablando';
  if (c.transcript) {
    const words = c.transcript.text.trim().split(/\s+/).filter(Boolean).length;
    const secs = c.duration_seconds ?? 0;
    return words >= 6 && (secs === 0 || words / secs >= 0.7) ? 'hablando' : 'broll';
  }
  if (c.duration_seconds != null && c.duration_seconds <= 5) return 'broll';
  return null;
}

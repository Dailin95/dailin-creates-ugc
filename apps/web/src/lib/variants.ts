/** Cambios suaves para probar el mismo video de varias maneras. Van debajo de los textos, así siempre se leen bien. */
export type Variant = { id: string; label: string; note: string; zoom?: number; mirror?: boolean; tone?: [string, number] };
export const VARIANTS: Variant[] = [
  { id: 'igual', label: 'Como está', note: 'sin cambios' },
  { id: 'calido', label: 'Cálido', note: 'luz más dorada', tone: ['#FFB25E', 0.3] },
  { id: 'frio', label: 'Fresco', note: 'luz más azul', tone: ['#6FA8FF', 0.28] },
  { id: 'cerca', label: 'Más cerca', note: 'zoom del 12%', zoom: 1.12 },
  { id: 'espejo', label: 'Espejo', note: 'al revés, los textos no', mirror: true },
  { id: 'cerca-calido', label: 'Cerca y cálido', note: 'zoom y luz dorada', zoom: 1.1, tone: ['#FFB25E', 0.26] }
];
let tmp: HTMLCanvasElement | null = null;
export function applyVariant(g: CanvasRenderingContext2D, v: Variant | null, W: number, H: number) {
  if (!v || (!v.zoom && !v.mirror && !v.tone)) return;
  if (v.zoom || v.mirror) {
    tmp ??= document.createElement('canvas');
    if (tmp.width !== W || tmp.height !== H) {
      tmp.width = W;
      tmp.height = H;
    }
    tmp.getContext('2d')!.drawImage(g.canvas, 0, 0, W, H);
    const k = v.zoom ?? 1;
    g.save();
    g.translate(W / 2, H / 2);
    g.scale(v.mirror ? -k : k, k);
    g.drawImage(tmp, -W / 2, -H / 2);
    g.restore();
  }
  if (v.tone) {
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = v.tone[1];
    g.fillStyle = v.tone[0];
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

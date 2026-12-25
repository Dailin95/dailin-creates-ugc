// Efectos de pantalla dentro del cuadro: zoom lento en tomas sin voz, acercamientos al hablar
// y transición con destello entre tomas. Igual en la vista previa y en el video final.
import { segLen, speedOf, type Seg, type ShotFx } from './segments';
import type { Transition } from './vmotion';

export type FxMode = 'auto' | 'suave' | 'none';
export type Kind = 'talk' | 'broll' | 'screen';
/** `local` y `dur` van en segundos del video final (ya con la velocidad de la toma). */
export type Shot = { n: number; local: number; dur: number; kind: Kind; fx?: ShotFx; trans?: Transition };

/** ¿Es la misma toma que la frase anterior? Pegadas en el clip y con los mismos ajustes. */
export const joined = (a: Seg, b: Seg) => Math.abs(b.start - a.end) <= 0.02 && speedOf(a) === speedOf(b) && a.fx === b.fx && !b.trans;


/** Qué toma suena en el instante `t` del clip `i`. Frases seguidas sin corte cuentan como la misma toma. */
export function shotAt(items: { segs: Seg[]; kind: Kind }[], i: number, t: number): Shot | null {
  let n = -1;
  for (let a = 0; a < items.length; a++) {
    const kept = items[a].segs.filter((s) => s.keep);
    for (let k = 0; k < kept.length; k++) {
      const s = kept[k];
      if (!k || !joined(kept[k - 1], s)) n++;
      if (a !== i || t < s.start - 0.001 || t >= s.end) continue;
      // Si viene pegada a la frase anterior, la toma cuenta desde ahí.
      let before = 0;
      let after = 0;
      let p = k;
      for (; p > 0 && joined(kept[p - 1], kept[p]); p--) before += segLen(kept[p - 1]);
      for (let q = k; q < kept.length - 1 && joined(kept[q], kept[q + 1]); q++) after += segLen(kept[q + 1]);
      return { n, local: before + (t - s.start) / speedOf(s), dur: Math.max(0.2, before + segLen(s) + after), kind: items[a].kind, fx: s.fx, trans: kept[p].trans };
    }
  }
  return null;
}

/**
 * Escala y desplazamiento del cuadro para esta toma. Sin saltos: el zoom es lento y continuo dentro de
 * cada toma y siempre empieza en el mismo punto, así el cambio de una toma a otra se ve limpio.
 */
export function frameFx(s: Shot | null, mode: FxMode, W: number, H: number): { k: number; dx: number; dy: number; flash: number } {
  const none = { k: 1, dx: 0, dy: 0, flash: 0 };
  if (!s) return none;
  const p = Math.min(1, s.local / s.dur);
  const e = p * p * (3 - 2 * p);
  // Movimiento elegido a mano para esta toma: manda sobre el del video.
  if (s.fx === 'none') return none;
  if (s.fx === 'in') return { ...none, k: 1 + 0.14 * e };
  if (s.fx === 'out') return { ...none, k: 1.14 - 0.14 * e };
  if (s.fx === 'left') return { ...none, k: 1.1, dx: W * 0.045 * (2 * e - 1) };
  if (s.fx === 'right') return { ...none, k: 1.1, dx: W * 0.045 * (1 - 2 * e) };
  if (s.fx === 'punch') {
    const q = Math.min(1, Math.max(0, (s.local - Math.min(0.5, s.dur * 0.25)) / 0.22));
    return { ...none, k: 1 + 0.16 * (1 - Math.pow(1 - q, 3)) };
  }
  if (mode === 'none') return none;
  const dir = s.n % 2 ? 1 : -1;
  const soft = mode === 'suave' ? 0.5 : 1;
  if (s.kind === 'broll') {
    // Zoom lento hacia adentro y un paneo muy leve, alternando el lado en cada toma.
    return { k: 1.02 + 0.06 * soft * e, dx: dir * W * 0.012 * soft * (e - 0.5), dy: 0, flash: 0 };
  }
  if (s.kind === 'screen') return { k: 1.04 + 0.05 * soft * e, dx: 0, dy: -H * 0.008 * soft * e, flash: 0 };
  // Hablando: un acercamiento casi invisible que da vida sin saltos.
  return { k: 1 + 0.035 * soft * e, dx: 0, dy: -H * 0.004 * soft * e, flash: 0 };
}

/** Dibuja un cuadro con el efecto ya aplicado. */
export function drawWithFx(g: CanvasRenderingContext2D, src: CanvasImageSource, rect: { x: number; y: number; w: number; h: number }, fx: { k: number; dx: number; dy: number; flash: number }, W: number, H: number) {
  g.save();
  if (fx.k !== 1 || fx.dx || fx.dy) {
    g.translate(W / 2 + fx.dx, H / 2 + fx.dy);
    g.scale(fx.k, fx.k);
    g.translate(-W / 2, -H / 2);
  }
  g.drawImage(src, rect.x, rect.y, rect.w, rect.h);
  g.restore();
  if (fx.flash > 0) {
    g.save();
    g.globalAlpha = fx.flash;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

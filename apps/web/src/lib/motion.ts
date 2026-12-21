// Efectos de pantalla dentro del cuadro: zoom lento en tomas sin voz, acercamientos al hablar
// y transición con destello entre tomas. Igual en la vista previa y en el video final.
import type { Seg } from './segments';

export type FxMode = 'auto' | 'suave' | 'none';
export type Kind = 'talk' | 'broll' | 'screen';
export type Shot = { n: number; local: number; dur: number; kind: Kind };


/** Qué toma suena en el instante `t` del clip `i`. Frases seguidas sin corte cuentan como la misma toma. */
export function shotAt(items: { segs: Seg[]; kind: Kind }[], i: number, t: number): Shot | null {
  let n = -1;
  let prevEnd = -1;
  for (let a = 0; a < items.length; a++) {
    prevEnd = -1;
    for (const s of items[a].segs) {
      if (!s.keep) continue;
      if (Math.abs(s.start - prevEnd) > 0.02) n++;
      if (a === i && t >= s.start - 0.001 && t < s.end) {
        // Inicio de la toma: si viene pegada a la frase anterior, cuenta desde ahí.
        let start = s.start;
        let end = s.end;
        for (const o of items[a].segs) if (o.keep && Math.abs(o.end - start) <= 0.02) start = o.start;
        for (const o of items[a].segs) if (o.keep && Math.abs(o.start - end) <= 0.02) end = o.end;
        return { n, local: t - start, dur: Math.max(0.2, end - start), kind: items[a].kind };
      }
      prevEnd = s.end;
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
  if (!s || mode === 'none') return none;
  const p = Math.min(1, s.local / s.dur);
  const e = p * p * (3 - 2 * p);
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

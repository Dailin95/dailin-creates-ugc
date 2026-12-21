// Efectos de pantalla dentro del cuadro: zoom lento en tomas sin voz, acercamientos al hablar
// y transición con destello entre tomas. Igual en la vista previa y en el video final.
import type { Seg } from './segments';

export type FxMode = 'auto' | 'suave' | 'none';
export type Kind = 'talk' | 'broll' | 'screen';
export type Shot = { n: number; local: number; dur: number; kind: Kind };

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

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

/** Escala y desplazamiento del cuadro para esta toma. */
export function frameFx(s: Shot | null, mode: FxMode, W: number, H: number): { k: number; dx: number; dy: number; flash: number } {
  const none = { k: 1, dx: 0, dy: 0, flash: 0 };
  if (!s || mode === 'none') return none;
  const p = Math.min(1, s.local / s.dur);
  const dir = s.n % 2 ? 1 : -1;
  if (s.kind === 'broll') {
    // Zoom lento que nunca se detiene + entrada con empuje.
    const drift = mode === 'suave' ? 0.05 : 0.1;
    let k = 1.04 + drift * p;
    let dx = dir * W * 0.015 * (p - 0.5);
    if (mode === 'auto' && s.n > 0) {
      const e = easeOut(s.local / 0.28);
      k += 0.18 * (1 - e);
      dx += dir * W * 0.06 * (1 - e);
    }
    return { k, dx, dy: 0, flash: mode === 'auto' && s.n > 0 ? Math.max(0, 1 - s.local / 0.12) * 0.32 : 0 };
  }
  if (s.kind === 'screen') return { k: 1.1 + (mode === 'auto' ? 0.04 * p : 0), dx: 0, dy: -H * 0.01 * p, flash: 0 };
  if (mode === 'suave') return none;
  // Hablando: una toma abierta y la siguiente más cerca (jump zoom), con un pequeño golpe al entrar.
  const close = s.n % 2 === 1;
  const punch = s.n > 0 ? 0.05 * (1 - easeOut(s.local / 0.18)) : 0;
  return { k: (close ? 1.14 : 1) + punch, dx: 0, dy: close ? -H * 0.02 : 0, flash: 0 };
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

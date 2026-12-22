import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { isStill } from './still';

/**
 * Tablero por columnas: arrastrar con mouse, lápiz o dedo (desde el asa ⠿), y las tarjetas viajan hasta su lugar
 * cuando cambian de columna. Cada columna lleva `data-stage` y cada tarjeta `data-card`.
 * El viaje viene de «Kanban card moves columns» (Motion Library de BrewedOps), sin GSAP.
 */
export type Drag = { id: string; x: number; y: number; dx: number; dy: number; w: number; over: string | null; started: boolean; sx: number; sy: number };

export function useDragBoard(key: string, onDrop: (id: string, stage: string) => void) {
  const board = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const tick = useRef<number | null>(null);
  const last = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return void last.current.clear();
    const b = el.getBoundingClientRect();
    const still = isStill();
    const now = new Map<string, { x: number; y: number }>();
    el.querySelectorAll<HTMLElement>('[data-card]').forEach((c) => {
      // Mide sin el viaje anterior, por si se mueve otra vez a mitad de camino.
      c.getAnimations().forEach((a) => a.id === 'viaje' && a.cancel());
      const r = c.getBoundingClientRect();
      const id = c.dataset.card as string;
      const at = { x: r.left - b.left + el.scrollLeft, y: r.top - b.top };
      now.set(id, at);
      const from = last.current.get(id);
      if (!from || still) return;
      const [dx, dy] = [from.x - at.x, from.y - at.y];
      if (Math.abs(dx) + Math.abs(dy) < 2) return;
      const far = Math.abs(dx) > 40;
      const lift = '0 18px 40px rgba(18,26,62,.28)';
      const a = c.animate(
        far
          ? [{ transform: `translate(${dx}px,${dy}px)`, boxShadow: lift, zIndex: 5 }, { transform: `translate(${dx * 0.4}px,${dy * 0.4}px) scale(1.03) rotate(1.2deg)`, boxShadow: lift, zIndex: 5, offset: 0.5 }, { transform: 'none', zIndex: 5 }]
          : [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }],
        { duration: far ? 720 : 420, easing: 'cubic-bezier(.4,0,.15,1)' }
      );
      a.id = 'viaje';
    });
    last.current = now;
  }, [key]);

  /** En el teléfono la columna siguiente queda fuera de la pantalla: el tablero va hasta ella. */
  function show(stage: string) {
    const el = board.current;
    const col = el?.querySelector<HTMLElement>(`[data-stage="${stage}"]`);
    if (!el || !col) return;
    const [b, c] = [el.getBoundingClientRect(), col.getBoundingClientRect()];
    if (c.left < b.left || c.right > b.right) el.scrollTo({ left: el.scrollLeft + c.left - b.left - 20, behavior: isStill() ? 'auto' : 'smooth' });
  }
  const columnAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-stage]')?.dataset.stage ?? null;
  const stop = () => { if (tick.current) cancelAnimationFrame(tick.current); };
  function autoScroll(x: number) {
    const el = board.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const v = x < r.left + 70 ? -14 : x > r.right - 70 ? 14 : 0;
    stop();
    if (!v) return;
    const step = () => {
      el.scrollLeft += v;
      tick.current = requestAnimationFrame(step);
    };
    tick.current = requestAnimationFrame(step);
  }
  /** Lo que lleva cada tarjeta. Con el dedo solo se arrastra desde el asa, así la columna sigue bajando. */
  const bind = (id: string, stage: string) => ({
    onPointerDown(e: RPointerEvent<HTMLElement>) {
      const t = e.target as HTMLElement;
      const grip = t.closest('.bk-grip');
      if (e.button !== 0 || (e.pointerType === 'touch' && !grip) || t.closest('a,button:not(.bk-grip),select,input,label')) return;
      const card = e.currentTarget.getBoundingClientRect();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ id, x: e.clientX, y: e.clientY, dx: e.clientX - card.left, dy: e.clientY - card.top, w: card.width, over: stage, started: Boolean(grip), sx: e.clientX, sy: e.clientY });
    },
    onPointerMove(e: RPointerEvent<HTMLElement>) {
      if (!drag) return;
      const started = drag.started || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6;
      if (!started) return;
      e.preventDefault();
      setDrag({ ...drag, started, x: e.clientX, y: e.clientY, over: columnAt(e.clientX, e.clientY) });
      autoScroll(e.clientX);
    },
    onPointerUp() {
      stop();
      if (drag?.started && drag.over && board.current) {
        // Sale desde donde la soltaste, no desde su columna de antes.
        const b = board.current.getBoundingClientRect();
        last.current.set(drag.id, { x: drag.x - drag.dx - b.left + board.current.scrollLeft, y: drag.y - drag.dy - b.top });
        onDrop(drag.id, drag.over);
      }
      setDrag(null);
    },
    onPointerCancel() {
      stop();
      setDrag(null);
    }
  });
  return { board, drag, bind, show };
}

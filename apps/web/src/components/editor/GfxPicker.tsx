import { useEffect, useRef } from 'react';
import type { Brand } from '../../lib/design';
import { GFX, drawGfx, type Gfx } from '../../lib/gfx';
import { isStill } from '../../lib/still';

const [W, H] = [220, 180];
/** Los gráficos animados, moviéndose con tus colores y tus letras. Tocar uno lo pone en el video. */
export function GfxPicker({ brand, disabled, onPick }: { brand: Brand; disabled: boolean; onPick: (k: Gfx) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cs = Array.from(box.current?.querySelectorAll('canvas') ?? []);
    const paint = (now: number) => cs.forEach((c, i) => {
      const g = c.getContext('2d');
      if (!g) return;
      const x = GFX[i];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      g.translate(W / 2, H / 2 + (x.id === 'feed' ? 42 : 0));
      const wide = { pasos: 136, red: 168, tablero: 190, menu: 142, feed: 92, boton: 150, orbita: 204, cinta: 204 }[x.id];
      drawGfx(g, x.id, x.text, now % (x.secs + 0.6), x.secs, wide, brand);
    });
    if (isStill()) return paint(3.4);
    let [raf, last] = [0, 0];
    const t0 = performance.now();
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (t - last < 40) return;
      last = t;
      paint((t - t0) / 1000 + 1.2);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [brand]);
  return (
    <div className="gfx-grid" ref={box}>
      {GFX.map((x) => (
        <button type="button" key={x.id} disabled={disabled} onClick={() => onPick(x.id)}>
          <canvas width={W} height={H} aria-hidden="true" />
          <b>{x.label}</b>
          <small>{x.hint}</small>
        </button>
      ))}
    </div>
  );
}

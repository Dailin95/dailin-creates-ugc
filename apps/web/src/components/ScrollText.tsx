import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { withTones, type Tone } from '../lib/scriptSections';
import './scrolltext.css';

/** Segundos que toma leerlo: palabras a tu ritmo más un respiro en cada párrafo. */
export function readTime(text: string, wpm: number): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  const breaks = (text.match(/\n\s*\n/g) ?? []).length;
  return Math.max(3, (words / wpm) * 60 + breaks * 0.5);
}

/** Lo que se lee, con el tono de cada parte en una etiqueta rosa encima de su frase. */
export function Said({ text, tones = [] }: { text: string; tones?: Tone[] }) {
  if (!tones.length) return <>{text}</>;
  return <>{withTones(text, tones).map((x, i) => <span key={i} className="sct-line">{x.how && <em className="sct-tone">{x.how}</em>}{x.line || '\u00a0'}</span>)}</>;
}

/** Texto del teleprompter sobre la cámara. Avanza por tiempo y mueve el texto con `transform`:
 *  Safari redondea `scrollTop`, así que sumarle medio píxel por cuadro lo dejaba quieto en iPhone y iPad.
 *  La primera línea empieza en la marca y la última siempre llega a ella. Se toca para pausar y se arrastra para moverlo. */
export function ScrollText({ text, tones, running, wpm, size, top }: { text: string; tones?: Tone[]; running: boolean; wpm: number; size: number; top: string }) {
  const inner = useRef<HTMLDivElement>(null);
  // Avance de 0 a 1: no depende del tamaño, así que cambiar la letra o girar el iPad no pierde el lugar.
  const at = useRef(0);
  const travel = useRef(1);
  const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null);
  const [hold, setHold] = useState(false);
  const paint = useCallback(() => {
    if (inner.current) inner.current.style.transform = `translate3d(0,${(-at.current * travel.current).toFixed(2)}px,0)`;
  }, []);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return undefined;
    const fit = () => {
      travel.current = Math.max(1, el.offsetHeight - size * 1.45);
      paint();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, text, paint]);

  // Cada guion y cada toma empiezan desde arriba.
  useEffect(() => {
    at.current = 0;
    setHold(false);
    paint();
  }, [text, running, paint]);

  useEffect(() => {
    if (!running || hold) return undefined;
    const total = readTime(text, wpm) * 1000;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      // Si la pantalla se congela un momento, el texto no salta.
      if (!drag.current) at.current = Math.min(1, at.current + Math.min(now - last, 250) / total);
      last = now;
      paint();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, hold, text, wpm, paint]);

  return (
    <div
      className="sct" aria-label="Teleprompter" style={{ paddingTop: top, fontSize: size }}
      onPointerDown={(e) => { drag.current = { y: e.clientY, from: at.current, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        if (Math.abs(e.clientY - d.y) > 6) d.moved = true;
        if (!d.moved) return;
        at.current = Math.min(1, Math.max(0, d.from - (e.clientY - d.y) / travel.current));
        paint();
      }}
      onPointerUp={() => { const d = drag.current; drag.current = null; if (d && !d.moved && running) setHold((h) => !h); }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <i className="sct-mark" style={{ marginTop: size * 0.725 }} aria-hidden="true" />
      <div ref={inner} className="sct-in"><Said text={text} tones={tones} /></div>
      {hold && <span className="sct-hold" role="status">Texto en pausa. Toca para seguir.</span>}
    </div>
  );
}

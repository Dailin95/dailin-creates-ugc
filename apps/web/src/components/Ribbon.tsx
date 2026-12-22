import { useEffect, useRef, useState } from 'react';

type Word = { text: string; img: string };
/** Cinta de especialidades: palabras grandes con una foto de cada una. Se repite sin huecos en cualquier pantalla,
 *  se acelera un poco al bajar la página y se puede pausar. */
const COPIES = 8;
export function Ribbon({ words, label, pause, play }: { words: Word[]; label: string; pause: string; play: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const el = track.current;
    if (!el?.getAnimations || still) return;
    let [raf, y, rate] = [0, window.scrollY, 1];
    const ease = () => {
      const target = 1 + Math.min(4, Math.abs(window.scrollY - y) / 9);
      y = window.scrollY;
      rate += (target - rate) * (target > rate ? 0.3 : 0.06);
      const a = el.getAnimations()[0];
      if (a) a.playbackRate = rate;
      raf = rate > 1.02 ? requestAnimationFrame(ease) : 0;
    };
    const go = () => { if (!raf) { rate = Math.max(rate, 1.05); raf = requestAnimationFrame(ease); } };
    window.addEventListener('scroll', go, { passive: true });
    return () => { window.removeEventListener('scroll', go); cancelAnimationFrame(raf); };
  }, [still]);
  return (
    <section className={`pfx-ribbon${still ? ' still' : ''}`} aria-label={label}>
      <ul className="pfx-sr">{words.map((w) => <li key={w.text}>{w.text}</li>)}</ul>
      <div ref={track} className="track" style={{ animationDuration: `${words.length * 6 + 4}s` }} aria-hidden="true">
        {Array.from({ length: COPIES }, (_, k) => (
          <span key={k}>
            {words.map((w, i) => (
              <span key={w.text}>
                {w.img ? <img src={w.img} alt="" width={112} height={64} /> : <svg viewBox="0 0 100 100"><path d="M50 2C53 32 68 47 98 50C68 53 53 68 50 98C47 68 32 53 2 50C32 47 47 32 50 2Z" /></svg>}
                {i % 2 ? <i>{w.text}</i> : <b>{w.text}</b>}
              </span>
            ))}
          </span>
        ))}
      </div>
      <button type="button" onClick={() => setStill(!still)} aria-label={still ? play : pause}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{still ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}</svg>
      </button>
    </section>
  );
}

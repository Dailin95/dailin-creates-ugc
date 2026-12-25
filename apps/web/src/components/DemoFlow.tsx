import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { Lang } from '../lib/portfolioText';

export type Demo = { key: string; name: string; type: string; text: string; note: string; url: string; cover: string; label: string };

const T = {
  es: { prev: 'Demo anterior', next: 'Demo siguiente', show: 'Ver', group: 'Demos de sitios y apps' },
  en: { prev: 'Previous demo', next: 'Next demo', show: 'Show', group: 'Website and app demos' }
};

/** Demos en coverflow: el del centro se abre; los de los lados pasan al centro. Dedo, flechas o clic. Nunca corre solo.
 *  Idea del efecto: Coverflow, Motion Library de BrewedOps. Código propio. */
export function DemoFlow({ demos, lang, newTab }: { demos: Demo[]; lang: Lang; newTab: string }) {
  const n = demos.length;
  const [at, setAt] = useState(0);
  const a = Math.min(at, n - 1);
  const t = T[lang];
  const stage = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const go = (step: number) => setAt((((a + step) % n) + n) % n);
  /** Distancia al centro por el camino más corto: la lista da la vuelta. */
  const dist = (i: number) => {
    const d = (i - a + n) % n;
    return d > n / 2 ? d - n : d;
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step || n < 2) return;
    e.preventDefault();
    go(step);
    requestAnimationFrame(() => stage.current?.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true }));
  };
  const down = (e: PointerEvent) => {
    from.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };
  const up = (e: PointerEvent) => {
    const s = from.current;
    from.current = null;
    if (!s || n < 2) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
    swiped.current = true;
    go(dx < 0 ? 1 : -1);
  };
  return (
    <div className="pfx-cf" role="group" aria-label={t.group}>
      <div className="pfx-cf-stage" ref={stage} onKeyDown={keys} onPointerDown={down} onPointerUp={up} onPointerCancel={() => (from.current = null)}>
        {demos.map((d, i) => {
          const k = dist(i);
          const on = k === 0;
          const abs = Math.abs(k);
          const side = Math.sign(k);
          const style: CSSProperties = {
            transform: `translateX(${side * (abs ? 62 + (abs - 1) * 26 : 0)}%) translateZ(${abs ? -110 - abs * 45 : 0}px) rotateY(${-side * (abs ? 52 : 0)}deg)`,
            zIndex: 10 - abs,
            opacity: abs > 2 ? 0 : 1,
            pointerEvents: abs > 2 ? 'none' : undefined
          };
          return (
            <a
              key={d.key}
              className={`pfx-cf-card${on ? ' on' : ''}`}
              style={style}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              data-demo={on ? d.name : undefined}
              tabIndex={on ? 0 : -1}
              aria-hidden={abs > 2 || undefined}
              aria-label={on ? `${d.label}: ${d.name} (${newTab})` : `${t.show} ${d.name}`}
              onClick={(e) => {
                if (on && !swiped.current) return;
                e.preventDefault();
                if (!swiped.current) setAt(i);
                swiped.current = false;
              }}
            >
              {d.cover ? <img src={d.cover} alt="" width={1536} height={1024} draggable={false} loading="lazy" /> : <b>{d.name}</b>}
            </a>
          );
        })}
      </div>
      <div className="pfx-cf-info" aria-live="polite">
        {demos.map((d, i) => (
          <div key={d.key} className={i === a ? 'on' : ''} aria-hidden={i !== a}>
            <p className="pfx-web-cat">{d.type}</p>
            <h3>{d.name}</h3>
            {d.text && <p className="pfx-cf-text">{d.text}</p>}
            {d.note && <small>{d.note}</small>}
          </div>
        ))}
      </div>
      <div className="pfx-cf-bar">
        {n > 1 && <button type="button" aria-label={t.prev} onClick={() => go(-1)}>←</button>}
        <a className="pfx-pill solid" href={demos[a].url} target="_blank" rel="noopener noreferrer" data-demo={demos[a].name} aria-label={`${demos[a].label}: ${demos[a].name} (${newTab})`}>
          {demos[a].label} <span aria-hidden="true">↗</span>
        </a>
        {n > 1 && <button type="button" aria-label={t.next} onClick={() => go(1)}>→</button>}
      </div>
    </div>
  );
}

import { useEffect, useRef, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Brain, Part } from '../lib/brain';
import { isStill } from '../lib/still';
import './brainnet.css';

/**
 * Tu cerebro como una red: el centro es lo que tu equipo sabe de ti y cada punto, una parte con su porcentaje real.
 * De las partes que ya tienen algo sale información hacia el centro. Tocar un punto lleva a llenarlo.
 * Basado en «Network connects» de la Motion Library de BrewedOps, sin GSAP.
 */
const [W, H, HX, HY] = [360, 440, 180, 214];
const SHORT: Record<string, string> = { historia: 'Historias', meta: 'Metas', audiencia: 'Audiencia', frase: 'Frases', estrategia: 'Estrategia', gusto: 'Gustos', edicion: 'Edición', limite: 'Límites', tomas: 'Tomas', resultados: 'Resultados' };
// Alrededor del centro, sin que un nombre pise a otro ni en un teléfono de 320.
const SPOTS: [number, number][] = [[122, 58], [238, 58], [48, 122], [312, 122], [38, 222], [322, 222], [48, 322], [312, 322], [122, 392], [238, 392]];
const bend = ([x, y]: [number, number], i: number): [number, number] => [(x + HX) / 2 + (i % 2 ? 14 : -14), (y + HY) / 2 + (y < HY ? -12 : 12)];
const RUN = 1500;

export function BrainNet({ brain }: { brain: Brain }) {
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const parts = brain.parts.slice(0, SPOTS.length);
  const live = parts.map((p, i) => (p.pct > 0 ? i : -1)).filter((i) => i >= 0);
  const key = live.join();

  useEffect(() => {
    const el = box.current;
    if (!el || !key || isStill() || typeof IntersectionObserver === 'undefined') return undefined;
    const idx = key.split(',').map(Number);
    const dots = Array.from(el.querySelectorAll<SVGCircleElement>('.bn-pk'));
    const hub = el.querySelector<HTMLElement>('.bn-hub');
    const runs: { i: number; t0: number }[] = [];
    let [raf, next, n] = [0, 0, 0];
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (t > next && runs.length < dots.length) {
        runs.push({ i: idx[(n++ * 3) % idx.length], t0: t });
        next = t + 620;
      }
      for (let k = runs.length - 1; k >= 0; k--) if (t - runs[k].t0 > RUN) {
        runs.splice(k, 1);
        hub?.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.045)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 380, easing: 'ease-out' });
      }
      dots.forEach((d, k) => {
        const r = runs[k];
        if (!r) return d.setAttribute('opacity', '0');
        const u = (t - r.t0) / RUN;
        const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
        const a = SPOTS[r.i];
        const c = bend(a, r.i);
        const q = (p0: number, p1: number, p2: number) => (1 - e) * (1 - e) * p0 + 2 * (1 - e) * e * p1 + e * e * p2;
        d.setAttribute('cx', q(a[0], c[0], HX).toFixed(1));
        d.setAttribute('cy', q(a[1], c[1], HY).toFixed(1));
        d.setAttribute('opacity', String(Math.min(1, u * 6, (1 - u) * 6)));
        return undefined;
      });
    };
    const io = new IntersectionObserver(([x]) => {
      cancelAnimationFrame(raf);
      if (x.isIntersecting) {
        runs.length = 0;
        next = performance.now() + 1600;
        raf = requestAnimationFrame(step);
      }
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [key]);

  const open = (p: Part) => (p.to ? nav(p.to) : document.getElementById(`cb-${p.id}`)?.scrollIntoView({ behavior: isStill() ? 'auto' : 'smooth', block: 'start' }));
  const at = (x: number, y: number, i = 0) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, '--i': i }) as CSSProperties;
  return (
    <div className="bn" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {parts.map((p, i) => {
          const c = bend(SPOTS[i], i);
          return <path key={p.id} pathLength={1} className={p.pct > 0 ? 'on' : ''} style={{ '--i': i } as CSSProperties} d={`M${HX} ${HY}Q${c[0]} ${c[1]} ${SPOTS[i][0]} ${SPOTS[i][1]}`} />;
        })}
        {[0, 1, 2, 3].map((k) => <circle key={k} className="bn-pk" r="5" opacity="0" />)}
      </svg>
      <div className="bn-hub" style={at(HX, HY)} role="img" aria-label={`Tu equipo te conoce ${brain.pct}%`}><b>{brain.pct}%</b><small>te conoce</small></div>
      {parts.map((p, i) => (
        <button key={p.id} type="button" className={`bn-n${p.pct >= 100 ? ' full' : ''}${SPOTS[i][1] < 100 ? ' up' : ''}`} style={{ ...at(...SPOTS[i], i), '--p': p.pct } as CSSProperties} onClick={() => open(p)} aria-label={`${p.label}: ${p.pct}%. Abrir`}>
          <span><b>{p.pct >= 100 ? '✓' : p.pct}</b></span>
          {SHORT[p.id] ?? p.label}
        </button>
      ))}
    </div>
  );
}

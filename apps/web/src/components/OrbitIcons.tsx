import { useEffect, useRef } from 'react';

/** Íconos en órbita junto a «De la idea a la entrega»: idea, guion, cámara, edición y entrega.
 *  Basado en «Orbiting icons» de la Motion Library de BrewedOps, sin GSAP y con los colores del portafolio. */
const [CX, CY] = [160, 116];
// radio x, radio y, segundos por vuelta (negativo: al revés), punto de salida
const ORBIT: [number, number, number, number][] = [[126, 88, 22, 0.05], [126, 88, 22, 0.38], [126, 88, 22, 0.71], [68, 43, -15, 0.1], [68, 43, -15, 0.6]];
const ICONS = [
  <><path d="M9 18h6M10 22h4" /><path d="M8.5 14.5A6.5 6.5 0 1 1 15.5 14.5C15 15.2 15 15.6 15 16H9c0-.4 0-.8-.5-1.5Z" /></>,
  <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
  <><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4Z" /></>,
  <><path d="m22 8-6 4 6 4Z" /><rect x="2" y="6" width="14" height="12" rx="2" /></>,
  <><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" /></>
];
function place(g: SVGGElement, i: number, secs: number) {
  const [rx, ry, lap, start] = ORBIT[i];
  const a = (start + secs / lap) * Math.PI * 2;
  const depth = Math.sin(a);
  // La mitad de abajo está más cerca: crece y se ve completa.
  g.setAttribute('transform', `translate(${(CX + rx * Math.cos(a)).toFixed(2)} ${(CY + ry * depth).toFixed(2)}) scale(${(1.02 + 0.16 * depth).toFixed(3)})`);
  g.style.opacity = String(0.86 + 0.14 * depth);
}

export function OrbitIcons() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const chips = Array.from(svg.querySelectorAll<SVGGElement>('[data-chip]'));
    chips.forEach((g, i) => place(g, i, 0));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') return;
    let [raf, last, secs] = [0, 0, 0];
    const step = (now: number) => {
      secs += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      chips.forEach((g, i) => place(g, i, secs));
      raf = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      last = 0;
      svg.classList.toggle('on', e.isIntersecting);
      if (e.isIntersecting) raf = requestAnimationFrame(step);
    });
    io.observe(svg);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);
  return (
    <svg ref={ref} className="pfx-orbit" viewBox="16 12 288 212" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse className="ring" cx={CX} cy={CY} rx="126" ry="88" />
      <ellipse className="ring" cx={CX} cy={CY} rx="68" ry="43" />
      <circle className="pulse" cx={CX} cy={CY} r="24" />
      <circle className="core" cx={CX} cy={CY} r="24" />
      <path className="star" d="M160 103Q161.6 114.4 173 116Q161.6 117.6 160 129Q158.4 117.6 147 116Q158.4 114.4 160 103Z" />
      {ICONS.map((icon, i) => (
        <g key={i} data-chip="">
          <rect x="-13" y="-13" width="26" height="26" rx="8.5" />
          <g transform="translate(-7.8 -7.8) scale(.65)">{icon}</g>
        </g>
      ))}
    </svg>
  );
}

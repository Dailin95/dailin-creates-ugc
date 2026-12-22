/**
 * Botones con imán: siguen al mouse cuando pasa cerca y al dedo mientras se tocan, y vuelven con un resorte.
 * Basado en «Magnetic button» de la Motion Library de BrewedOps, reescrito para todos los botones a la vez.
 * Un botón entra con `data-mag`; su texto va en `<span data-mag-in>` y se mueve menos, para dar profundidad.
 * Solo trabaja mientras algo se mueve.
 */
const PULL = 0.38;
const MAX = 14;
type S = { x: number; y: number; vx: number; vy: number; tx: number; ty: number };

export function magnetize(root: HTMLElement): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined;
  const st = new Map<HTMLElement, S>();
  const seen = new WeakSet<Element>();
  let raf = 0;
  const of = (el: HTMLElement) => {
    let s = st.get(el);
    if (!s) st.set(el, (s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }));
    return s;
  };
  const cap = (v: number) => Math.max(-MAX, Math.min(MAX, v));
  const tick = () => {
    raf = 0;
    let busy = false;
    st.forEach((s, el) => {
      s.vx = (s.vx + (s.tx - s.x) * 0.14) * 0.76;
      s.vy = (s.vy + (s.ty - s.y) * 0.14) * 0.76;
      s.x += s.vx;
      s.y += s.vy;
      const inner = el.querySelector<HTMLElement>('[data-mag-in]');
      if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) < 0.05) {
        s.x = s.tx;
        s.y = s.ty;
        s.vx = s.vy = 0;
      } else busy = true;
      const rest = !s.x && !s.y;
      // `translate` va aparte de `transform`: no choca con el efecto de presionar.
      el.style.translate = rest ? '' : `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      if (inner) inner.style.translate = rest ? '' : `${(s.x * 0.55).toFixed(2)}px ${(s.y * 0.55).toFixed(2)}px`;
      if (rest && !busy) st.delete(el);
    });
    if (busy) run();
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const all = () => root.querySelectorAll<HTMLElement>('[data-mag]');
  const move = (e: PointerEvent) => {
    all().forEach((el) => {
      const r = el.getBoundingClientRect();
      const s = st.get(el);
      const near = r.bottom > -80 && r.top < innerHeight + 80;
      const dx = e.clientX - (r.left - (s?.x ?? 0) + r.width / 2);
      const dy = e.clientY - (r.top - (s?.y ?? 0) + r.height / 2);
      const on = near && Math.abs(dx) < r.width / 2 + 34 && Math.abs(dy) < r.height / 2 + 34;
      if (!on && !s) return;
      const q = of(el);
      q.tx = on ? cap(dx * PULL) : 0;
      q.ty = on ? cap(dy * PULL) : 0;
      run();
    });
  };
  const rest = () => {
    st.forEach((s) => { s.tx = s.ty = 0; });
    run();
  };
  const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') rest(); };
  // Sin mouse no hay «pasar cerca»: el botón da un empujoncito la primera vez que aparece.
  const touch = matchMedia('(hover: none)').matches;
  const io = touch && typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((es) => es.forEach((x) => {
        if (!x.isIntersecting || seen.has(x.target)) return;
        seen.add(x.target);
        io?.unobserve(x.target);
        setTimeout(() => { of(x.target as HTMLElement).vy = -5; run(); }, 350);
      }), { threshold: 1 })
    : null;
  const watch = () => all().forEach((el) => { if (!seen.has(el)) io?.observe(el); });
  watch();
  const mo = io ? new MutationObserver(watch) : null;
  mo?.observe(root, { childList: true, subtree: true });
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerdown', move, { passive: true });
  root.addEventListener('pointerleave', rest);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  return () => {
    cancelAnimationFrame(raf);
    io?.disconnect();
    mo?.disconnect();
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerdown', move);
    root.removeEventListener('pointerleave', rest);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
  };
}

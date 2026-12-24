/** Mover los mini tags sobre la página de verdad. Corre dentro del portafolio cuando se abre desde el editor
 *  (un marco del mismo sitio) y le cuenta al editor dónde quedó cada uno. */
import type { DraftForm } from './draft';
import type { Block, Spot } from './site';

/** De la página al editor. */
export type ToEditor = { dc: 'tags'; k: 'listo' } | { dc: 'tags'; k: 'toca'; id: string } | { dc: 'tags'; k: 'portada' } | { dc: 'tags'; k: 'lugar'; id: string; spot: Spot } | { dc: 'tags'; k: 'falta'; id: string };
/** Del editor a la página. */
export type ToPage = { dc: 'tags'; k: 'form'; form: DraftForm; sel: string } | { dc: 'tags'; k: 'ver'; id: string } | { dc: 'tags'; k: 'aqui'; id: string };

const tell = (m: ToEditor) => window.parent.postMessage(m, window.location.origin);
const bands = () => [...document.querySelectorAll<HTMLElement>('[data-band]')].filter((b) => b.offsetHeight > 0);
const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)) * 100) / 100;
/** El punto de la pantalla, en la sección que tiene debajo (o la más cercana). */
function spotAt(cx: number, cy: number): Spot | null {
  let best: HTMLElement | null = null;
  let far = Infinity;
  for (const b of bands()) {
    const r = b.getBoundingClientRect();
    const d = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
    if (d < far) [best, far] = [b, d];
  }
  const box = best?.querySelector('.pfx-band-in')?.getBoundingClientRect();
  return best && box ? { at: best.dataset.band as Block, x: clamp(((cx - box.left) / box.width) * 100), y: clamp(((cy - box.top) / box.height) * 100) } : null;
}
const find = (id: string) => [...document.querySelectorAll<HTMLElement>('.pfx-band .pfx-tag')].find((e) => e.dataset.el === id && e.offsetWidth > 0);

export function editTags(root: HTMLElement, onForm: (f: DraftForm, sel: string) => void): () => void {
  let d: { el: HTMLElement; id: string; pid: number; x: number; y: number; sx: number; sy: number; top: number; moved: boolean } | null = null;
  let raf = 0;
  const paint = () => {
    if (!d) return;
    d.el.style.translate = `${d.x - d.sx}px ${d.y - d.sy + window.scrollY - d.top}px`;
  };
  // Cerca del borde de arriba o de abajo, la página camina sola.
  const walk = () => {
    if (!d) return;
    const edge = 70;
    const v = d.y < edge ? d.y - edge : d.y > window.innerHeight - edge ? d.y - window.innerHeight + edge : 0;
    if (v && d.moved) {
      window.scrollBy(0, v / 5);
      paint();
    }
    raf = requestAnimationFrame(walk);
  };
  const down = (e: PointerEvent) => {
    const t = e.target as Element;
    if (t.closest('.pfx-hero .pfx-tag')) return tell({ dc: 'tags', k: 'portada' });
    const el = t.closest<HTMLElement>('.pfx-band .pfx-tag');
    if (!el || d) return;
    e.preventDefault();
    d = { el, id: el.dataset.el ?? '', pid: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, top: window.scrollY, moved: false };
    el.setPointerCapture(e.pointerId);
    tell({ dc: 'tags', k: 'toca', id: d.id });
    raf = requestAnimationFrame(walk);
  };
  const move = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.pid) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.moved && Math.hypot(d.x - d.sx, d.y - d.sy) < 5) return;
    d.moved = true;
    d.el.classList.add('drag');
    paint();
  };
  const up = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.pid) return;
    cancelAnimationFrame(raf);
    const { el, id, moved } = d;
    d = null;
    el.classList.remove('drag');
    if (!moved) return;
    const r = el.getBoundingClientRect();
    const spot = spotAt(r.left + r.width / 2, r.top + r.height / 2);
    // El editor guarda el lugar y manda la página otra vez; mientras tanto se queda donde lo soltó.
    if (spot) tell({ dc: 'tags', k: 'lugar', id, spot });
    else el.style.translate = '';
  };
  const stay = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const hear = (e: MessageEvent) => {
    const m = e.data as ToPage;
    if (e.origin !== window.location.origin || e.source !== window.parent || m?.dc !== 'tags') return;
    if (m.k === 'form') onForm(m.form, m.sel);
    if (m.k === 'ver') {
      const el = find(m.id);
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      else tell({ dc: 'tags', k: 'falta', id: m.id });
    }
    if (m.k === 'aqui') {
      const spot = spotAt(window.innerWidth / 2, window.innerHeight / 2);
      if (spot) tell({ dc: 'tags', k: 'lugar', id: m.id, spot });
    }
  };
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('click', stay, true);
  root.addEventListener('submit', stay, true);
  window.addEventListener('message', hear);
  tell({ dc: 'tags', k: 'listo' });
  return () => {
    cancelAnimationFrame(raf);
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', up);
    root.removeEventListener('click', stay, true);
    root.removeEventListener('submit', stay, true);
    window.removeEventListener('message', hear);
  };
}

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { isCalm } from './boot';

// Recuerda en qué pantalla del Centro estabas y a qué altura. Si vuelves antes de 5 minutos, te deja ahí.
const KEY = 'dc-place';
const KEEP_MS = 5 * 60 * 1000;
type Place = { path: string; y: number; t: number };

let boot = true;
const heights = new Map<string, number>();

function read(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Place | null;
    const age = p ? Date.now() - p.t : Infinity;
    return p && typeof p.path === 'string' && /^\/centro(\/|$)/.test(p.path) && age >= 0 && age < KEEP_MS ? p : null;
  } catch {
    return null;
  }
}
function write(p: Place) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
}

/** Baja hasta `y` cuando los datos ya cargaron y la altura dejó de cambiar. Se cancela si la persona toca la pantalla. */
function scrollWhenReady(y: number): () => void {
  if (y < 1) return () => {};
  const end = Date.now() + 4000;
  let timer = 0;
  let last = -1;
  let calm = 0;
  const stop = () => {
    window.clearTimeout(timer);
    for (const e of ['touchstart', 'wheel', 'keydown']) window.removeEventListener(e, stop);
  };
  const go = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    calm = max === last && !document.querySelector('.content .skeleton') ? calm + 1 : 0;
    last = max;
    if ((max >= y && calm >= 4) || Date.now() > end) {
      window.scrollTo(0, Math.min(y, Math.max(0, max)));
      stop();
    } else timer = window.setTimeout(go, 100);
  };
  for (const e of ['touchstart', 'wheel', 'keydown']) window.addEventListener(e, stop, { passive: true });
  go();
  return stop;
}

/** Devuelve la acción del botón «Atrás» y guarda/restaura el lugar. */
export function usePlace(): () => void {
  const loc = useLocation();
  const nav = useNavigate();
  const type = useNavigationType();
  // El teleprompter con ?rec=1 enciende la cámara: al volver se abre sin grabar.
  const path = loc.pathname + (loc.pathname.endsWith('/teleprompter') ? '' : loc.search);
  const base = useRef<number>(histIdx());
  const pending = useRef<number | null>(null);

  useLayoutEffect(() => {
    let y = type === 'POP' ? (heights.get(loc.key) ?? 0) : 0;
    if (boot) {
      boot = false;
      const p = isCalm() ? null : read();
      if (p && loc.pathname === '/centro' && p.path !== '/centro') {
        pending.current = p.y;
        nav(p.path, { replace: true });
        return undefined;
      }
      if (p && p.path === path) y = p.y;
    }
    if (pending.current !== null) {
      y = pending.current;
      pending.current = null;
    }
    window.scrollTo(0, 0);
    return scrollWhenReady(y);
    // Solo al cambiar de pantalla, no al cambiar filtros en la dirección.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.pathname]);

  useEffect(() => {
    let timer = 0;
    let y = window.scrollY;
    const save = () => write({ path, y, t: Date.now() });
    const onScroll = () => {
      y = window.scrollY;
      heights.set(loc.key, y);
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 250);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    const first = window.setTimeout(save, 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(first);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, [path, loc.key]);

  return () => {
    if (histIdx() > base.current) nav(-1);
    else nav(loc.pathname.replace(/\/[^/]+$/, '') || '/centro', { replace: true });
  };
}

function histIdx(): number {
  const s = window.history.state as { idx?: number } | null;
  return typeof s?.idx === 'number' ? s.idx : 0;
}

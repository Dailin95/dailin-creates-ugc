import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useToast } from '../lib/toast';
import { isOld, updateApp } from '../lib/version';
import './refresh.css';

const PULL = 74;
// Aquí jalar hacia abajo es parte del trabajo (mover, grabar) o se perdería lo que está en pantalla.
const NOT_HERE = /\/(montaje|portadas|teleprompter|sesion|grabar|grabacion|edicion|biblioteca|galeria|portafolio)(\/|$)/;

// Vuelve a cargar los datos de la pantalla y busca una versión nueva de la app.
// Si hay versión nueva, la app se recarga sola para usarla.
// En teléfono y iPad también se actualiza jalando la pantalla hacia abajo desde arriba del todo.
export function RefreshButton({ onRefresh }: { onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { pathname } = useLocation();
  const [pull, setPull] = useState(0);
  const run = useRef<() => Promise<void>>(async () => undefined);

  async function go() {
    if (busy) return;
    setBusy(true);
    if (await isOld()) {
      toast('Bajando la versión nueva…');
      return void updateApp();
    }
    onRefresh();
    toast('Datos actualizados. Ya tienes la última versión.');
    setBusy(false);
  }
  run.current = go;

  useEffect(() => {
    if (NOT_HERE.test(pathname)) return undefined;
    let [y0, x0, off, on, typed] = [0, 0, 0, false, false];
    const reset = () => { on = false; off = 0; setPull(0); };
    const start = (e: TouchEvent) => {
      const t = e.target as HTMLElement;
      on = false;
      // Con algo escrito sin guardar no se jala: actualizar lo borraría.
      if (typed || e.touches.length !== 1 || window.scrollY > 0 || !t.closest('.main') || t.closest('input,textarea,select,[role=dialog],.bk-grip,canvas,video')) return;
      for (let n: HTMLElement | null = t; n && !n.classList.contains('main'); n = n.parentElement) if (n.scrollTop > 0) return;
      on = true;
      y0 = e.touches[0].clientY;
      x0 = e.touches[0].clientX;
    };
    const move = (e: TouchEvent) => {
      if (!on) return;
      const dy = e.touches[0].clientY - y0;
      if (!off && (Math.abs(e.touches[0].clientX - x0) > Math.abs(dy) || dy < 0 || e.touches.length > 1)) return void (on = false);
      if (dy < 8 && !off) return;
      off = Math.max(1, Math.min(118, dy * 0.5));
      if (e.cancelable) e.preventDefault();
      setPull(off);
    };
    const end = () => {
      const yes = on && off >= PULL;
      reset();
      if (yes) void run.current();
    };
    const input = () => { typed = true; };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', reset);
    document.addEventListener('input', input);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', reset);
      document.removeEventListener('input', input);
    };
  }, [pathname]);

  return (
    <>
      <button type="button" className={`rf-btn${busy ? ' busy' : ''}`} onClick={() => void go()} aria-label="Actualizar y sincronizar" disabled={busy}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-3-6.7" />
          <path d="M21 3v6h-6" />
        </svg>
      </button>
      <div className={`ptr${busy ? ' busy' : ''}${pull ? ' drag' : ''}${pull >= PULL ? ' go' : ''}`} style={pull ? { transform: `translate(-50%,${pull - 60}px)`, opacity: Math.min(1, pull / 40) } : undefined} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M19 12l-7 7-7-7" /></svg>
        <span className="dots"><i /><i /><i /></span>
        <span>{busy ? 'Actualizando' : pull >= PULL ? 'Suelta para actualizar' : 'Jala para actualizar'}</span>
      </div>
    </>
  );
}

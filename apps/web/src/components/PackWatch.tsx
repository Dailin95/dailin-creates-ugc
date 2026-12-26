import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isCalm } from '../lib/boot';
import { makePacks } from '../lib/paquete';

/** Mientras grabas o editas video no se trabaja de fondo: el teléfono necesita toda su fuerza. */
const BUSY = /\/(montaje|teleprompter|sesion|grabacion|portadas)/;

/** Crea el paquete de cada video grabado y avisa cuando está listo. */
export function PackWatch() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const path = useRef(pathname);
  path.current = pathname;
  const [ready, setReady] = useState<{ id: string; title: string }[]>([]);
  const run = useRef<(force?: boolean) => void>(() => undefined);
  useEffect(() => {
    let last = 0;
    let owed = false;
    const paused = () => BUSY.test(path.current) || document.visibilityState !== 'visible';
    const go = (force = false) => {
      if (force) owed = true;
      if (isCalm() || paused() || (!owed && Date.now() - last < 60_000)) return;
      last = Date.now();
      owed = false;
      makePacks(paused).then((made) => made.length && setReady((r) => [...made.map((m) => ({ id: m.id, title: m.title })), ...r.filter((x) => !made.some((m) => m.id === x.id))])).catch(() => undefined);
    };
    run.current = go;
    const now = () => go(true);
    const back = () => go();
    const t = setTimeout(go, 4000);
    window.addEventListener('dc:grabado', now);
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(t);
      window.removeEventListener('dc:grabado', now);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  useEffect(() => run.current(), [pathname]);
  if (!ready.length || BUSY.test(pathname) || pathname.endsWith('/reutilizar')) return null;
  const one = ready.length === 1;
  return (
    <div className="upd pk-ready" role="status">
      <span>{one ? `El post y el carrusel de «${ready[0].title}» están listos.` : `Tienes post y carrusel listos de ${ready.length} temas.`}</span>
      <button type="button" onClick={() => { nav(one ? `/centro/reutilizar?p=${ready[0].id}` : '/centro/reutilizar'); setReady([]); }}>Ver</button>
      <button type="button" className="x" aria-label="Cerrar aviso" onClick={() => setReady([])}>✕</button>
    </div>
  );
}

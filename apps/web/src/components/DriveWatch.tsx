import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isCalm } from '../lib/boot';
import { restoreDrive } from '../lib/drive';
import { scanDrive, type Found } from '../lib/drivescan';

const BUSY = /\/(montaje|teleprompter|sesion|grabacion|portadas)/;
const EVERY = 5 * 60_000;

/** Mientras el Centro está abierto, mira tu Drive cada cinco minutos y avisa si entró algo nuevo. */
export function DriveWatch() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const path = useRef(pathname);
  path.current = pathname;
  const [found, setFound] = useState<Found[]>([]);
  useEffect(() => {
    let last = 0;
    const go = async () => {
      if (isCalm() || BUSY.test(path.current) || document.visibilityState !== 'visible' || Date.now() - last < EVERY - 1000) return;
      last = Date.now();
      try {
        if (!(await restoreDrive())) { last = 0; return; }
        const x = await scanDrive();
        if (x.length) setFound((o) => [...x, ...o.filter((y) => !x.some((z) => z.project === y.project))]);
      } catch { /* sin señal: se intenta en la próxima vuelta */ }
    };
    const run = () => void go();
    const t = setTimeout(run, 7000);
    const each = setInterval(run, EVERY);
    document.addEventListener('visibilitychange', run);
    const now = (e: Event) => setFound((e as CustomEvent<Found[]>).detail);
    window.addEventListener('dc:drive-nuevos', now);
    return () => {
      clearTimeout(t);
      clearInterval(each);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('dc:drive-nuevos', now);
    };
  }, []);
  if (!found.length || BUSY.test(pathname)) return null;
  const n = found.reduce((a, x) => a + x.count, 0);
  const one = found.length === 1 ? found[0] : null;
  return (
    <div className="upd pk-ready" role="status">
      <span>{n === 1 ? 'Encontré 1 video nuevo' : `Encontré ${n} videos nuevos`} en tu Drive{one ? ` para «${one.title}».` : `, en ${found.length} proyectos.`}{one?.ready && one.pieceId ? ' Ya pasó a Edición.' : ''}</span>
      <button type="button" onClick={() => { nav(one?.pieceId ? `/centro/montaje?p=${encodeURIComponent(one.project)}` : found.every((x) => x.gallery) ? '/centro/galeria' : '/centro/biblioteca'); setFound([]); }}>Ver</button>
      <button type="button" className="x" aria-label="Cerrar aviso" onClick={() => setFound([])}>✕</button>
    </div>
  );
}

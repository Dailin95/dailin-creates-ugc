import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isCalm } from '../lib/boot';
import { syncMine } from '../lib/mirror';

/** Mientras grabas o editas video, la señal y la memoria son para eso. */
const BUSY = /\/(montaje|teleprompter|sesion|grabacion|grabar)/;

/** Lleva tus diseños, fotos, letras y estilo a tus otros dispositivos, y trae lo que hiciste en ellos. */
export function MirrorWatch() {
  const { pathname } = useLocation();
  useEffect(() => {
    let t = 0;
    let last = 0;
    const paused = () => isCalm() || BUSY.test(window.location.pathname) || document.visibilityState !== 'visible';
    const go = () => {
      if (paused()) return;
      last = Date.now();
      syncMine(paused).then((news) => news && window.dispatchEvent(new Event('dc:mio-listo'))).catch(() => undefined);
    };
    const later = (ms: number) => {
      window.clearTimeout(t);
      t = window.setTimeout(go, ms);
    };
    const changed = () => later(4000);
    const back = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 60_000) later(1500);
    };
    later(6000);
    window.addEventListener('dc:mio', changed);
    window.addEventListener('online', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('dc:mio', changed);
      window.removeEventListener('online', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  // Al entrar al editor, lo del otro dispositivo aparece enseguida.
  useEffect(() => {
    if (/\/portadas$/.test(pathname)) window.dispatchEvent(new Event('dc:mio'));
  }, [pathname]);
  return null;
}

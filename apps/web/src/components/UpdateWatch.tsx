import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { firstTry, isOld, updateApp } from '../lib/version';

/** Pantallas donde una recarga sola te interrumpiría: ahí solo avisa. */
const BUSY = /\/(montaje|teleprompter|sesion|grabacion|portadas|email|biblioteca|galeria|documentos|contratos|portafolio)/;

/** Mantiene la app al día: se actualiza sola al volver a ella, o avisa si estás en medio de algo. */
export function UpdateWatch() {
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;
  const [old, setOld] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = useCallback(() => {
    setBusy(true);
    void updateApp();
  }, []);
  useEffect(() => {
    let last = 0;
    const look = async (force = false) => {
      if (document.visibilityState !== 'visible' || (!force && Date.now() - last < 60_000)) return;
      last = Date.now();
      const build = await isOld();
      if (!build) return;
      const writing = document.activeElement?.matches('input,textarea,select');
      if (!force && !writing && !BUSY.test(path.current) && firstTry(build)) go();
      else setOld(true);
    };
    const back = () => void look();
    const broken = () => setOld(true);
    void look();
    const id = setInterval(() => void isOld().then((x) => x && setOld(true)), 5 * 60_000);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('dc:old-version', broken);
    window.addEventListener('vite:preloadError', broken);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('dc:old-version', broken);
      window.removeEventListener('vite:preloadError', broken);
    };
  }, [go]);
  if (!old) return null;
  return (
    <div className="upd" role="status">
      <span>{busy ? 'Actualizando tu Centro…' : 'Hay una versión nueva de tu Centro.'}</span>
      <button type="button" disabled={busy} onClick={go}>{busy ? 'Espera' : 'Actualizar'}</button>
    </div>
  );
}

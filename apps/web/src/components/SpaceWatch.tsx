import { useEffect, useState } from 'react';
import { dropClips } from '../lib/clipcache';
import { LOST, saveAgain, unsaved } from '../lib/sesion';

/** Si el dispositivo está lleno y no guarda tu sesión: suelta las copias de clips (siguen en la nube) y, si no alcanza, avisa. */
export function SpaceWatch() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    let busy = false;
    const fix = async () => {
      if (busy || !unsaved()) return;
      busy = true;
      await dropClips();
      setFull(!(await saveAgain()));
      busy = false;
    };
    const run = () => void fix();
    window.addEventListener(LOST, run);
    run();
    return () => window.removeEventListener(LOST, run);
  }, []);
  if (!full) return null;
  return (
    <div className="upd" role="alert">
      <span>Este dispositivo está lleno y no guarda tu sesión. Lo que ves está a salvo en la nube. Libera espacio para no tener que entrar cada vez.</span>
      <button type="button" className="x" aria-label="Cerrar aviso" onClick={() => setFull(false)}>✕</button>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { markSeen, useNotices, watchNotices } from '../lib/notices';
import './bell.css';

const HERE = '/centro/avisos';
// Mientras grabas o editas la campanita se mueve, pero no te tapa la pantalla con el mensaje.
const QUIET = /\/(montaje|portadas|teleprompter|sesion|grabar|grabacion|edicion|avisos)(\/|$)/;

/** Campanita: se mueve hasta que abres el centro de notificaciones. */
export function Bell() {
  const { fresh, list } = useNotices();
  const { pathname } = useLocation();
  const go = useNavigate();
  const told = useRef(new Set<string>());
  const [tip, setTip] = useState('');
  useEffect(() => watchNotices(), []);
  const n = fresh.length;
  useEffect(() => {
    if (pathname !== HERE) return undefined;
    // Con el teléfono guardado no cuenta como visto.
    const look = () => document.visibilityState === 'visible' && markSeen();
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [pathname, n]);
  const first = fresh.find((x) => !told.current.has(x.key));
  useEffect(() => {
    if (!first || QUIET.test(pathname)) return undefined;
    // Se anuncia lo más urgente, aunque lo último en llegar sea una novedad.
    setTip(fresh[0].title);
    fresh.forEach((x) => told.current.add(x.key));
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first?.key, pathname]);
  useEffect(() => {
    if (!tip) return undefined;
    const t = window.setTimeout(() => setTip(''), 9000);
    return () => window.clearTimeout(t);
  }, [tip]);
  const show = Boolean(tip) && n > 0 && !QUIET.test(pathname);
  if (pathname.endsWith('/portafolio/vista')) return null;
  const open = () => { setTip(''); go(HERE); };
  return (
    <>
      <button type="button" className={`bell${n ? ' ring' : ''}${pathname === HERE ? ' here' : ''}`} onClick={open} aria-label={n ? `Notificaciones: ${n} ${n === 1 ? 'nueva' : 'nuevas'}` : 'Notificaciones'}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <g className="bb"><path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9z" /></g>
          <path className="bc" d="M10 20a2.2 2.2 0 0 0 4 0" />
        </svg>
        {n > 0 ? <b key={n}>{n > 9 ? '9+' : n}</b> : list.length > 0 && <i />}
      </button>
      {show && (
        <button type="button" className="bell-tip" onClick={open} role="status">
          <span>{tip}</span>
          <em>{n > 1 ? `Y ${n - 1} más. Ver qué hacer` : 'Ver qué hacer'} ›</em>
        </button>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { me } from '../lib/yo';
import './venta.css';

const HIDE = 'primeros-pasos';
/** Un Centro nuevo está vacío: qué hacer primero. Cada paso se marca solo cuando de verdad está hecho, y al terminar la tarjeta se va. */
export function Primeros() {
  const [done, setDone] = useState<boolean[] | null>(null);
  const [off, setOff] = useState(() => { try { return localStorage.getItem(HIDE) === '1'; } catch { return false; } });
  useEffect(() => {
    if (off) return;
    const n = (t: string) => supabase.from(t).select('*', { count: 'exact', head: true }).then((r) => (r.count ?? 0) > 0);
    void Promise.all([n('brand_notes'), n('scripts'), n('calendar_items'), n('claude_links')]).then((x) => setDone([Boolean(me().first), ...x]));
  }, [off]);
  if (off || !done || done.every(Boolean)) return null;
  const steps = [
    ['Pon tu nombre y tu marca', 'Salen en tus correos, diseños y documentos.', '/centro/ajustes'],
    ['Escribe tres cosas sobre ti', 'Cómo hablas, a quién le hablas y qué no quieres.', '/centro/mi-marca'],
    ['Guarda tu primer guion', 'Aunque sea corto. De ahí salen el post y el carrusel.', '/centro/guiones'],
    ['Ponle fecha', 'Un día para grabar y otro para publicar.', '/centro/calendario'],
    ['Conecta tu equipo', 'Con tu cuenta de Claude. Es opcional.', '/centro/conectar']
  ] as const;
  const next = done.indexOf(false);
  return (
    <section className="card pp" aria-label="Primeros pasos">
      <div className="in-head"><h2>Empieza por aquí</h2><button type="button" onClick={() => { try { localStorage.setItem(HIDE, '1'); } catch { /* sin almacenamiento */ } setOff(true); }}>Ocultar</button></div>
      <ol>{steps.map(([t, s, to], i) => <li key={to} className={done[i] ? 'ok' : i === next ? 'now' : ''}><Link to={to}><i aria-hidden="true">{done[i] ? '✓' : i + 1}</i><span><b>{t}</b><small>{s}</small></span>{done[i] && <em>Hecho</em>}</Link></li>)}</ol>
    </section>
  );
}

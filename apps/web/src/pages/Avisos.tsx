import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventSheet } from '../components/EventSheet';
import { KindIcon } from '../components/KindIcon';
import { PushCard } from '../components/PushCard';
import { cleanCal, hourOf, loadNotices, useNotices, type CalRow, type Notice, type Zone } from '../lib/notices';
import { recorded } from '../lib/paquete';
import { localDay } from '../lib/record';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
import { useToast } from '../lib/toast';
import './avisos.css';

const ZONES: [Zone, string][] = [
  ['ahora', 'Ahora'],
  ['hoy', 'Más tarde hoy'],
  ['pendiente', 'Se quedó pendiente'],
  ['noticias', 'Novedades'],
  ['manana', 'Para mañana']
];
const OPEN: Record<string, string> = { shoot: 'Ver guion y tomas', edit: 'Ver cómo se edita', post: 'Ver la publicación' };

/** Centro de notificaciones: qué está pasando y qué hacer con cada cosa. */
export function Avisos() {
  const toast = useToast();
  const { ready, error, list, fresh } = useNotices();
  const [sheet, setSheet] = useState('');
  const [busy, setBusy] = useState('');
  const [last, setLast] = useState<CalRow | null>(null);
  // Al abrir se marcan como vistos: «Nuevo» se queda mientras estás aquí.
  const neu = useRef(new Set<string>());
  fresh.forEach((n) => neu.current.add(n.key));
  useEffect(() => void loadNotices(), []);

  async function mark(r: CalRow, done: boolean) {
    if (busy) return;
    setBusy(r.id);
    const { error: e } = await supabase.from('calendar_items').update({ done }).eq('id', r.id);
    if (e) {
      setBusy('');
      return toast('No se pudo guardar. Prueba otra vez.', 'error');
    }
    if (r.piece_id) recorded();
    setLast(done ? r : null);
    if (!done) toast('Quedó pendiente otra vez.');
    await loadNotices();
    setBusy('');
  }

  const when = (r: CalRow) => {
    const d = new Date(r.starts_at);
    const k = localDay(d);
    return k === localDay() ? hourOf(r.starts_at) : `${d.toLocaleDateString('es', { weekday: 'long', day: 'numeric' })} · ${hourOf(r.starts_at)}`;
  };

  const card = (n: Notice) => (
    <li key={n.key} className={`av z-${n.zone}`}>
      <KindIcon kind={n.kind} on={n.zone === 'ahora'} />
      <div className="av-b">
        <h3>{n.title}{neu.current.has(n.key) && <span className="av-new">Nuevo</span>}</h3>
        <p className="av-what">{n.what}</p>
        <p className="av-todo"><b>Qué hacer:</b> {n.todo}</p>
        {n.items && n.zone !== 'manana' && (
          <ul className="av-items">
            {n.items.slice(0, 12).map((r) => (
              <li key={r.id}>
                <button type="button" className="av-ok" disabled={busy === r.id} onClick={() => void mark(r, true)} aria-label={`Ya lo hice: ${cleanCal(r.title)}`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
                </button>
                <button type="button" className="av-open" onClick={() => setSheet(r.id)}>
                  {(n.items?.length ?? 0) > 1 && <b>{cleanCal(r.title)}</b>}
                  <TypeTag id={r.piece_id} title={r.title} />
                  <span>{OPEN[r.kind] ?? 'Ver los pasos'} ›</span>
                  {(n.items?.length ?? 0) > 1 && <small>{when(r)}</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {n.items && n.items.length > 12 && <p className="av-what">Y {n.items.length - 12} más en tu calendario.</p>}
        <div className="av-act">
          {n.to && <Link className={`btn small ${n.zone === 'ahora' ? 'pink' : 'dark'}`} to={n.to}>{n.cta}</Link>}
          {n.zone === 'manana' && n.items?.map((r) => <button key={r.id} type="button" className="btn ghost small" onClick={() => setSheet(r.id)}>{(n.items?.length ?? 0) > 1 ? cleanCal(r.title) : 'Leer el guion'}</button>)}
        </div>
      </div>
    </li>
  );

  return (
    <div className="av-page">
      <h1 className="h1">Notificaciones</h1>
      <p className="lead">Qué está pasando y qué hacer. Toca el círculo cuando termines algo.</p>
      {error && <div className="error">No pude revisar tus avisos. Revisa tu internet y toca el botón de actualizar, arriba.</div>}
      {last && (
        <div className="av-undo" role="status"><span>Hecho: {cleanCal(last.title)}</span><button type="button" onClick={() => void mark(last, false)}>Deshacer</button></div>
      )}
      {!ready && !error && <div className="skeleton" />}
      {ready && list.length === 0 && (
        <div className="card av-empty"><h2>Todo al día</h2><p className="muted">No tienes nada pendiente ahora. La campanita se mueve cuando llegue algo.</p><Link className="btn ghost small" to="/centro/calendario">Ver mi calendario</Link></div>
      )}
      {ZONES.map(([z, label]) => {
        const xs = list.filter((n) => n.zone === z);
        return xs.length ? <section key={z}><h2 className="av-h">{label}</h2><ul className="av-list">{xs.map(card)}</ul></section> : null;
      })}
      <PushCard compact />
      {sheet && <EventSheet id={sheet} onClose={() => { setSheet(''); void loadNotices(); }} />}
    </div>
  );
}

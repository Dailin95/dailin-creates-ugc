import { me } from '../lib/yo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventSheet } from './EventSheet';
import { recorded } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { TypeTag } from './TypeTag';
import { localDay } from '../lib/record';
import { addDays } from '../lib/schedule';
import { useToast } from '../lib/toast';
import { calChanged } from '../lib/notices';
import { KindIcon } from './KindIcon';

type Item = { id: string; piece_id: string | null; title: string; kind: string; starts_at: string; done: boolean };
const KIND: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Fecha límite', follow_up: 'Seguimiento', other: 'Pendiente' };
const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const clean = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, '');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
const longDay = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' });
const CHEERS = ['¡Eso es! Una menos.', '¡Hecho! Se nota el avance.', `¡Bien${me().first ? `, ${me().first}` : ''}! Otra lista.`];

function Confetti({ burst }: { burst: number }) {
  const bits = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ i, left: 8 + ((i * 29) % 84), dx: ((i * 53) % 160) - 80, delay: (i % 7) * 40, c: ['#FF3E8A', '#F6D66B', '#B7C77A', '#B9C8F0', '#14110E'][i % 5], r: (i * 47) % 360 })), []);
  if (!burst) return null;
  return (
    <div className="wk-confetti" key={burst} aria-hidden="true">
      {bits.map((b) => <i key={b.i} style={{ left: `${b.left}%`, background: b.c, animationDelay: `${b.delay}ms`, ['--dx' as string]: `${b.dx}px`, ['--r' as string]: `${b.r}deg` }} />)}
    </div>
  );
}

/** Tu semana: siete días para tocar, lo de cada día y lo que ya hiciste. `rev` cambia cuando «Haz esto ahora» marcó algo. */
export function WeekCard({ rev, onChange }: { rev: number; onChange: () => void }) {
  const toast = useToast();
  const today = localDay();
  const monday = useMemo(() => {
    const n = new Date(`${today}T00:00:00`);
    return addDays(n, -((n.getDay() + 6) % 7));
  }, [today]);
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState(false);
  const [day, setDay] = useState(today);
  const [busy, setBusy] = useState('');
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('calendar_items')
      .select('id,piece_id,title,kind,starts_at,done')
      .gte('starts_at', monday.toISOString())
      .lt('starts_at', addDays(monday, 7).toISOString())
      .order('starts_at');
    setError(Boolean(e));
    if (!e) setItems((data ?? []) as Item[]);
  }, [monday]);
  useEffect(() => void load(), [load, rev]);

  async function toggle(it: Item) {
    if (busy) return;
    setBusy(it.id);
    const { error: e } = await supabase.from('calendar_items').update({ done: !it.done }).eq('id', it.id);
    if (!e) { recorded(); calChanged(); }
    setBusy('');
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    setItems((p) => (p ?? []).map((x) => (x.id === it.id ? { ...x, done: !it.done } : x)));
    if (!it.done) {
      setBurst((b) => b + 1);
      toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
    }
    onChange();
  }

  const all = items ?? [];
  const of = (k: string) => all.filter((i) => localDay(new Date(i.starts_at)) === k);
  const done = all.filter((i) => i.done).length;
  const list = of(day);

  return (
    <section className="card wk" aria-labelledby="wk-h">
      <Confetti burst={burst} />
      <div className="in-head">
        <h2 id="wk-h">Tu semana</h2>
        <Link to="/centro/plan">Ver el plan</Link>
      </div>
      {error && <p className="error">No pude cargar tu semana. Toca el botón de actualizar, arriba.</p>}
      {all.length > 0 && (
        <div className="wk-prog">
          <i role="img" aria-label={`${done} de ${all.length} hechas`}><b style={{ width: `${(done / all.length) * 100}%` }} /></i>
          <span>{done} de {all.length} hechas</span>
        </div>
      )}
      <div className="wk-days" role="group" aria-label="Días de la semana">
        {DAYS.map((d, i) => {
          const date = addDays(monday, i);
          const k = localDay(date);
          const its = of(k);
          const left = its.filter((x) => !x.done).length;
          return (
            <button key={k} type="button" className={`${k === day ? 'on' : ''}${k === today ? ' today' : ''}`} aria-pressed={k === day} aria-label={`${longDay(k)}: ${its.length ? `${left} por hacer` : 'libre'}`} onClick={() => setDay(k)}>
              <small>{d}</small>
              <b>{date.getDate()}</b>
              <i className={its.length ? (left ? `todo${k === today ? ' live' : ''}` : 'ok') : ''} />
            </button>
          );
        })}
      </div>
      {!items && !error && <div className="skeleton" />}
      {items && (
        <>
          <p className="wk-day">{day === today ? 'Hoy' : longDay(day)}</p>
          {list.length === 0 && <p className="muted wk-free">Nada agendado.</p>}
          <ul className="wk-list">
            {list.map((it) => (
              <li key={it.id} className={it.done ? 'done' : ''}>
                <button type="button" disabled={busy === it.id} aria-pressed={it.done} aria-label={`${it.done ? 'Desmarcar' : 'Marcar como hecho'}: ${it.title}`} onClick={() => void toggle(it)}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
                </button>
                {!it.done && day === today && <KindIcon kind={it.kind} on />}
                <div>
                  <button type="button" className="open-ev" onClick={() => setSheet(it.id)}>
                    <TypeTag id={it.piece_id} title={it.title} />
                    <b>{clean(it.title)}</b>
                    <small>{KIND[it.kind] ?? 'Pendiente'} · {hour(it.starts_at)}</small>
                    <em>{it.kind === 'shoot' ? 'Ver guion y tomas' : it.kind === 'edit' ? 'Ver cómo se edita' : 'Abrir'} ›</em>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {sheet && <EventSheet id={sheet} onClose={() => { setSheet(''); void load(); onChange(); }} />}
    </section>
  );
}

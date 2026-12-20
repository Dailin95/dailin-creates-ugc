import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { RecordStudio } from './RecordStudio';

type Idea = { id: string; title: string; platform: string | null; status: string };
type Shoot = { id: string; title: string; starts_at: string; done: boolean };

const COLS: readonly (readonly [string, string])[] = [
  ['scripted', 'Listo para grabar'],
  ['filmed', 'Grabada'],
  ['edited', 'Editada'],
  ['published', 'Publicada']
];

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

export function Board() {
  const toast = useToast();
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [shoots, setShoots] = useState<Shoot[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const [i, s] = await Promise.all([
      supabase.from('content_ideas').select('id,title,platform,status').in('status', COLS.map((c) => c[0])).order('updated_at', { ascending: false }),
      supabase.from('calendar_items').select('id,title,starts_at,done').eq('kind', 'shoot').eq('done', false).gte('starts_at', start.toISOString()).order('starts_at')
    ]);
    if (i.error || s.error) setError((i.error ?? s.error)?.message ?? '');
    setIdeas((i.data as Idea[] | null) ?? []);
    setShoots((s.data as Shoot[] | null) ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function move(id: string, status: string) {
    setIdeas((l) => (l ?? []).map((x) => (x.id === id ? { ...x, status } : x)));
    const { error: e } = await supabase.from('content_ideas').update({ status }).eq('id', id);
    if (e) {
      setError(e.message);
      void load();
    } else toast('Estado actualizado.');
  }

  async function finish(id: string) {
    setShoots((l) => l.filter((x) => x.id !== id));
    const { error: e } = await supabase.from('calendar_items').update({ done: true }).eq('id', id);
    if (e) {
      setError(e.message);
      void load();
    }
  }

  const days = new Map<string, Shoot[]>();
  for (const s of shoots) {
    const k = dayLabel(s.starts_at);
    days.set(k, [...(days.get(k) ?? []), s]);
  }

  return (
    <>
      <h1 className="h1">Días de grabación</h1>
      <p className="lead">Graba con teleprompter o sube tus clips, y sigue tus videos por etapa.</p>
      <RecordStudio onSaved={() => void load()} />
      {error && <div className="error">{error}</div>}
      {ideas === null && !error && <div className="skeleton" />}

      {ideas && (
        <>
          <h2 className="h2">Próximas grabaciones</h2>
          {shoots.length === 0 ? (
            <div className="empty">
              No hay grabaciones programadas. Prográmalas desde <Link to="/centro/desarrollar">Idea a guion</Link> o el <Link to="/centro/calendario">Calendario</Link>.
            </div>
          ) : (
            [...days].map(([d, list]) => (
              <div className="card" key={d}>
                <strong style={{ textTransform: 'capitalize' }}>{d}</strong>
                {list.map((s) => (
                  <label key={s.id} className="row" style={{ alignItems: 'center', gap: 10, minHeight: 44 }}>
                    <input type="checkbox" onChange={() => void finish(s.id)} />
                    <span>
                      {hour(s.starts_at)} · {s.title}
                    </span>
                  </label>
                ))}
              </div>
            ))
          )}

          {COLS.map(([k, label]) => {
            const list = ideas.filter((x) => x.status === k);
            return (
              <section key={k}>
                <h2 className="h2">
                  {label} <small>({list.length})</small>
                </h2>
                {list.length === 0 && <p className="muted">Nada en esta etapa.</p>}
                {list.map((x) => (
                  <div className="card" key={x.id}>
                    <strong>{x.title}</strong>
                    {x.platform && <p className="muted">{x.platform}</p>}
                    <select value={x.status} onChange={(e) => void move(x.id, e.target.value)} aria-label="Cambiar etapa">
                      {COLS.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </section>
            );
          })}
          <p className="muted">Las ideas sin guion siguen en <Link to="/centro/ideas">Ideas</Link>.</p>
        </>
      )}
    </>
  );
}

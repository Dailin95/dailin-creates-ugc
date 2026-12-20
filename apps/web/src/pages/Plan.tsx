import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { outfitFor } from '../lib/outfit';
import './plan.css';

type Item = { id: string; piece_id: string | null; day: string; kind: 'grabar' | 'aplicar'; title: string; done: boolean };
type Piece = { id: string; title: string; status: string; series_id: string | null };
type Script = { id: string; title: string };

const DONE_STATES = ['edit', 'ready', 'published'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const label = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const PER_DAY = 2;

export function Plan() {
  const [items, setItems] = useState<Item[]>([]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [aiIds, setAiIds] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const today = iso(new Date());
    const [i, p, s, ai] = await Promise.all([
      supabase.from('plan_items').select('id,piece_id,day,kind,title,done').gte('day', today).order('day').order('created_at'),
      supabase.from('studio_pieces').select('id,title,status,series_id'),
      supabase.from('scripts').select('id,title'),
      supabase.from('studio_series').select('id').eq('kind', 'ai_series')
    ]);
    if (i.error) setMsg('No se pudo cargar el plan.');
    else setItems((i.data ?? []) as Item[]);
    if (!p.error) setPieces((p.data ?? []) as Piece[]);
    if (!s.error) setScripts((s.data ?? []) as Script[]);
    if (!ai.error) setAiIds(new Set((ai.data ?? []).map((x: { id: string }) => x.id)));
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pieceOf = (id: string | null) => pieces.find((p) => p.id === id);
  const scriptOf = (title: string) => scripts.find((s) => s.title === title);
  // La pieza manda: si ya pasó a Edición (o más), se ve hecha aunque se haya marcado en Grabar.
  const isDone = (it: Item) => it.done || (it.kind === 'grabar' && DONE_STATES.includes(pieceOf(it.piece_id)?.status ?? ''));

  const days = useMemo(() => {
    const map = new Map<string, Item[]>();
    items.forEach((it) => map.set(it.day, [...(map.get(it.day) ?? []), it]));
    return Array.from(map.entries());
  }, [items]);

  async function build() {
    setBusy(true);
    setMsg('');
    const planned = new Set(items.filter((x) => x.piece_id).map((x) => x.piece_id));
    // Primero las piezas con guion, luego las que están en grabación sin guion.
    const cand = pieces
      .filter((p) => ['script', 'shoot'].includes(p.status) && !(p.series_id && aiIds.has(p.series_id)) && !planned.has(p.id))
      .sort((a, b) => Number(!!scriptOf(b.title)) - Number(!!scriptOf(a.title)));
    if (cand.length === 0 && items.length > 0) {
      setBusy(false);
      return setMsg('Todas las piezas en Guion y Grabación ya están en el plan.');
    }
    const start = new Date();
    const rows: Array<Omit<Item, 'id' | 'done'>> = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(start);
      day.setDate(start.getDate() + d);
      const key = iso(day);
      const have = items.filter((x) => x.day === key);
      if (!have.some((x) => x.kind === 'aplicar')) rows.push({ piece_id: null, day: key, kind: 'aplicar', title: 'Aplicar a gigs en SideShift y otras apps' });
      const free = Math.max(0, PER_DAY - have.filter((x) => x.kind === 'grabar').length);
      cand.splice(0, free).forEach((p) => rows.push({ piece_id: p.id, day: key, kind: 'grabar', title: p.title }));
    }
    if (rows.length === 0) {
      setBusy(false);
      return setMsg('No hay nada nuevo que agregar.');
    }
    const { error } = await supabase.from('plan_items').insert(rows);
    if (error) setMsg('No se pudo armar el plan.');
    await load();
    setBusy(false);
  }

  async function toggle(it: Item) {
    const next = !isDone(it);
    const { error } = await supabase.from('plan_items').update({ done: next }).eq('id', it.id);
    if (error) return setMsg('No se pudo guardar.');
    // Sincroniza la pieza: grabada pasa a Edición; deshacer la vuelve a Grabación.
    if (it.kind === 'grabar' && it.piece_id) {
      const cur = pieceOf(it.piece_id)?.status;
      if (next && (cur === 'script' || cur === 'shoot')) await supabase.from('studio_pieces').update({ status: 'edit' }).eq('id', it.piece_id);
      if (!next && cur === 'edit') await supabase.from('studio_pieces').update({ status: 'shoot' }).eq('id', it.piece_id);
    }
    await load();
  }

  async function moveTo(it: Item, day: string) {
    const { error } = await supabase.from('plan_items').update({ day }).eq('id', it.id);
    if (error) setMsg('No se pudo mover.');
    await load();
  }

  async function addOwn(day: string) {
    const title = window.prompt('¿Qué quieres agregar a este día?');
    if (!title || !title.trim()) return;
    const { error } = await supabase.from('plan_items').insert({ piece_id: null, day, kind: 'aplicar', title: title.trim() });
    if (error) setMsg('No se pudo agregar.');
    await load();
  }

  async function removeItem(it: Item) {
    const { error } = await supabase.from('plan_items').delete().eq('id', it.id);
    if (error) setMsg('No se pudo quitar.');
    await load();
  }

  async function clear() {
    if (!window.confirm('¿Vaciar el plan de los próximos días? Las piezas no se borran.')) return;
    const { error } = await supabase.from('plan_items').delete().gte('day', iso(new Date()));
    if (error) setMsg('No se pudo vaciar.');
    await load();
  }

  const next7 = Array.from({ length: 7 }, (_, d) => {
    const x = new Date();
    x.setDate(x.getDate() + d);
    return iso(x);
  });
  const todayKey = iso(new Date());
  const total = items.length;
  const hechos = items.filter(isDone).length;

  return (
    <>
      <h1 className="h1">Plan de la semana</h1>
      <p className="lead">Cada día: qué grabar con qué ponerte y a qué aplicar. Cada pieza es la de Publicaciones; al marcarla, se actualiza allí.</p>
      {msg && <div className="error">{msg}</div>}
      <div className="actions">
        <button className="btn pink" onClick={() => void build()} disabled={busy}>
          {items.length === 0 ? 'Armar mi semana' : 'Completar la semana'}
        </button>
        {items.length > 0 && (
          <button className="btn ghost" onClick={() => void clear()}>
            Vaciar plan
          </button>
        )}
      </div>
      {total > 0 && (
        <div className="pl-progress" aria-label={`${hechos} de ${total} hechos`}>
          <div style={{ width: `${Math.round((hechos / total) * 100)}%` }} />
          <small>
            {hechos} de {total} hechos
          </small>
        </div>
      )}
      {loaded && items.length === 0 && <div className="empty">Aún no hay plan. Toca «Armar mi semana»: pone hasta {PER_DAY} piezas por día, primero las que ya tienen guion.</div>}
      {days.map(([day, list]) => (
        <section key={day} className="card pl-day">
          <h2>
            {label(day)}
            {day === todayKey && <span className="pl-today">Hoy</span>}
          </h2>
          {list.map((it) => {
            const done = isDone(it);
            const sc = it.kind === 'grabar' ? scriptOf(it.title) : undefined;
            const tip = it.kind === 'grabar' ? outfitFor(it.title) : null;
            return (
              <div key={it.id} className={`pl-item${done ? ' done' : ''}`}>
                <label className="pl-check">
                  <input type="checkbox" checked={done} onChange={() => void toggle(it)} />
                  <span>
                    <b>{it.kind === 'grabar' ? 'Grabar: ' : ''}{it.title}</b>
                    {it.kind === 'grabar' && !sc && <small> · sin guion</small>}
                  </span>
                </label>
                <div className="pl-tools">
                  <select value={it.day} onChange={(e) => void moveTo(it, e.target.value)} aria-label="Mover a otro día">
                    {next7.map((d) => (
                      <option key={d} value={d}>
                        {label(d)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn ghost small" onClick={() => void removeItem(it)}>
                    Quitar
                  </button>
                </div>
                {tip && !done && (
                  <div className="pl-tip">
                    <p><b>Ropa ({tip.tipo}):</b> {tip.ropa}</p>
                    <p><b>Toma:</b> {tip.toma}</p>
                    <div className="actions">
                      {sc && (
                        <Link className="btn pink small" to={`/centro/teleprompter?s=${sc.id}&rec=1`}>
                          Grabar con teleprompter
                        </Link>
                      )}
                      <Link className="btn ghost small" to="/centro/grabar">
                        Abrir en Grabar
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" className="btn ghost small" onClick={() => void addOwn(day)}>
            + Agregar a este día
          </button>
        </section>
      ))}
    </>
  );
}

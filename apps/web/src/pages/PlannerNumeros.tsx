import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { DayPlot } from '../components/DayPlot';
import { Bars } from './Visitas';
import type { Person } from './PlannerGente';

type Row = { k: string; n: number };
type Stats = { visits: number; taps: number; asked: number; entered: number; news: number; returned: number; days: { d: string; n: number }[]; sources: Row[]; people: { id: string; saves: number; seen: string | null }[] };
const RANGES = [7, 30, 90] as const;
const people = (n: number) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
const when = (s: string | null) => (s ? new Date(s).toLocaleDateString('es', { day: 'numeric', month: 'short' }) : '');

/** Del link al planner: cuántos llegan, entran y vuelven. Solo cuenta guardados; lo que escriben no se lee. */
export function PlannerNumeros({ all }: { all: Person[] }) {
  const [range, setRange] = useState<number>(30);
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('planner_stats', { p_days: range });
    setError(Boolean(e));
    if (!e) setS((Array.isArray(data) ? data[0] : data) as Stats);
  }, [range]);
  useEffect(() => void load(), [load]);

  const who = (id: string) => { const p = all.find((x) => x.id === id); return p ? p.name || p.email : 'Persona borrada'; };
  return (
    <div className="vi">
      <div className="vi-seg" role="group" aria-label="Período">
        {RANGES.map((n) => <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>{n} días</button>)}
      </div>
      {error && <div className="error" role="alert">No pude cargar los números. <button type="button" className="btn ghost small" onClick={() => void load()}>Intentar otra vez</button></div>}
      {!s && !error && <div className="skeleton" />}
      {s && (
        <>
          <div className="vi-tiles">
            <div className="card"><small>Entraron</small><b>{s.entered}</b><span>con su correo</span></div>
            <div className="card"><small>Volvieron otro día</small><b>{s.returned}</b><span>{s.entered ? `de ${s.entered}` : ''}</span></div>
            <div className="card"><small>Quieren tus correos</small><b>{s.news}</b><span>{s.entered ? `de ${s.entered}` : ''}</span></div>
          </div>
          <DayPlot key={range} title="Entraron por día" days={s.days} label={people} />
          <div className="vi-cols">
            <Bars title="Del link al planner" total={Math.max(s.visits, s.taps, s.asked)} empty="" rows={[
              { name: 'Abrieron tu página de links', n: s.visits }, { name: 'Tocaron el planner', n: s.taps }, { name: 'Pidieron su código', n: s.asked }, { name: 'Entraron', n: s.entered }, { name: 'Volvieron otro día', n: s.returned }
            ]} />
            <Bars title="De dónde llegan" total={s.taps} rows={s.sources.map((r) => ({ name: r.k === 'Directo' ? 'Directo o sin dato' : r.k, n: r.n }))} empty="Nadie ha tocado el planner en este período." />
            <Bars title="Quién lo usa más" total={Math.max(1, ...s.people.map((p) => p.saves))} rows={s.people.slice(0, 5).map((p) => ({ name: who(p.id), note: `último uso ${when(p.seen)}`, n: p.saves }))} empty="Todavía no ha entrado nadie." />
          </div>
          <p className="muted">«Quién lo usa más» cuenta las veces que guardó algo. Lo que escribe es privado y no sale aquí. Tu propia cuenta no suma.</p>
        </>
      )}
    </div>
  );
}

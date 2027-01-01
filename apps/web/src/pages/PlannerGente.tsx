import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Pager, usePages } from '../components/Pager';
import { useToast } from '../lib/toast';
import { PlannerCorreos } from './PlannerCorreos';
import { PlannerNumeros } from './PlannerNumeros';
import './plannergente.css';

export type Person = { id: string; email: string; name: string; news: boolean; verified_at: string | null; created_at: string; sent: number[] | null };
const TABS = [['numeros', 'Analíticas'], ['lista', 'Lista'], ['correos', 'Correos']] as const;
const day = (s: string) => new Date(s).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Quién entró al planner gratis. Solo el correo y el nombre: lo que cada persona escribe no se ve desde aquí. */
export function PlannerGente() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([k]) => k === params.get('t'))?.[0] ?? 'numeros';
  const [all, setAll] = useState<Person[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('planner_people').select('id,email,name,news,verified_at,created_at,sent').order('created_at', { ascending: false }).limit(5000);
    setError(Boolean(e));
    if (!e) setAll((data ?? []) as Person[]);
  }, []);
  useEffect(() => void load(), [load]);

  const people = all ?? [];
  const inside = people.filter((p) => p.verified_at);
  const news = inside.filter((p) => p.news);
  const found = people.filter((p) => `${p.email} ${p.name}`.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = usePages(found, `planner:${q}`);

  async function erase(p: Person) {
    if (!window.confirm(`Se borran el correo ${p.email} y todo su planner. No se puede deshacer. ¿Lo borro?`)) return;
    const { error: e } = await supabase.from('planner_people').delete().eq('id', p.id);
    if (e) return toast('No se pudo borrar. Intenta otra vez.', 'error');
    toast('Borrado');
    void load();
  }
  return (
    <>
      <header className="page-head"><h1>Planner gratis</h1><p className="muted">Quién entró con su correo. Lo que cada persona escribe en su planner es privado y no sale aquí.</p></header>
      <div className="vi-seg pg-tabs" role="group" aria-label="Partes">
        {TABS.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setParams({ t: k }, { replace: true })}>{l}</button>)}
      </div>
      {error && <p className="error" role="alert">No pude cargar la lista. Toca Actualizar.</p>}
      {all && tab === 'numeros' && <PlannerNumeros all={all} />}
      {all && tab === 'correos' && <PlannerCorreos all={all} />}
      {all && tab === 'lista' && (
        <>
          <div className="pg-nums">
            <div className="card"><b>{inside.length}</b><span>{inside.length === 1 ? 'entró' : 'entraron'}</span></div>
            <div className="card"><b>{news.length}</b><span>{news.length === 1 ? 'quiere' : 'quieren'} tus correos</span></div>
          </div>
          <section className="card">
            <div className="actions">
              <button type="button" className="btn" disabled={!news.length} onClick={() => void navigator.clipboard.writeText(news.map((p) => p.email).join(', ')).then(() => toast('Correos copiados'), () => toast('No se pudo copiar.', 'error'))}>Copiar los que quieren correos</button>
            </div>
            <p className="muted">A quien no marcó «Quiero recibir ideas y novedades», no le escribas promociones.</p>
            {people.length > 5 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar correo o nombre" aria-label="Buscar correo o nombre" />}
            {found.length === 0 ? <p className="muted">{people.length ? 'Nadie con ese nombre.' : 'Todavía no ha entrado nadie.'}</p> : (
              <ul className="pg-list">
                {pages.shown.map((p) => (
                  <li key={p.id}>
                    <span><b>{p.email}</b><small>{[p.name, p.verified_at ? `Entró el ${day(p.verified_at)}` : `Pidió el código el ${day(p.created_at)} y no ha entrado`, p.news && p.verified_at ? 'Quiere correos' : ''].filter(Boolean).join(' · ')}</small></span>
                    <button type="button" className="btn ghost" onClick={() => void erase(p)} aria-label={`Borrar a ${p.email}`}>Borrar</button>
                  </li>
                ))}
              </ul>
            )}
            <Pager {...pages} />
          </section>
        </>
      )}
    </>
  );
}

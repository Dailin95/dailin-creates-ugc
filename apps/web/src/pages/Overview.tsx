import { SALE } from '../lib/edicion';
import { Primeros } from '../venta/Primeros';
import { me } from '../lib/yo';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { loadPrefs } from '../lib/prefs';
import { localDay } from '../lib/record';
import { NowCard } from '../components/NowCard';
import { HomeBoard } from './HomeBoard';
import { Folders } from '../components/Folders';
import { WeekCard } from '../components/WeekCard';
import { Wins } from '../components/Wins';
import { AGENTS, AgentFace } from '../components/AgentFace';
import { ShareLinks } from '../components/ShareLinks';
import { Icon } from '../components/Icon';
import './equipo.css';
import './overview.css';

export type Data = { brands: number; opps: number; replied: number; campaigns: number; receivable: number; review: number; inquiries: number; deadlines: { title: string; on: string }[]; pieces: Record<string, number> };

export const STAGES = [['idea', 'Ideas'], ['script', 'Guion'], ['shoot', 'Grabar'], ['edit', 'Editar'], ['ready', 'Listos'], ['published', 'Publicados']] as const;
export const QUICK = [
  ['/centro/biblioteca', 'Subir clips', 'M12 16V4M7 9l5-5 5 5M4 20h16'],
  ['/centro/montaje', 'Montaje', 'M2 6h6v12H2zM9 6h6v12H9zM16 6h6v12h-6z'],
  ['/centro/desarrollar', 'Idea a guion', 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z'],
  ['/centro/teleprompter', 'Teleprompter', 'M5 3l14 9-14 9z'],
  ['/centro/calendario', 'Calendario', 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18'],
  ['/centro/portadas', 'Portadas', 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z']
] as const;

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}
export const money = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 })}`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Overview() {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  // Lo que marcas en una tarjeta se refleja en las demás.
  const [rev, setRev] = useState(0);
  const changed = useCallback(() => setRev((r) => r + 1), []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const head = { count: 'exact' as const, head: true };
      const today = localDay();
      const soon = new Date();
      soon.setDate(soon.getDate() + 7);
      const [b, c, tx, o, p, s, pk, iq] = await Promise.all([
        supabase.from('brands').select('id', head),
        supabase.from('campaigns').select('id', head),
        supabase.from('transactions').select('amount').eq('kind', 'income').eq('status', 'pending'),
        supabase.from('opportunities').select('title,status,deadline'),
        supabase.from('studio_pieces').select('status,series_id').eq('on_hold', false).is('archived_at', null),
        supabase.from('studio_series').select('id').eq('kind', 'ai_series'),
        supabase.from('agent_packages').select('id', head).eq('status', 'review'),
        supabase.from('inquiries').select('id', head).eq('status', 'nueva')
      ]);
      if (!live) return;
      setError([b, c, tx, o, p, s, pk, iq].some((x) => x.error));
      const opps = (o.data ?? []) as { title: string; status: string; deadline: string | null }[];
      const ai = new Set(((s.data ?? []) as { id: string }[]).map((x) => x.id));
      const pieces: Record<string, number> = {};
      for (const x of (p.data ?? []) as { status: string; series_id: string | null }[]) if (!(x.series_id && ai.has(x.series_id))) pieces[x.status] = (pieces[x.status] ?? 0) + 1;
      setD({
        brands: b.count ?? 0,
        campaigns: c.count ?? 0,
        opps: opps.length,
        replied: opps.filter((x) => x.status === 'replied').length,
        receivable: ((tx.data ?? []) as { amount: number }[]).reduce((a, r) => a + Number(r.amount), 0),
        review: pk.count ?? 0,
        inquiries: iq.count ?? 0,
        deadlines: opps.filter((x) => x.deadline && x.deadline >= today && x.deadline <= localDay(soon) && x.status === 'found').sort((x, y) => String(x.deadline).localeCompare(String(y.deadline))).slice(0, 3).map((x) => ({ title: x.title, on: String(x.deadline) })),
        pieces
      });
    })();
    return () => {
      live = false;
    };
  }, [rev]);

  const date = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const n = (v: number | undefined) => (d ? v ?? 0 : '…');

  return (
    <>
      <header className="in-hero">
        <p className="in-date">{date.charAt(0).toUpperCase() + date.slice(1)}</p>
        <h1 className="display">{greeting()}, <i>{loadPrefs().name.trim() || me().first || 'bienvenida'}</i></h1>
      </header>
      {error && <p className="error" role="alert" style={{ marginTop: 14 }}>Algunos números no cargaron. Toca el botón de actualizar, arriba.</p>}

      {!SALE ? <HomeBoard d={d} rev={rev} changed={changed} /> : (
      <div className="in-cols">
        <div>
          <Primeros />
        <NowCard rev={rev} onChange={changed} />

          <Folders />

          <section className="card in-todo" aria-label="Por atender">
            <Link to="/centro/equipo">
              <span className="in-faces">{AGENTS.map((a) => <AgentFace key={a.id} id={a.id} size={34} />)}</span>
              <span><b>Tu equipo</b><small>{d?.review ? 'Esperan tu aprobación' : 'Nada por aprobar'}</small></span>
              {Boolean(d?.review) && <em>{d?.review}</em>}
            </Link>
            {Boolean(d?.inquiries) && <Link to="/centro/solicitudes"><span><b>Solicitudes nuevas</b><small>Te escribieron desde tu portafolio</small></span><em>{d?.inquiries}</em></Link>}
            {d?.deadlines.map((x) => (
              <Link key={x.title + x.on} to="/centro/oportunidades"><span><b>{x.title}</b><small>Cierra el {new Date(`${x.on}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' })}</small></span></Link>
            ))}
          </section>

          <section className="card in-videos">
            <div className="in-head"><h2>Tus videos</h2><Link to="/centro/studio">Ver todos</Link></div>
            <div className="in-stages">
              {STAGES.map(([k, l]) => (
                <Link key={k} to={`/centro/studio?etapa=${k}`} className={d && !d.pieces[k] ? 'zero' : ''}><b>{n(d?.pieces[k])}</b><small>{l}</small></Link>
              ))}
            </div>
          </section>
        </div>

        <div>
          <WeekCard rev={rev} onChange={changed} />

          <ShareLinks />

          <section className="card">
            <div className="in-head"><h2>Accesos rápidos</h2></div>
            <div className="in-quick">
              {QUICK.map(([to, l, i]) => <Link key={to} to={to}><Icon d={i} />{l}</Link>)}
            </div>
          </section>

          <section className="card">
            <div className="in-head"><h2>Tu negocio</h2></div>
            <div className="in-biz">
              <Link to="/centro/finanzas"><small>Por cobrar</small><b>{d ? money(d.receivable) : '…'}</b></Link>
              <Link to="/centro/marcas"><small>Marcas</small><b>{n(d?.brands)}</b></Link>
              <Link to="/centro/oportunidades"><small>Postulaciones</small><b>{n(d?.opps)}</b>{Boolean(d?.replied) && <i>{plural(d!.replied, 'respuesta', 'respuestas')}</i>}</Link>
              <Link to="/centro/campanas"><small>Campañas</small><b>{n(d?.campaigns)}</b></Link>
            </div>
          </section>

          <Wins rev={rev} />
        </div>
      </div>
      )}
    </>
  );
}

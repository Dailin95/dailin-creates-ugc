import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { loadPrefs } from '../lib/prefs';
import { CountUp } from '../components/CountUp';
import './overview.css';

type Data = {
  brands: number;
  campaigns: number;
  receivable: number;
  opps: Record<string, number>;
  pieces: Record<string, number>;
  series: number;
  deadlines: { title: string; on: string; kind: string }[];
  calendar: { title: string; on: string }[];
};

const PIECE_LABEL: Record<string, string> = { idea: 'Ideas', script: 'Guion', shoot: 'Grabar', edit: 'Edición', ready: 'Listas', scheduled: 'Programadas', published: 'Publicadas' };
const PIECE_ORDER = ['idea', 'script', 'shoot', 'edit', 'ready', 'scheduled', 'published'];

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

const tally = (rows: { status: string | null }[] | null) => {
  const o: Record<string, number> = {};
  for (const r of rows ?? []) o[r.status ?? '—'] = (o[r.status ?? '—'] ?? 0) + 1;
  return o;
};

const fmtDay = (d: string) => new Date(d.length <= 10 ? `${d}T00:00:00` : d).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });

export function Overview() {
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [b, c, tx, o, p, s, cal] = await Promise.all([
        supabase.from('brands').select('id', { count: 'exact', head: true }),
        supabase.from('campaigns').select('id', { count: 'exact', head: true }),
        supabase.from('transactions').select('amount').eq('kind', 'income').eq('status', 'pending'),
        supabase.from('opportunities').select('title,status,deadline'),
        supabase.from('studio_pieces').select('status'),
        supabase.from('studio_series').select('id', { count: 'exact', head: true }),
        supabase.from('calendar_items').select('title,starts_at,done').eq('done', false).gte('starts_at', new Date().toISOString()).order('starts_at').limit(5)
      ]);
      if (!alive) return;
      const oppRows = (o.data as { title: string; status: string; deadline: string | null }[] | null) ?? [];
      const calRows = ((cal.data as { title: string; starts_at: string }[] | null) ?? []).map((r) => ({ title: r.title, on: r.starts_at }));
      setD({
        brands: b.count ?? 0,
        campaigns: c.count ?? 0,
        receivable: ((tx.data as { amount: number }[] | null) ?? []).reduce((a, r) => a + Number(r.amount), 0),
        opps: tally(oppRows),
        pieces: tally(p.data as { status: string }[] | null),
        series: s.count ?? 0,
        deadlines: oppRows
          .filter((r) => r.deadline && r.deadline >= today && !['rejected', 'expired'].includes(r.status))
          .sort((x, y) => String(x.deadline).localeCompare(String(y.deadline)))
          .slice(0, 5)
          .map((r) => ({ title: r.title, on: String(r.deadline), kind: 'Postulación' })),
        calendar: calRows
      });
    })();
    return () => {
      alive = false;
    };
  }, []);

  const oppTotal = d ? Object.values(d.opps).reduce((a, v) => a + v, 0) : 0;
  const pieceTotal = d ? Object.values(d.pieces).reduce((a, v) => a + v, 0) : 0;
  const inProd = d ? (d.pieces.script ?? 0) + (d.pieces.shoot ?? 0) + (d.pieces.edit ?? 0) : 0;
  const maxBar = d ? Math.max(1, ...Object.values(d.pieces)) : 1;
  const bars = d ? [...PIECE_ORDER.filter((k) => d.pieces[k]), ...Object.keys(d.pieces).filter((k) => !PIECE_ORDER.includes(k))] : [];

  const next: { n: number; text: string; to: string }[] = [];
  if (d) {
    if (d.opps.replied) next.push({ n: d.opps.replied, text: `postulaciones ya respondieron: revísalas y contesta`, to: '/centro/oportunidades' });
    if (d.pieces.edit) next.push({ n: d.pieces.edit, text: 'piezas en edición: súbelas al Edit room', to: '/centro/edicion' });
    if (d.pieces.script) next.push({ n: d.pieces.script, text: 'piezas con guion: listas para grabar con el teleprompter', to: '/centro/teleprompter' });
    if (d.pieces.idea) next.push({ n: d.pieces.idea, text: 'ideas esperando guion', to: '/centro/studio' });
  }

  return (
    <>
      <h1 className="display">
        {greeting()}, <i>{loadPrefs().name.trim() || 'Dailin'}</i>
      </h1>
      <p className="lead">Tu negocio UGC en un solo lugar.</p>
      <button type="button" className="btn ghost small" onClick={() => window.dispatchEvent(new Event('dc:palette'))}>
        Buscar y saltar
      </button>

      <div className="ov-grid">
        <Link to="/centro/marcas" className="tile butter">
          <b>Marcas</b>
          <span className="big">{d ? <CountUp value={d.brands} /> : '…'}</span>
          <small>En tu CRM</small>
        </Link>
        <Link to="/centro/oportunidades" className="tile pink">
          <b>Postulaciones</b>
          <span className="big">{d ? <CountUp value={oppTotal} /> : '…'}</span>
          <small>{d?.opps.replied ? `${d.opps.replied} con respuesta` : 'Seguimiento'}</small>
        </Link>
        <Link to="/centro/campanas" className="tile sage">
          <b>Campañas</b>
          <span className="big">{d ? <CountUp value={d.campaigns} /> : '…'}</span>
          <small>Colaboraciones</small>
        </Link>
        <Link to="/centro/studio" className="tile sky">
          <b>Piezas</b>
          <span className="big">{d ? <CountUp value={pieceTotal} /> : '…'}</span>
          <small>{d ? `${inProd} en producción` : ''}</small>
        </Link>
        <Link to="/centro/finanzas" className="tile butter">
          <b>Por cobrar</b>
          <span className="big">{d ? <CountUp value={d.receivable} prefix="$" decimals={d.receivable % 1 ? 2 : 0} /> : '…'}</span>
          <small>Ingresos pendientes</small>
        </Link>
      </div>

      <div className="ov-cols">
        <section className="card">
          <h2 className="ov-h">Qué sigue</h2>
          {!d && <div className="skeleton" />}
          {d && next.length === 0 && <p className="muted">Nada pendiente. Crea una idea o una postulación nueva.</p>}
          {next.map((x) => (
            <Link key={x.to + x.text} to={x.to} className="ov-next">
              <b>{x.n}</b>
              <span>{x.text}</span>
            </Link>
          ))}
        </section>

        <section className="card">
          <h2 className="ov-h">Tus piezas</h2>
          {!d && <div className="skeleton" />}
          {d && bars.length === 0 && <p className="muted">Aún no hay piezas en el Studio.</p>}
          {bars.map((k) => (
            <div className="ov-bar" key={k}>
              <span>{PIECE_LABEL[k] ?? k}</span>
              <i style={{ width: `${((d?.pieces[k] ?? 0) / maxBar) * 55 + 4}%` }} />
              <b>{d?.pieces[k]}</b>
            </div>
          ))}
          {d && d.series > 0 && <p className="muted" style={{ marginTop: 12 }}>{d.series} series activas</p>}
        </section>

        <section className="card">
          <h2 className="ov-h">Próximas fechas</h2>
          {!d && <div className="skeleton" />}
          {d && d.deadlines.length + d.calendar.length === 0 && <p className="muted">Sin fechas próximas. Agrega una fecha límite a una postulación o programa algo en el calendario.</p>}
          {d?.deadlines.map((x) => (
            <div className="ov-date" key={x.title + x.on}>
              <span>{x.title}<br /><small className="muted">{x.kind}</small></span>
              <b>{fmtDay(x.on)}</b>
            </div>
          ))}
          {d?.calendar.map((x) => (
            <div className="ov-date" key={x.title + x.on}>
              <span>{x.title}<br /><small className="muted">Calendario</small></span>
              <b>{fmtDay(x.on)}</b>
            </div>
          ))}
        </section>

        <section className="card ov-metri">
          <h2 className="ov-h">Metricool</h2>
          <p className="muted">Sin conectar. Cuando crees la cuenta de Metricool de Dailin Creates UGC, aquí verás tus métricas y podrás programar publicaciones desde el calendario.</p>
        </section>
      </div>

      <h2 className="ov-h" style={{ marginTop: 26 }}>Accesos rápidos</h2>
      <div className="ov-quick">
        <Link to="/centro/biblioteca">Biblioteca<small>Sube tu material</small></Link>
        <Link to="/centro/edicion">Edit room<small>Transcribe y corta</small></Link>
        <Link to="/centro/montaje">Montaje<small>Une clips y exporta</small></Link>
        <Link to="/centro/desarrollar">Idea a guion<small>Escribe y programa</small></Link>
        <Link to="/centro/grabacion">Días de grabación<small>Tus videos por etapa</small></Link>
        <Link to="/centro/teleprompter">Teleprompter<small>Graba con guion</small></Link>
        <Link to="/centro/calendario">Calendario<small>Planea la semana</small></Link>
        <Link to="/centro/recursos">Recursos y Skills<small>Técnicas de edición</small></Link>
      </div>
    </>
  );
}

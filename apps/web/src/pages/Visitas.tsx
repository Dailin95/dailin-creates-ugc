import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './visitas.css';

type Row = { k: string | null; n: number; t?: string };
type Stats = { total: number; previous: number; today: number; contacted: number; since: string | null; days: { d: string; n: number }[]; sources: Row[]; devices: Row[]; langs: Row[]; sections: Row[]; opened: Row[]; contacts: Row[] };
const RANGES = [[7, '7 días'], [30, '30 días'], [90, '90 días']] as const;
const SECTION: Record<string, string> = { ugc: 'Videos UGC', tech: 'Tech UGC', fotos: 'Fotos y campañas', web: 'Demos web', ia: 'Contenido con IA', servicios: 'Servicios y precios', proceso: 'Proceso y preguntas', 'sobre-mi': 'Sobre mí', contacto: 'Contacto', enlaces: 'Página de links' };
const DEVICE: Record<string, string> = { telefono: 'Teléfono', tableta: 'Tableta', computadora: 'Computadora' };
const LANG: Record<string, string> = { es: 'Español', en: 'Inglés' };
const OPEN: Record<string, string> = { video: 'Video', foto: 'Foto', demo: 'Demo' };
const CONTACT: Record<string, string> = { solicitud: 'Enviaron el formulario', correo: 'Tocaron tu correo', cotizar: 'Pidieron precio', red: 'Fueron a' };
const day = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString('es', o);
const visits = (n: number) => `${n.toLocaleString('es')} ${n === 1 ? 'visita' : 'visitas'}`;

/** Lista con barra: el largo es la parte de las visitas del período. */
function Bars({ title, rows, total, empty }: { title: string; rows: { name: string; note?: string; n: number }[]; total: number; empty: string }) {
  return (
    <section className="card vi-list">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="muted">{empty}</p> : (
        <ul>
          {rows.map((r) => (
            <li key={`${r.note}${r.name}`}>
              <span><b>{r.name}</b>{r.note && <small>{r.note}</small>}</span>
              <em>{r.n.toLocaleString('es')}</em>
              <i aria-hidden="true"><u style={{ width: `${total ? Math.min(100, (r.n / total) * 100) : 0}%` }} /></i>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Visitas() {
  const [params, setParams] = useSearchParams();
  const links = params.get('de') === 'links';
  const [range, setRange] = useState<number>(30);
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const [pick, setPick] = useState<number | null>(null);

  const asked = useRef(0);
  const load = useCallback(async () => {
    const id = ++asked.current;
    const { data, error: e } = await supabase.rpc(links ? 'link_stats' : 'portfolio_stats', { p_days: range }).maybeSingle();
    if (id !== asked.current) return;
    setError(Boolean(e));
    if (!e) setS((data as Stats | null) ?? { total: 0, previous: 0, today: 0, contacted: 0, since: null, days: [], sources: [], devices: [], langs: [], sections: [], opened: [], contacts: [] });
    setPick(null);
  }, [range, links]);
  useEffect(() => void load(), [load]);

  const max = Math.max(1, ...(s?.days ?? []).map((d) => d.n));
  const on = s && pick !== null ? s.days[pick] : null;
  // Solo se compara si ya se contaba durante todo el período anterior.
  const full = !!s?.since && Date.now() - new Date(s.since).getTime() >= range * 2 * 864e5;
  const diff = s ? s.total - s.previous : 0;

  return (
    <div className="vi">
      <h1 className="h1">Visitas</h1>
      <p className="lead">{links ? 'Cuántas veces entran a tu página de links y qué tocan.' : 'Cuántas veces entran a tu portafolio y a tu página de links, y qué miran.'} Tus visitas no cuentan.</p>
      <div className="vi-seg" role="group" aria-label="Página">
        <button type="button" aria-pressed={!links} onClick={() => { setS(null); setParams({}, { replace: true }); }}>Todo</button>
        <button type="button" aria-pressed={links} onClick={() => { setS(null); setParams({ de: 'links' }, { replace: true }); }}>Página de links</button>
      </div>
      <div className="vi-seg" role="group" aria-label="Período">
        {RANGES.map(([n, l]) => <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>{l}</button>)}
      </div>
      {error && <div className="error" role="alert">No pude cargar las visitas. <button type="button" className="btn ghost small" onClick={() => void load()}>Intentar otra vez</button></div>}
      {!s && !error && <div className="skeleton" />}
      {s && !s.since && <div className="empty"><b>Todavía no hay visitas.</b><p>{links ? 'Pon tu link en la bio y aquí verás cuántos entran y qué tocan.' : 'Se cuentan desde que se publicó esta pantalla. Las de antes no quedaron registradas.'}</p></div>}
      {s?.since && (
        <>
          <div className="vi-tiles">
            <div className="card"><small>Visitas</small><b>{s.total.toLocaleString('es')}</b><span>{full ? `${diff === 0 ? 'igual que' : `${Math.abs(diff).toLocaleString('es')} ${diff > 0 ? 'más' : 'menos'} que`} los ${range} días de antes` : `desde el ${new Date(s.since).toLocaleDateString('es', { day: 'numeric', month: 'short' })}`}</span></div>
            <div className="card"><small>Hoy</small><b>{s.today.toLocaleString('es')}</b></div>
            <div className="card"><small>{links ? 'Tocaron algo' : 'Quisieron contactarte'}</small><b>{s.contacted.toLocaleString('es')}</b><span>{links ? (s.total ? `${Math.round((s.contacted / s.total) * 100)} de cada 100 visitas` : 'un botón, un video o una red') : 'formulario, correo o precio'}</span></div>
          </div>
          <section className="card vi-days">
            <div className="vi-dh"><h2>Por día</h2><p aria-live="polite">{on ? <><b>{visits(on.n)}</b> · {day(on.d, { weekday: 'short', day: 'numeric', month: 'short' })}</> : 'Toca un día'}</p></div>
            <div className="vi-plot" style={{ '--n': s.days.length } as CSSProperties} onPointerLeave={(e) => e.pointerType === 'mouse' && setPick(null)}>
              <span className="vi-max" aria-hidden="true">{max}</span>
              {s.days.map((d, i) => (
                <button key={d.d} type="button" className={pick === i ? 'on' : ''} aria-label={`${day(d.d)}: ${visits(d.n)}`} onClick={() => setPick(i)} onFocus={() => setPick(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setPick(i)}>
                  <i style={{ height: `${(d.n / max) * 100}%` }} />
                </button>
              ))}
            </div>
            <div className="vi-x" aria-hidden="true"><span>{s.days[0] && day(s.days[0].d)}</span><span>Hoy</span></div>
          </section>
          <div className="vi-cols">
            {links && <Bars title="Qué tocan" total={s.total} rows={s.opened.map((r) => ({ name: r.k ?? '', n: r.n }))} empty="Nadie ha tocado un botón todavía." />}
            <Bars title="De dónde llegan" total={s.total} rows={s.sources.map((r) => ({ name: r.k === 'Directo' ? 'Directo o sin dato' : r.k ?? '', n: r.n }))} empty="Sin visitas en este período." />
            {!links && <><Bars title="Qué partes ven" total={s.total} rows={s.sections.map((r) => ({ name: SECTION[r.k ?? ''] ?? r.k ?? '', n: r.n }))} empty="Nadie ha bajado de la portada todavía." />
            <Bars title="Qué abren" total={s.total} rows={s.opened.map((r) => ({ name: r.k ?? '', note: OPEN[r.t ?? ''], n: r.n }))} empty="Nadie ha abierto un video, foto o demo todavía." />
            <Bars title="Qué hacen para contactarte" total={s.total} rows={s.contacts.map((r) => ({ name: r.t === 'red' ? `Fueron a ${r.k}` : CONTACT[r.t ?? ''] ?? '', note: r.t === 'cotizar' ? r.k ?? '' : undefined, n: r.n }))} empty="Nada todavía." /></>}
            <Bars title="Desde qué equipo" total={s.total} rows={s.devices.map((r) => ({ name: DEVICE[r.k ?? ''] ?? '', n: r.n }))} empty="Sin visitas en este período." />
            <Bars title="En qué idioma" total={s.total} rows={s.langs.map((r) => ({ name: LANG[r.k ?? ''] ?? '', n: r.n }))} empty="Sin visitas en este período." />
          </div>
        </>
      )}
      {!SALE && <section className="card vi-me">
        <h2>Para que nunca te cuente</h2>
        <p>Este equipo ya está fuera. Si abres tu portafolio en otro navegador, entra una vez con este botón desde ahí, o abre <b>creates.thelaunchera.com/?yo=1</b>.</p>
        <div className="actions"><a className="btn dark small" href={`${import.meta.env.BASE_URL}?yo=1`} target="_blank" rel="noreferrer">Abrir sin contarme</a><Link className="btn ghost small" to="/centro/solicitudes">Ver solicitudes</Link></div>
      </section>}
    </div>
  );
}

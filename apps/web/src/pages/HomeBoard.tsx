import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { NowCard } from '../components/NowCard';
import { WeekCard } from '../components/WeekCard';
import { FotosCard } from '../components/FotosCard';
import { Folders } from '../components/Folders';
import { ShareLinks } from '../components/ShareLinks';
import { Wins } from '../components/Wins';
import { AGENTS, AgentFace } from '../components/AgentFace';
import { Icon } from '../components/Icon';
import { QUICK, STAGES, money, plural, type Data } from './Overview';
import './homeboard.css';

type Stat = { taken_on: string; days: number; followers: number | null; views: number | null; viewers: number | null; reels: number | null; posts: number | null; stories: number | null };
const COLORS = ['#F4C84A', '#F0A7BA', '#5B8FD9', '#13285A', '#9CC4EE', '#D9C3A5'];
const TYPES = [['reels', 'Reels'], ['posts', 'Posts'], ['stories', 'Historias']] as const;
const num = (x: number) => x.toLocaleString('es');

/** Anillo con cada etapa. Los números son los de sus piezas; sin piezas queda el aro vacío. */
function Ring({ pieces }: { pieces: Record<string, number> }) {
  const total = STAGES.reduce((a, [k]) => a + (pieces[k] ?? 0), 0);
  let at = 0;
  return (
    <div className="bn-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="47" className="base" />
        {STAGES.map(([k], i) => {
          const part = total ? ((pieces[k] ?? 0) / total) * 100 : 0;
          const from = at;
          at += part;
          return part ? <circle key={k} cx="60" cy="60" r="47" pathLength={100} stroke={COLORS[i]} strokeDasharray={`${Math.max(part - (part < 100 ? 2 : 0), 0.5)} 100`} strokeDashoffset={-from} /> : null;
        })}
      </svg>
      <p><b>{total}</b><small>{total === 1 ? 'video' : 'videos'}</small></p>
    </div>
  );
}

/** El inicio de Dailin como tablero de widgets (referencias del 2027-01-01). Todo sale de sus datos; lo que no hay, no se dibuja. */
export function HomeBoard({ d, rev, changed }: { d: Data | null; rev: number; changed: () => void }) {
  const [st, setSt] = useState<Stat[] | null>(null);
  useEffect(() => {
    let live = true;
    void supabase.from('account_stats').select('taken_on,days,followers,views,viewers,reels,posts,stories').order('taken_on', { ascending: false }).limit(2).then(({ data }) => {
      if (live) setSt((data ?? []) as Stat[]);
    });
    return () => { live = false; };
  }, [rev]);
  const ig = st?.[0];
  const up = ig?.followers != null && st?.[1]?.followers != null ? ig.followers - st[1].followers : null;
  const most = ig ? Math.max(1, ...TYPES.map(([k]) => ig[k] ?? 0)) : 1;
  const bars = Boolean(ig && TYPES.some(([k]) => ig[k]));
  const n = (v: number | undefined) => (d ? v ?? 0 : '…');
  return (
    <div className="bento">
      <div className="bn-now"><NowCard rev={rev} onChange={changed} /></div>
      <div className="bn-week"><WeekCard rev={rev} onChange={changed} /></div>

      <Link to="/centro/resultados" className="bn-ig" aria-label="Tu Instagram: ver resultados">
        <i aria-hidden="true" /><i aria-hidden="true" />
        <span>
          <small>Tu Instagram</small>
          {ig?.followers != null ? <><b>{num(ig.followers)}</b><em>seguidores{up ? ` · ${up > 0 ? '+' : ''}${num(up)}` : ''}</em></> : <em>{st ? 'Pon tus números' : '…'}</em>}
          {ig && <span className="bn-foot"><span>{ig.views != null ? `${num(ig.views)} vistas` : ''}</span><span>{new Date(`${ig.taken_on}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span></span>}
        </span>
      </Link>

      <section className="card bn-videos">
        <div className="in-head"><h2>Tus videos</h2><Link to="/centro/studio">Ver todos</Link></div>
        <div className="bn-stages">
          <Ring pieces={d?.pieces ?? {}} />
          <ul>{STAGES.map(([k, l], i) => <li key={k}><Link to={`/centro/studio?etapa=${k}`}><i style={{ background: COLORS[i] }} />{l}<b>{n(d?.pieces[k])}</b></Link></li>)}</ul>
        </div>
      </section>

      {bars && ig && (
        <section className="card bn-views">
          <div className="in-head"><h2>Tus vistas</h2><small>{ig.days} días</small></div>
          <div className="bn-bars">{TYPES.map(([k, l], i) => <p key={k}><b>{num(ig[k] ?? 0)}</b><i style={{ height: `${Math.max(((ig[k] ?? 0) / most) * 100, 4)}%`, background: ['linear-gradient(#5B8FD9,#13285A)', 'linear-gradient(#F8CBD6,#EDA3B7)', 'linear-gradient(#FFE58F,#F4C84A)'][i] }} /><small>{l}</small></p>)}</div>
        </section>
      )}

      <nav className="bn-biz" aria-label="Tu negocio">
        <Link to="/centro/finanzas" className="a"><small>Por cobrar</small><b>{d ? money(d.receivable) : '…'}</b></Link>
        <Link to="/centro/marcas" className="b"><small>Marcas</small><b>{n(d?.brands)}</b></Link>
        <Link to="/centro/oportunidades" className="c"><small>Postulaciones</small><b>{n(d?.opps)}</b>{Boolean(d?.replied) && <em>{plural(d!.replied, 'respuesta', 'respuestas')}</em>}</Link>
        <Link to="/centro/campanas" className="e"><small>Campañas</small><b>{n(d?.campaigns)}</b></Link>
      </nav>

      <section className="card in-todo bn-todo" aria-label="Por atender">
        <Link to="/centro/equipo">
          <span className="in-faces">{AGENTS.map((a) => <AgentFace key={a.id} id={a.id} size={36} />)}</span>
          <span><b>Tu equipo</b><small>{d?.review ? 'Esperan tu aprobación' : 'Nada por aprobar'}</small></span>
          {Boolean(d?.review) && <em>{d?.review}</em>}
        </Link>
        {Boolean(d?.inquiries) && <Link to="/centro/solicitudes"><span><b>Solicitudes nuevas</b><small>Te escribieron desde tu portafolio</small></span><em>{d?.inquiries}</em></Link>}
        {d?.deadlines.map((x) => (
          <Link key={x.title + x.on} to="/centro/oportunidades"><span><b>{x.title}</b><small>Cierra el {new Date(`${x.on}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' })}</small></span></Link>
        ))}
      </section>

      <nav className="card bn-quick" aria-label="Accesos rápidos">{QUICK.map(([to, l, i]) => <Link key={to} to={to}><span><Icon d={i} /></span>{l}</Link>)}</nav>
      <div className="bn-folds"><Folders /></div>
      <div className="bn-side"><FotosCard /><ShareLinks /><Wins rev={rev} /></div>
    </div>
  );
}

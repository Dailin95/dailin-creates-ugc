import { SALE } from '../lib/edicion';
import { me } from '../lib/yo';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { PostItem } from './PostSheet';
import { PostTile } from './PostTile';
import { lookOf, type Extra } from '../lib/mesextra';
import { nichoOf, PAPEL, type Nicho } from '../lib/nicho';
import { localDay } from '../lib/record';
import { inProfile, reviewOf, REVIEW_NAME } from '../lib/revision';

const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NICHOS: Nicho[] = ['pelo', 'piel', 'perfume', 'tech', 'otro'];
const short = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
const long = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' });
export type NewPost = { title: string; type: 'reel' | 'post' | 'carrusel'; at: string };
type Props = { month: string; posts: PostItem[]; extra: Extra | null; busy: boolean; onOpen: (id: string) => void; onReview: () => void; onMove: (p: PostItem, day: string) => void; onAdd: (n: NewPost) => Promise<boolean> };

/** El mes con sus portadas, cómo se va a ver tu perfil y lo que falta. */
export function MesVista({ month, posts, extra, busy, onOpen, onReview, onMove, onAdd }: Props) {
  const [side, setSide] = useState<'mes' | 'perfil' | 'falta'>('mes');
  const [moving, setMoving] = useState(false);
  const [pick, setPick] = useState('');
  const [over, setOver] = useState('');
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);
  const [rest, setRest] = useState(false);
  const looks = useMemo(() => new Map([...posts, ...(extra?.before ?? [])].map((p) => [p.id, lookOf(extra, p)])), [posts, extra]);
  const look = (p: PostItem) => looks.get(p.id) ?? lookOf(extra, p);
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const total = new Date(y, m, 0).getDate();
  const today = localDay();
  const grid = [...posts, ...(extra?.before ?? [])].filter(inProfile).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const trials = posts.length - posts.filter(inProfile).length;
  const wait = posts.filter((p) => reviewOf(p) === 'por').length;
  const asked = posts.filter((p) => reviewOf(p) === 'cambios').length;
  const bare = posts.filter((p) => !p.done && look(p).status === 'ready' && !p.cover_path);
  const missing = posts.filter((p) => !p.done && look(p).missing);
  const shoots = [...(extra?.turns ?? []).filter((t) => t.kind === 'shoot' && !t.done && t.starts_at >= new Date(`${today}T00:00:00`).toISOString() && localDay(new Date(t.starts_at)).startsWith(month)).reduce((a, t) => { const k = localDay(new Date(t.starts_at)); return a.set(k, (a.get(k) ?? 0) + 1); }, new Map<string, number>())].sort((a, b) => a[0].localeCompare(b[0]));
  const mix = NICHOS.map((n) => ({ n, c: posts.filter((p) => nichoOf(look(p).title, p.caption ?? '') === n).length })).filter((x) => x.c);
  const top = Math.max(1, ...mix.map((x) => x.c));

  const todo = [
    ...(wait ? [<li key="w"><button type="button" onClick={onReview}><b>{wait} {wait === 1 ? 'post' : 'posts'} por revisar</b><small>Apruébalos o di qué cambiar</small></button></li>] : []),
    ...(asked ? [<li key="a"><button type="button" onClick={onReview}><b>{asked} con cambios pedidos</b><small>Esperan que se arreglen</small></button></li>] : []),
    ...(bare.length ? [<li key="b"><button type="button" onClick={() => onOpen(bare[0].id)}><b>{bare.length} {bare.length === 1 ? 'listo' : 'listos'} sin portada aquí</b><small>Súbela y la ves en tu perfil</small></button></li>] : []),
    ...shoots.map(([k, c]) => <li key={k}><Link to="/centro/sesion"><b>Grabar {c} {c === 1 ? 'video' : 'videos'}</b><small>{long(k)}</small></Link></li>),
    ...missing.map((p) => <li key={p.id}><button type="button" onClick={() => onOpen(p.id)}><b>Falta: {look(p).missing}</b><small>{look(p).title}</small></button></li>)
  ];

  function drop(id: string, day: string) {
    setOver('');
    setPick('');
    const p = posts.find((x) => x.id === id);
    if (p && !p.done && localDay(new Date(p.starts_at)) !== day) onMove(p, day);
  }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await onAdd({ title: String(f.get('t')).trim(), type: String(f.get('k')) as NewPost['type'], at: String(f.get('w')) })) setAdding(false);
  }

  return (
    <div className="mv" data-side={side}>
      <div className="mv-sides" role="group" aria-label="Qué ver">
        {([['mes', 'Calendario'], ['perfil', 'Mi Instagram'], ['falta', 'Pendientes']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={side === k} onClick={() => setSide(k)}>{l}</button>)}
      </div>

      <section className="card mv-cal" aria-label="Calendario del mes">
        <div className="mv-bar">
          <button type="button" className="btn dark small" onClick={() => { setAdding(!adding); setMoving(false); }}>{adding ? 'Cancelar' : '+ Agregar post'}</button>
          <button type="button" className={`btn small ${moving ? 'pink' : 'ghost'}`} aria-pressed={moving} onClick={() => { setMoving(!moving); setPick(''); setAdding(false); }}>{moving ? 'Listo' : 'Mover'}</button>
        </div>
        {moving && <p className="mv-tip" role="status">{pick ? 'Ahora toca el día nuevo.' : 'Toca el post que quieres mover.'}</p>}
        {adding && (
          <form className="pm-form mv-add" onSubmit={(e) => void add(e)}>
            <label>De qué es<input name="t" required maxLength={140} /></label>
            <label>Tipo<select name="k" defaultValue="reel"><option value="reel">Reel</option><option value="carrusel">Carrusel</option><option value="post">Post</option></select></label>
            <label>Día y hora<input name="w" type="datetime-local" required defaultValue={`${today.startsWith(month) ? today : `${month}-01`}T12:00`} /></label>
            <button className="btn pink" disabled={busy}>Agregar</button>
          </form>
        )}
        <div className={`mv-grid${moving && pick ? ' picking' : ''}`}>
          {DOW.map((d, i) => <b key={i} aria-hidden="true">{d}</b>)}
          {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} className="mv-off" />)}
          {Array.from({ length: total }, (_, i) => {
            const k = `${month}-${String(i + 1).padStart(2, '0')}`;
            const its = posts.filter((p) => localDay(new Date(p.starts_at)) === k);
            return (
              <div key={k} className={`mv-day${k === today ? ' today' : ''}${over === k ? ' over' : ''}`} data-day={k} onDragOver={(e) => { e.preventDefault(); if (over !== k) setOver(k); }} onDragLeave={() => setOver('')} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData('text/plain'), k); }}>
                {moving && pick ? <button type="button" className="mv-here" aria-label={`Mover al ${long(k)}`} disabled={busy} onClick={() => drop(pick, k)} /> : null}
                <span className="mv-n">{i + 1}</span>
                {its.map((p) => (
                  <button key={p.id} type="button" className={`mv-post r-${reviewOf(p)}${pick === p.id ? ' picked' : ''}`} draggable={!p.done} onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.effectAllowed = 'move'; }} aria-label={`${look(p).title}, ${long(k)}, ${p.done ? 'publicado' : REVIEW_NAME[reviewOf(p)].toLowerCase()}`} disabled={moving && p.done} onClick={() => (moving ? setPick(p.id) : onOpen(p.id))}>
                    <PostTile post={p} look={look(p)} /><i aria-hidden="true" />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <p className="mv-key"><span><i className="r-por" />Por revisar</span><span><i className="r-cambios" />Con cambios</span><span><i className="r-ok" />Aprobado</span></p>
      </section>

      <section className="card mv-ig" aria-label="Cómo se va a ver mi Instagram">
        <header>{!SALE && <img src={`${import.meta.env.BASE_URL}retrato-links.webp`} alt="" />}<div><b>{me().handle.slice(1) || 'tu perfil'}</b><small>Así queda tu perfil con lo planeado</small></div></header>
        <div className={`mv-feed${more ? ' all' : ''}`}>
          {grid.map((p) => <button key={p.id} type="button" disabled={!posts.includes(p)} aria-label={`${look(p).title}, ${short(p.starts_at)}`} onClick={() => onOpen(p.id)}><PostTile post={p} look={look(p)} badge={p.done ? undefined : short(p.starts_at)} /></button>)}
        </div>
        {grid.length === 0 && <p className="muted">Todavía no hay posts para tu perfil este mes.</p>}
        {grid.length > 12 && !more && <button type="button" className="btn ghost small mv-more" onClick={() => setMore(true)}>Ver los {grid.length}</button>}
        {trials > 0 && <p className="muted">{trials} trial no salen aquí: no aparecen en tu perfil hasta que los compartas.</p>}
      </section>

      <section className="card mv-todo" aria-label="Pendientes del mes">
        <div><h3>Pendientes del mes</h3>
        <ul>{rest ? todo : todo.slice(0, 6)}</ul>
        {todo.length > 6 && !rest && <button type="button" className="btn ghost small mv-more" onClick={() => setRest(true)}>Ver {todo.length - 6} más</button>}
        {!todo.length && <p className="muted">Nada pendiente este mes.</p>}
        </div>
        {mix.length > 0 && <div><h3>De qué hablas</h3><div className="mv-mix">{mix.map((x) => <p key={x.n}><span>{PAPEL[x.n].label || 'Otros temas'}</span><em>{x.c}</em><i><u style={{ width: `${(x.c / top) * 100}%`, background: x.n === 'perfume' ? '#F6D66B' : x.n === 'otro' ? '#fff' : PAPEL[x.n].bg }} /></i></p>)}</div></div>}
      </section>
    </div>
  );
}

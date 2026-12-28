import { useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem } from './PostSheet';
import { PostTile } from './PostTile';
import { TypeTag } from './TypeTag';
import { lookOf, type Extra } from '../lib/mesextra';
import { isTrial } from '../lib/planmes';
import { localDay } from '../lib/record';
import { changesOf, plainNotes, reviewOf, REVIEW_NAME, setReview, type Review } from '../lib/revision';

type Show = Review | 'todos';
const FILTERS: [Show, string][] = [['por', 'Por revisar'], ['cambios', 'Con cambios'], ['ok', 'Aprobados'], ['todos', 'Todos']];
const day = (iso: string) => new Date(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const small = (iso: string) => new Date(iso).toLocaleDateString('es', { weekday: 'short', day: 'numeric' }).replace('.', '');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
const forInput = (iso: string) => { const d = new Date(iso); return `${localDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
type Props = { posts: PostItem[]; extra: Extra | null; busy: boolean; start: string; onPatch: (p: PostItem, x: Partial<PostItem>, ok: string) => Promise<boolean>; onMoveTo: (p: PostItem, iso: string) => void; onSheet: (p: PostItem) => void };

/** Post por post: la lista a un lado, el post completo al otro, y tu respuesta. */
export function MesRevisar({ posts, extra, busy, start, onPatch, onMoveTo, onSheet }: Props) {
  const [show, setShow] = useState<Show>(start ? 'todos' : 'por');
  const [sel, setSel] = useState(start);
  const [ask, setAsk] = useState<string | null>(null);
  const [cap, setCap] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const looks = useMemo(() => new Map(posts.map((p) => [p.id, lookOf(extra, p)])), [posts, extra]);
  const list = posts.filter((p) => show === 'todos' || reviewOf(p) === show);
  const at = Math.max(0, list.findIndex((p) => p.id === sel));
  const p = list[at];
  const count = (s: Show) => (s === 'todos' ? posts.length : posts.filter((x) => reviewOf(x) === s).length);
  useEffect(() => { setAsk(null); setCap(null); }, [p?.id]);
  useEffect(() => {
    const [box, on] = [strip.current, strip.current?.querySelector<HTMLElement>('[aria-current=true]')];
    if (!box || !on) return;
    box.scrollTo({ left: on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2, top: on.offsetTop - box.clientHeight / 2 + on.clientHeight / 2 });
  }, [p?.id, show]);

  const leave = () => cap === null || !p || cap === (p.caption ?? '') || window.confirm('Tienes el texto sin guardar. ¿Lo dejas?');
  const go = (id: string) => { if (leave()) setSel(id); };
  async function answer(r: Review, text = '') {
    if (!p) return;
    // Al contestar pasa sola a la siguiente de la lista.
    const next = list[at + 1]?.id ?? list[at - 1]?.id ?? '';
    if (!leave()) return;
    if (await onPatch(p, { notes: setReview(p.notes, r, text) }, r === 'ok' ? 'Aprobado' : r === 'cambios' ? 'Cambios anotados' : 'Otra vez por revisar')) { setAsk(null); if (show !== 'todos' || r === 'ok') setSel(next); }
  }

  const look = p ? looks.get(p.id) ?? lookOf(extra, p) : null;
  const state = p ? reviewOf(p) : 'por';
  const note = p ? plainNotes(p.notes) : '';
  const late = p && look ? [look.shoot, look.edit].find((t) => t && !t.done && t.starts_at >= p.starts_at) : undefined;
  let week = '';
  return (
    <div className="mr">
      <div className="pm-weeks" role="group" aria-label="Qué posts ver">
        {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} className={`chip-btn${show === k ? ' on' : ''}`} onClick={() => { if (leave()) { setShow(k); setSel(''); } }}>{l} <small>{count(k)}</small></button>)}
      </div>
      {!p || !look ? <div className="empty">{posts.length === 0 ? 'No hay posts este mes.' : show === 'por' ? 'Ya revisaste todo lo de este mes.' : 'Nada por aquí.'}</div> : (
        <div className="mr-two">
          <div className="mr-list" ref={strip} aria-label="Posts">
            {list.map((x) => {
              const d = new Date(x.starts_at);
              const k = localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
              const head = k !== week;
              week = k;
              const lk = looks.get(x.id) ?? lookOf(extra, x);
              return [
                head && <h3 key={k}>Semana del {new Date(`${k}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })}</h3>,
                <button key={x.id} type="button" aria-current={x.id === p.id} aria-label={`${lk.title}, ${day(x.starts_at)}`} onClick={() => go(x.id)}>
                  <PostTile post={x} look={lk} /><span><b>{lk.title}</b><small>{small(x.starts_at)} · {hour(x.starts_at)}</small></span><i className={`r-${reviewOf(x)}`} />
                </button>
              ];
            })}
          </div>

          <article className="card mr-post" aria-label={look.title}>
            <div className="mr-nav">
              <button type="button" className="btn ghost" aria-label="Post anterior" disabled={at === 0} onClick={() => go(list[at - 1].id)}>‹</button>
              <span role="status">Post {at + 1} de {list.length}</span>
              <button type="button" className="btn ghost" aria-label="Post siguiente" disabled={at >= list.length - 1} onClick={() => go(list[at + 1].id)}>›</button>
            </div>
            <div className="mr-top">
              <button type="button" className="mr-cover" aria-label="Cambiar la portada" onClick={() => onSheet(p)}><PostTile post={p} look={look} /></button>
              <div>
                <p className="pm-tags"><TypeTag id={p.piece_id} title={p.title} />{isTrial(p.notes) && <small className="pm-trial">Trial</small>}<small className={`mr-state r-${state}`}>{p.done ? 'Publicado' : REVIEW_NAME[state]}</small></p>
                <h2>{look.title}</h2>
                <p className="mr-when">{day(p.starts_at)}, {hour(p.starts_at)}</p>
              </div>
            </div>
            {!p.done && (ask === null ? (
              <div className="mr-act">
                {state !== 'ok' && <button type="button" className="btn pink" disabled={busy} onClick={() => void answer('ok')}>Aprobar</button>}
                {state === 'ok' && <button type="button" className="btn ghost" disabled={busy} onClick={() => void answer('por')}>Quitar aprobado</button>}
                <button type="button" className="btn ghost" disabled={busy} onClick={() => setAsk(changesOf(p.notes))}>{state === 'cambios' ? 'Editar cambios' : 'Pedir cambios'}</button>
              </div>
            ) : (
              <div className="pm-form mr-ask">
                <label>Qué quieres cambiar<textarea rows={3} value={ask} autoFocus onChange={(e) => setAsk(e.target.value)} /></label>
                <div className="actions"><button type="button" className="btn dark small" disabled={busy || !ask.trim()} onClick={() => void answer('cambios', ask)}>Guardar cambios</button><button type="button" className="btn ghost small" onClick={() => setAsk(null)}>Cancelar</button></div>
              </div>
            ))}
            {state === 'cambios' && ask === null && <p className="mr-note ask"><b>Pediste:</b> {changesOf(p.notes)}</p>}
            {late && <p className="mr-note ask"><b>Ojo:</b> toca {late.kind === 'shoot' ? 'grabarlo' : 'editarlo'} el {day(late.starts_at)}, después de publicarlo.</p>}
            {look.reel && <p className="mr-note"><b>Acompaña a:</b> {look.reel}</p>}
            {look.hook && look.hook !== look.title && <p className="mr-note"><b>Gancho:</b> {look.hook}</p>}
            {look.story && <p className="mr-note"><b>De qué va:</b> {look.story}</p>}
            {note && <p className="mr-note"><b>Nota:</b> {note}</p>}
            {look.slides.length > 0 && <div className="mr-slides" aria-label="Láminas">{look.slides.map((s, i) => <p key={i}><b>{i + 1}</b>{s.replace(/\[|\]/g, '')}</p>)}</div>}
            {look.shots.length > 0 && <details className="mr-more"><summary>Tomas ({look.shots.length})</summary><ol>{look.shots.map((s, i) => <li key={i}>{s}</li>)}</ol></details>}
            <details className="mr-more" open><summary>Texto para publicar</summary>
              {cap === null ? <><p className="pm-text">{p.caption?.trim() || 'Todavía no tiene texto.'}</p>{!p.done && <button type="button" className="btn ghost small" onClick={() => setCap(p.caption ?? '')}>Editar texto</button>}</>
                : <div className="pm-form"><label>Texto<textarea aria-label="Texto del post" rows={8} value={cap} onChange={(e) => setCap(e.target.value)} /></label><div className="actions"><button type="button" className="btn dark small" disabled={busy} onClick={() => void onPatch(p, { caption: cap }, 'Texto guardado').then((ok) => { if (ok) setCap(null); })}>Guardar texto</button><button type="button" className="btn ghost small" onClick={() => setCap(null)}>Cancelar</button></div></div>}
            </details>
            <div className="mr-end">
              {!p.done && <label>Día y hora<input type="datetime-local" key={p.id + p.starts_at} defaultValue={forInput(p.starts_at)} disabled={busy} onBlur={(e) => { const v = e.target.value; if (v && v !== forInput(p.starts_at)) onMoveTo(p, new Date(v).toISOString()); }} /></label>}
              <button type="button" className="btn dark small" onClick={() => onSheet(p)}>Abrir publicación</button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}

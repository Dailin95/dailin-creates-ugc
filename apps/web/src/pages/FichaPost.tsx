import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EventSheet } from '../components/EventSheet';
import { coverUrl } from '../components/PostSheet';
import { TypeTag } from '../components/TypeTag';
import { archivePiece, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { localDay } from '../lib/followday';
import { recorded } from '../lib/paquete';
import { pieceToScript } from '../lib/pieceScript';
import { STAGES, editScript, isDesign, nextPost, type FichaPost as Data, type Go, type Stage } from '../lib/post';
import { loadPost, startScript } from '../lib/poststore';
import { planPublish } from '../lib/publishPlan';
import { findSlots } from '../lib/slots';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { ScriptBody } from './Scripts';
import './studio.css';
import './scripts.css';
import './ofertas.css';
import './ficha.css';

const WORD: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Entregar', follow_up: 'Seguimiento', other: 'Pendiente' };
const nice = (at: string) => new Date(at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

/** La ficha de un post: su guion, sus fechas, su diseño y su video, y qué toca ahora. */
export function FichaPost() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [q, setQ] = useSearchParams();
  const toast = useToast();
  const [f, setF] = useState<Data | null | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [open, setOpen] = useState('');

  const load = useCallback(async () => {
    try {
      const x = await loadPost(id);
      setF(x);
      setNotes(x?.post.notes ?? '');
      setError('');
    } catch {
      setError('No pude abrir este post. Revisa tu internet y prueba otra vez.');
    }
  }, [id]);
  useEffect(() => { setF(undefined); void load(); }, [load]);

  const back = <button type="button" className="btn ghost small" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/centro/studio'))}>‹ Volver</button>;
  if (error && !f) return <div className="fm">{back}<div className="empty fm-gap">{error} <button type="button" className="btn ghost small" onClick={() => void load()}>Probar otra vez</button></div></div>;
  if (f === undefined) return <div className="fm">{back}<p className="muted">Cargando…</p></div>;
  if (f === null) return <div className="fm">{back}<div className="empty fm-gap">Ese post ya no está.</div></div>;

  const { post: p, guion: g } = f;
  const design = isDesign(p.format);
  const slots = g ? findSlots([g.hook, g.body, g.cta].filter(Boolean).join('\n')) : [];
  const next = nextPost(f, slots);
  const pub = f.fechas.find((x) => x.kind === 'post');
  const cover = coverUrl(pub?.cover_path ?? null) || f.final?.thumbnail || '';
  const caption = pub?.caption?.trim() || (design ? p.notes?.trim() : '') || '';

  const tabs: [string, string][] = [['guion', design ? 'Texto' : 'Guion'], ...(p.campaign ? [['marca', 'La marca'] as [string, string]] : []), ...(p.on_hold ? [] : [['fechas', 'Fechas'], ['video', design ? 'Diseño' : 'Video']] as [string, string][]), ...(design ? [] : [['notas', 'Notas'] as [string, string]])];
  const tab = tabs.find(([k]) => k === q.get('t'))?.[0] ?? (p.on_hold || !['edit', 'ready', 'published'].includes(p.status) ? 'guion' : 'video');

  async function run(job: () => Promise<string | void>) {
    setBusy(true);
    try {
      const say = await job();
      if (say) toast(say);
      await load();
    } catch {
      toast('No se pudo guardar. Prueba otra vez.', 'error');
    }
    setBusy(false);
  }
  const setStage = (status: Stage) => run(async () => {
    const { error: e } = await supabase.from('studio_pieces').update({ status }).eq('id', p.id);
    if (e) throw new Error(e.message);
    if (status === 'edit' || status === 'ready') recorded();
    return status === 'ready' ? planPublish(p.id, p.title) : 'Guardado';
  });
  /** Aprueba el guion: pasa a la etapa que toca y toma fecha de grabar. */
  const approve = () => run(async () => {
    const r = await pieceToScript(p);
    if (!r.ok) throw new Error(r.msg);
    return r.msg;
  });
  async function write() {
    setBusy(true);
    try { nav(editScript(await startScript(p))); } catch { toast('No pude crear el guion. Prueba otra vez.', 'error'); setBusy(false); }
  }
  async function archive() {
    const ok = await archivePiece(p.id);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (ok) await load();
  }
  const go = (x: Go | undefined, look: string) => {
    if (!x) return null;
    if (x.to) return <Link className={`btn small ${look}`} to={x.to}>{x.label}</Link>;
    const act = x.act;
    return <button type="button" className={`btn small ${look}`} disabled={busy} onClick={() => (act === 'write' ? void write() : act === 'fit' ? void approve() : act ? void setStage(act) : pub && setOpen(pub.id))}>{x.label}</button>;
  };

  return (
    <div className="fm">
      {back}
      <header className="fm-head">
        <div>
          <p className="fp-tags">
            {p.on_hold ? <span className="st-tag fp-hold">En espera</span> : null}
            {(p.campaign ?? p.series) && <span className="st-tag">{p.campaign ? 'De marca' : p.series?.name}</span>}
            <TypeTag id={p.id} title={p.title} />
          </p>
          <h1 className="h1">{p.title}</h1>
          {p.hook && p.hook !== p.title && <p className="muted">{p.hook}</p>}
        </div>
        {!p.on_hold && <label>Etapa<select value={p.status} disabled={busy} onChange={(e) => void setStage(e.target.value as Stage)}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
      </header>

      <section className="card fm-next" aria-label="Lo que toca ahora">
        <small>Lo que toca ahora</small>
        <h2>{next.title}</h2>
        <p>{next.why}</p>
        <div className="actions">{go(next.main, 'dark')}{go(next.also, 'ghost')}</div>
      </section>

      <div className="of-tabs fm-tabs" role="tablist" aria-label="Partes del post">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setQ((x) => { const n = new URLSearchParams(x); n.set('t', k); return n; }, { replace: true })}>{l}</button>)}
      </div>
      {tab === 'guion' && (
        <div role="tabpanel">
          {!design && (
            <section className="card">
              <h2>Guion</h2>
              {g ? (
                <>
                  <div className="actions fp-top">
                    <Link className="btn pink small" to={editScript(g.id)}>Editar guion</Link>
                    {!p.on_hold && <Link className="btn ghost small" to={`/centro/teleprompter?s=${g.id}`}>Leerlo</Link>}
                  </div>
                  {g.hook && <p><b>{g.hook}</b></p>}
                  <ScriptBody body={g.body} cta={g.cta} />
                </>
              ) : (
                <>
                  <p className="muted">Todavía no tiene guion.</p>
                  <button type="button" className="btn pink small" disabled={busy} onClick={() => void write()}>Escribir el guion</button>
                </>
              )}
            </section>
          )}
          {design && (
            <section className="card">
              <h2>Texto del post</h2>
              {caption ? <p className="fm-text">{caption}</p> : <p className="muted">Todavía no tiene texto.</p>}
              <div className="actions"><Link className="btn pink small" to={`/centro/publicaciones?p=${p.id}`}>Editar textos y diseño</Link></div>
            </section>
          )}
        </div>
      )}
      {tab === 'marca' && (
        <div role="tabpanel">
          {p.campaign && (
            <section className="card">
              <h2>La marca</h2>
              <p><b>{p.campaign.title}</b></p>
              {p.campaign.brief && <details><summary>Ver lo que pide</summary><p className="fm-text">{p.campaign.brief}</p></details>}
              {p.campaign.brand_id && <div className="actions"><Link className="btn ghost small" to={`/centro/marcas/${p.campaign.brand_id}`}>Abrir la marca</Link></div>}
            </section>
          )}
        </div>
      )}
      {tab === 'fechas' && (
        <div role="tabpanel">
          {!p.on_hold && (
            <section className="card">
              <h2>Fechas</h2>
              {!f.fechas.length && <p className="muted">Todavía no tiene fechas.</p>}
              {f.fechas.map((x) => (
                <button key={x.id} type="button" className="fm-row fp-date" onClick={() => setOpen(x.id)}>
                  <span><b>{WORD[x.kind] ?? 'Pendiente'}</b><small>{nice(x.starts_at)}</small></span>
                  <em>{x.done ? 'Hecho' : localDay(new Date(x.starts_at)) < localDay() ? 'Atrasado' : 'Abrir'}</em>
                </button>
              ))}
            </section>
          )}
          {!p.on_hold && !p.archived_at && p.status !== 'published' && <button type="button" className="btn ghost small" onClick={() => void archive()}>No lo voy a hacer: archivar</button>}
        </div>
      )}
      {tab === 'video' && (
        <div role="tabpanel">
          {!p.on_hold && (
            <section className="card">
              <h2>{design ? 'Diseño' : 'Video y post'}</h2>
              <div className="fp-media">
                {cover && <img src={cover} alt={`Portada de ${p.title}`} loading="lazy" />}
                <div>
                  {!design && <p className="muted">{f.final ? 'El video está terminado.' : f.clips.length ? `${f.clips.length} ${f.clips.length === 1 ? 'video grabado' : 'videos grabados'}.` : 'Todavía no hay video grabado.'}</p>}
                  {f.final?.drive_web_link && <a className="fm-row" href={f.final.drive_web_link} target="_blank" rel="noreferrer"><span><b>Video terminado</b></span><em>Drive</em></a>}
                  {f.clips.filter((x) => x.drive_web_link).map((x) => <a key={x.id} className="fm-row" href={x.drive_web_link as string} target="_blank" rel="noreferrer"><span><b>{x.filename ?? 'Clip'}</b></span><em>Drive</em></a>)}
                </div>
              </div>
              {!design && caption && <><h3 className="fp-h3">Texto para publicar</h3><p className="fm-text">{caption}</p></>}
              <div className="actions">
                {!design && (f.final || p.project_name) && <Link className="btn dark small" to={f.final ? `/centro/montaje?v=${f.final.id}` : `/centro/montaje?p=${encodeURIComponent(p.project_name ?? '')}`}>Abrir en Montaje</Link>}
                {!design && g && <Link className="btn ghost small" to={`/centro/reutilizar?p=${p.id}&v=todo`}>Su post y carrusel</Link>}
                <Link className="btn ghost small" to={`/centro/publicaciones?p=${p.id}`}>{design ? 'Abrir el diseño' : 'Portada y ganchos'}</Link>
              </div>
            </section>
          )}
        </div>
      )}
      {tab === 'notas' && (
        <div role="tabpanel">
          {!design && (
            <section className="card">
              <h2>Mis notas</h2>
              <label className="fm-form">Solo las ves tú<textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
              <div className="actions">
                <button type="button" className="btn dark small" disabled={busy || notes.trim() === (p.notes ?? '').trim()} onClick={() => void run(async () => { const r = await supabase.from('studio_pieces').update({ notes: notes.trim() || null }).eq('id', p.id); if (r.error) throw new Error(r.error.message); return 'Notas guardadas'; })}>Guardar notas</button>
              </div>
            </section>
          )}
        </div>
      )}
      {open && <EventSheet id={open} onClose={() => { setOpen(''); void load(); }} />}
    </div>
  );
}

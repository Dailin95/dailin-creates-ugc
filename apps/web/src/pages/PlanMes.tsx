import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { localDay } from '../lib/record';
import { usePieceType } from '../lib/piecetype';
import { TypeTag } from '../components/TypeTag';
import { PostSheet, type PostItem } from '../components/PostSheet';
import { isTrial, monthName, monthOf, partBody, readPart, setTrial, shiftMonth, type PlanPart } from '../lib/planmes';
import './planmes.css';

type Edit = { id: string; title: string; text: string };
const COLS = 'id,piece_id,title,kind,starts_at,done,notes,cover_path,video_url,caption,account_id,campaign_id';
const clean = (t: string) => t.replace(/^Publicar:\s*/i, '');
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
const dayName = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' });
/** Lo que espera la casilla de fecha y hora, en la hora de tu teléfono. */
const forInput = (iso: string) => { const d = new Date(iso); return `${localDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** El mes en un solo lugar: la estrategia por partes y todos los posts. Todo se cambia aquí mismo. */
export function PlanMes() {
  const toast = useToast();
  const typeOf = usePieceType();
  const [month, setMonth] = useState<string | null>(null);
  const [parts, setParts] = useState<PlanPart[] | null>(null);
  const [posts, setPosts] = useState<PostItem[] | null>(null);
  const [tab, setTab] = useState<'plan' | 'posts'>('plan');
  const [open, setOpen] = useState('');
  const [edit, setEdit] = useState<Edit | null>(null);
  const [week, setWeek] = useState(0);
  const [sheet, setSheet] = useState<PostItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadParts = useCallback(async () => {
    const { data, error: e } = await supabase.from('brand_notes').select('id,body').eq('section', 'estrategia').order('created_at').order('id');
    if (e) return setError('No pude cargar tu plan. Revisa tu internet y toca «Actualizar» arriba.');
    const all = ((data ?? []) as { id: string; body: string }[]).flatMap((n) => readPart(n) ?? []);
    setParts(all);
    // Abre el mes en que estás; si todavía no tiene plan, el próximo que sí lo tenga.
    setMonth((m) => {
      if (m) return m;
      const now = monthOf();
      return all.some((p) => p.month === now) ? now : [...new Set(all.map((p) => p.month))].sort().find((x) => x > now) ?? now;
    });
    return undefined;
  }, []);
  const loadPosts = useCallback(async (m: string) => {
    const [y, n] = m.split('-').map(Number);
    const { data, error: e } = await supabase.from('calendar_items').select(COLS).eq('kind', 'post').gte('starts_at', new Date(y, n - 1, 1).toISOString()).lt('starts_at', new Date(y, n, 1).toISOString()).order('starts_at');
    if (e) return setError('No pude cargar los posts. Revisa tu internet y toca «Actualizar» arriba.');
    setPosts((data ?? []) as PostItem[]);
    return undefined;
  }, []);
  useEffect(() => void loadParts(), [loadParts]);
  useEffect(() => { if (month) void loadPosts(month); }, [month, loadPosts]);

  function go(by: number) {
    if (!month || (edit && !window.confirm('Tienes un cambio sin guardar. ¿Lo dejas?'))) return;
    setEdit(null);
    setOpen('');
    setPosts(null);
    setWeek(0);
    setMonth(shiftMonth(month, by));
  }
  async function save() {
    if (!edit || !month) return;
    if (!edit.title.trim() || !edit.text.trim()) return toast('Escribe el título y el texto.', 'error');
    setBusy(true);
    const body = partBody(month, edit.title, edit.text);
    const { error: e } = edit.id
      ? await supabase.from('brand_notes').update({ body, updated_at: new Date().toISOString() }).eq('id', edit.id)
      : await supabase.from('brand_notes').insert({ section: 'estrategia', body });
    setBusy(false);
    if (e) return toast('No se pudo guardar', 'error');
    setEdit(null);
    toast('Guardado');
    return loadParts();
  }
  async function remove(p: PlanPart) {
    if (!window.confirm(`¿Borrar «${p.title}» del plan?`)) return;
    const { error: e } = await supabase.from('brand_notes').delete().eq('id', p.id);
    if (e) return toast('No se pudo borrar', 'error');
    toast('Borrado');
    await loadParts();
  }
  async function patch(it: PostItem, p: Partial<PostItem>, ok: string) {
    setBusy(true);
    const { error: e } = await supabase.from('calendar_items').update(p).eq('id', it.id);
    setBusy(false);
    if (e) return toast('No se pudo guardar', 'error');
    toast(ok);
    if (month) await loadPosts(month);
    return undefined;
  }

  const mine = (parts ?? []).filter((p) => p.month === month);
  const list = useMemo(() => posts ?? [], [posts]);
  const isReel = (p: PostItem) => (typeOf({ id: p.piece_id, title: p.title }) ?? 'reel') === 'reel';
  // Por semanas de lunes a domingo, para que la lista no crezca hacia abajo.
  const weeks = useMemo(() => {
    const by = new Map<string, PostItem[]>();
    for (const p of list) {
      const d = new Date(p.starts_at);
      const k = localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
      by.set(k, [...(by.get(k) ?? []), p]);
    }
    return [...by.values()];
  }, [list]);
  useEffect(() => {
    const today = localDay();
    const i = weeks.findIndex((w) => localDay(new Date(w[w.length - 1].starts_at)) >= today);
    setWeek((x) => (x < weeks.length && x > 0 ? x : Math.max(0, i)));
  }, [weeks]);
  const shown = weeks[Math.min(week, weeks.length - 1)] ?? [];
  const days = [...new Set(shown.map((p) => localDay(new Date(p.starts_at))))];
  const range = (w: PostItem[]) => { const a = new Date(w[0].starts_at).getDate(), b = new Date(w[w.length - 1].starts_at).getDate(); return a === b ? `${a}` : `${a} al ${b}`; };

  const form = edit && (
    <div className="pm-form">
      <label>Título<input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
      <label>Qué dice<textarea rows={Math.min(18, Math.max(6, edit.text.split('\n').length + 2))} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} /></label>
      <div className="actions">
        <button type="button" className="btn dark" disabled={busy} onClick={() => void save()}>Guardar</button>
        <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
      </div>
    </div>
  );

  return (
    <div className="pm">
      <h1 className="h1">Plan del mes</h1>
      <p className="lead">Tu estrategia y tus posts, mes por mes. Todo se cambia aquí y tu equipo lo lee.</p>
      {error && <div className="error">{error}</div>}
      {!month && !error && <div className="skeleton" />}
      {month && (
        <>
          <div className="pm-month">
            <button type="button" className="btn ghost" aria-label="Mes anterior" onClick={() => go(-1)}>‹</button>
            <h2>{monthName(month)}</h2>
            <button type="button" className="btn ghost" aria-label="Mes siguiente" onClick={() => go(1)}>›</button>
          </div>
          <p className="pm-sum" role="status">{posts ? `${list.length} posts · ${list.filter((p) => isTrial(p.notes)).length} como trial · ${list.filter((p) => p.done).length} publicados` : 'Cargando…'}</p>
          <div className="mm-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'plan'} className={`chip-btn${tab === 'plan' ? ' on' : ''}`} onClick={() => setTab('plan')}>Mi estrategia</button>
            <button type="button" role="tab" aria-selected={tab === 'posts'} className={`chip-btn${tab === 'posts' ? ' on' : ''}`} onClick={() => setTab('posts')}>Mis posts</button>
          </div>

          {tab === 'plan' && (
            <>
              {mine.length === 0 && !edit && <div className="empty">Todavía no hay plan para {monthName(month)}. Se arma con los números del mes anterior.</div>}
              {mine.map((p) => (
                <section key={p.id} className="card pm-part">
                  {edit?.id === p.id ? form : (
                    <>
                      <button type="button" className="pm-head" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}><b>{p.title}</b><span aria-hidden="true">{open === p.id ? '–' : '+'}</span></button>
                      {open === p.id && (
                        <>
                          <p className="pm-text">{p.text}</p>
                          <div className="actions">
                            <button type="button" className="btn dark small" disabled={Boolean(edit)} onClick={() => setEdit({ id: p.id, title: p.title, text: p.text })}>Editar</button>
                            <button type="button" className="btn ghost small" onClick={() => void remove(p)}>Borrar</button>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </section>
              ))}
              {edit && !edit.id ? <section className="card pm-part">{form}</section> : !edit && <button type="button" className="btn pink" onClick={() => setEdit({ id: '', title: '', text: '' })}>+ Agregar una parte</button>}
              <p className="pm-foot"><Link to="/centro/resultados">Anotar mis números en Resultados ›</Link></p>
            </>
          )}

          {tab === 'posts' && (
            <>
              {posts && list.length === 0 && <div className="empty">No hay posts en {monthName(month)}. Se agregan desde el <Link to="/centro/calendario">Calendario</Link>.</div>}
              {weeks.length > 1 && (
                <div className="pm-weeks" role="group" aria-label="Semana">
                  {weeks.map((w, i) => <button key={w[0].id} type="button" aria-pressed={i === week} className={`chip-btn${i === week ? ' on' : ''}`} onClick={() => setWeek(i)}>{range(w)}</button>)}
                </div>
              )}
              {days.map((d) => (
                <section key={d} className="card pm-day">
                  <h3>{dayName(d)}</h3>
                  {shown.filter((p) => localDay(new Date(p.starts_at)) === d).map((p) => (
                    <div key={p.id} className={`pm-post${p.done ? ' done' : ''}`}>
                      <button type="button" className="pm-open" onClick={() => setSheet(p)}>
                        <span className="pm-tags"><small>{hour(p.starts_at)}</small><TypeTag id={p.piece_id} title={p.title} />{isTrial(p.notes) && <small className="pm-trial">Trial</small>}</span>
                        <b>{clean(p.title)}</b>
                      </button>
                      {!p.done && (
                        <details className="pm-more">
                          <summary>Cambiar</summary>
                          <div className="pm-tools">
                            <label>Día y hora<input type="datetime-local" key={p.starts_at} defaultValue={forInput(p.starts_at)} disabled={busy} onBlur={(e) => { const v = e.target.value; if (v && v !== forInput(p.starts_at)) void patch(p, { starts_at: new Date(v).toISOString() }, 'Movido'); }} /></label>
                            {isReel(p) && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void patch(p, { notes: setTrial(p.notes, !isTrial(p.notes)) }, isTrial(p.notes) ? 'Sale normal' : 'Va como trial reel')}>{isTrial(p.notes) ? 'Quitar de trial' : 'Pasar a trial'}</button>}
                          </div>
                        </details>
                      )}
                    </div>
                  ))}
                </section>
              ))}
            </>
          )}
        </>
      )}
      {sheet && <PostSheet item={sheet} onClose={() => setSheet(null)} onArchived={() => month && void loadPosts(month)} onChange={(it) => { setSheet(it); setPosts((l) => (l ?? []).map((x) => (x.id === it.id ? it : x))); }} />}
    </div>
  );
}

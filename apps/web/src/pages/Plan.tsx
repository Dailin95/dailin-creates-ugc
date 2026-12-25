import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventSheet } from '../components/EventSheet';
import { recorded } from '../lib/paquete';
import { platformName, useAccounts } from '../lib/accounts';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
import { usePieceType } from '../lib/piecetype';
import { outfitFor } from '../lib/outfit';
import { localDay } from '../lib/record';
import { addDays, DEFAULT_RHYTHM, fillPlan, loadRhythm, schedulePieces, WEEKS, withTime, type Rhythm } from '../lib/schedule';
import { PostSheet, type PostItem } from '../components/PostSheet';
import { useToast } from '../lib/toast';
import './plan.css';

type Ev = PostItem & { piece_id: string | null };
type Task = { id: string; day: string; title: string; done: boolean };

const COLS = 'id,piece_id,title,kind,starts_at,done,notes,cover_path,video_url,caption,account_id,campaign_id';
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NAME: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Entrega', follow_up: 'Seguimiento', other: 'Otro' };
const ORDER = ['shoot', 'edit', 'post', 'deadline', 'follow_up', 'other'];
const dayOf = (e: { starts_at: string }) => localDay(new Date(e.starts_at));
const long = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
const short = (d: Date) => d.toLocaleDateString('es', { day: 'numeric', month: 'short' });
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
const clean = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, '');

export function Plan() {
  const kindOf = usePieceType();
  const toast = useToast();
  const [evs, setEvs] = useState<Ev[] | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [rhythm, setRhythm] = useState<Rhythm>(DEFAULT_RHYTHM);
  const [week, setWeek] = useState(0);
  const [showRhythm, setShowRhythm] = useState(false);
  const [sheet, setSheet] = useState<Ev | null>(null);
  const [openEv, setOpenEv] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const accounts = useAccounts();
  const accountOf = (e: Ev) => { const a = accounts.find((x) => x.id === e.account_id); return a ? `@${a.handle} · ${platformName(a.platform)}` : null; };

  const today = localDay();
  const monday = useMemo(() => {
    const n = new Date(`${today}T00:00:00`);
    return addDays(n, -((n.getDay() + 6) % 7));
  }, [today]);

  const load = useCallback(async () => {
    try {
      const [c, t, r] = await Promise.all([
        supabase.from('calendar_items').select(COLS).order('starts_at'),
        supabase.from('plan_items').select('id,day,title,done').eq('kind', 'aplicar').gte('day', localDay(monday)).order('created_at'),
        loadRhythm()
      ]);
      const bad = c.error ?? t.error;
      if (bad) throw new Error(bad.message);
      setEvs((c.data ?? []) as Ev[]);
      setTasks((t.data ?? []) as Task[]);
      setRhythm(r);
      setError('');
    } catch {
      setError('No pude cargar el plan. Revisa tu internet y toca «Actualizar» arriba.');
    }
  }, [monday]);
  useEffect(() => void load(), [load]);

  const all = evs ?? [];
  const late = Array.from(new Set(all.filter((e) => e.piece_id && !e.done && dayOf(e) < today).map((e) => e.piece_id as string)));
  const open = Array.from(new Set(all.filter((e) => e.piece_id && !e.done).map((e) => e.piece_id as string)));
  const weeks = Array.from({ length: WEEKS + 2 }, (_, i) => addDays(monday, i * 7));
  const from = localDay(weeks[week]);
  const to = localDay(addDays(weeks[week], 7));
  const inWeek = all.filter((e) => dayOf(e) >= from && dayOf(e) < to);
  const weekTasks = tasks.filter((t) => t.day >= from && t.day < to);
  const days = Array.from({ length: 7 }, (_, i) => localDay(addDays(weeks[week], i))).filter((d) => d >= today || inWeek.some((e) => dayOf(e) === d) || weekTasks.some((t) => t.day === d));
  const count = (k: string) => {
    const l = inWeek.filter((e) => e.kind === k);
    return `${l.filter((e) => e.done).length} de ${l.length}`;
  };
  const undone = (id: string | null, kind: string) => all.find((e) => e.piece_id === id && e.kind === kind && !e.done);
  // Avisa si una fecha movida a mano deja la publicación antes de la grabación o de la edición.
  const clash = (e: Ev) => e.kind === 'post' && !e.done && e.piece_id !== null && ['shoot', 'edit'].some((k) => { const x = undone(e.piece_id, k); return x !== undefined && x.starts_at > e.starts_at; });

  async function run(job: () => Promise<string>) {
    setBusy(true);
    try {
      toast(await job());
    } catch {
      toast('No se pudo guardar. Prueba otra vez.', 'error');
    }
    await load();
    setBusy(false);
  }
  const build = () => run(async () => {
    const n = await fillPlan();
    return n ? `Listo: ${n} ${n === 1 ? 'video' : 'videos'} con fecha para grabar, editar y publicar.` : 'No quedan guiones listos sin fecha para estas semanas.';
  });
  const again = (ids: string[]) => run(async () => {
    await schedulePieces(ids);
    return 'Fechas nuevas puestas.';
  });

  async function saveRhythm(r: Rhythm) {
    const prev = rhythm;
    setRhythm(r);
    const { data: u } = await supabase.auth.getUser();
    const { error: e } = await supabase.from('plan_settings').upsert({ ...r, owner_id: u.user?.id, updated_at: new Date().toISOString() });
    if (e) {
      setRhythm(prev);
      toast('No se pudo guardar tu ritmo.', 'error');
    }
  }
  const write = (q: PromiseLike<{ error: unknown }>, ok = 'Guardado') => run(async () => {
    const { error: e } = await q;
    if (e) throw e;
    recorded();
    return ok;
  });
  const toggle = (e: Ev) => write(supabase.from('calendar_items').update({ done: !e.done }).eq('id', e.id), e.done ? 'Desmarcado' : e.piece_id ? 'Hecho. La pieza pasó de etapa.' : 'Hecho');
  const move = (e: Ev, d: string) => {
    if (!d) return;
    const t = new Date(e.starts_at);
    void write(supabase.from('calendar_items').update({ starts_at: withTime(new Date(`${d}T00:00:00`), `${t.getHours()}:${t.getMinutes()}`).toISOString() }).eq('id', e.id), `Movido al ${long(d)}`);
  };
  function drop(e: Ev) {
    const text = e.piece_id ? `¿Sacar «${clean(e.title)}» del plan? Se quitan sus fechas pendientes de grabar, editar y publicar. El guion no se borra.` : `¿Quitar «${e.title}» del calendario?`;
    if (!window.confirm(text)) return;
    void write(e.piece_id ? supabase.from('calendar_items').delete().eq('piece_id', e.piece_id).eq('done', false) : supabase.from('calendar_items').delete().eq('id', e.id), 'Quitado del plan');
  }
  function addTask(day: string) {
    const title = window.prompt('¿Qué quieres agregar a este día?')?.trim();
    if (title) void write(supabase.from('plan_items').insert({ piece_id: null, day, kind: 'aplicar', title }), 'Agregado');
  }

  const tools = (e: Ev) => (
    <div className="pl-tools">
      <label className="pl-move">
        Mover a
        <input type="date" value={dayOf(e)} disabled={busy} onChange={(x) => move(e, x.target.value)} />
      </label>
      <button type="button" className="btn ghost small" disabled={busy} onClick={() => drop(e)}>Quitar</button>
    </div>
  );
  const row = (e: Ev) => (
    <div key={e.id} className={`pl-item${e.done ? ' done' : ''}`}>
      <div className="pl-check">
        <input type="checkbox" checked={e.done} disabled={busy} aria-label={`Marcar como hecho: ${clean(e.title)}`} onChange={() => void toggle(e)} />
        <span>
          <button type="button" className="open-ev" onClick={() => (e.kind === 'post' ? setSheet(e) : setOpenEv(e.id))}>
            <TypeTag id={e.piece_id} title={e.title} />
            <b>{clean(e.title)}</b>
            {e.kind !== 'post' && <em>{e.kind === 'shoot' ? 'Ver guion y tomas' : e.kind === 'edit' ? 'Ver cómo se edita' : 'Abrir'} ›</em>}
          </button>
          {e.kind === 'post' && <small className="pl-net">{accountOf(e) ?? 'Instagram y TikTok'} · {hour(e.starts_at)}</small>}
          {e.kind !== 'post' && accountOf(e) && <small className="pl-net">{accountOf(e)}</small>}
          {e.kind === 'post' && <small className="pl-net">{e.caption ? 'Texto listo' : 'Falta el texto'} · {(kindOf({ id: e.piece_id, title: e.title }) ?? 'reel') === 'reel' ? (e.video_url ? 'video listo' : 'falta el video') : e.cover_path ? 'imagen lista' : 'falta la imagen'}</small>}
        </span>
      </div>
      {clash(e) && <p className="pl-warn">Se publica antes de grabarse o editarse. Mueve una de las dos fechas.</p>}
      {e.kind === 'post' && <button type="button" className="btn dark small pl-in" onClick={() => setSheet(e)}>Ver publicación</button>}
      <details className="pl-more">
        <summary>Cambiar fecha o quitar</summary>
        {tools(e)}
      </details>
    </div>
  );

  return (
    <>
      <h1 className="h1">Plan</h1>
      <p className="lead">Un solo plan para grabar, editar y publicar. Es el mismo del Calendario: lo que marcas o mueves aquí cambia allá.</p>
      {error && <div className="error">{error}</div>}
      {!evs && !error && <div className="skeleton" />}

      <section className="card pl-rhythm">
        <h2>Tu ritmo</h2>
        <p>Grabas {rhythm.post_dows.length} {rhythm.post_dows.length === 1 ? 'video' : 'videos'} el <b>{DAYS[rhythm.shoot_dow]}</b>, editas al día siguiente y publicas <b>{[...rhythm.post_dows].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAYS[d]).join(', ')}</b>.</p>
        <div className="actions">
          <button type="button" className="btn pink" disabled={busy || !evs} onClick={() => void build()}>Llenar {WEEKS} semanas</button>
          <button type="button" className="btn ghost" aria-expanded={showRhythm} onClick={() => setShowRhythm(!showRhythm)}>{showRhythm ? 'Cerrar' : 'Cambiar ritmo'}</button>
        </div>
        {showRhythm && (
          <div className="pl-set">
            <label>
              Día de grabar
              <select value={rhythm.shoot_dow} onChange={(e) => void saveRhythm({ ...rhythm, shoot_dow: Number(e.target.value) })}>
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </label>
            <fieldset>
              <legend>Días de publicar</legend>
              <div className="pl-dows">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const on = rhythm.post_dows.includes(d);
                  return (
                    <button key={d} type="button" className={`chip-btn${on ? ' on' : ''}`} aria-pressed={on} disabled={on && rhythm.post_dows.length === 1} onClick={() => void saveRhythm({ ...rhythm, post_dows: on ? rhythm.post_dows.filter((x) => x !== d) : [...rhythm.post_dows, d] })}>
                      {DAYS[d].slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="pl-times">
              <label>Hora de grabar<input type="time" value={rhythm.shoot_time} onChange={(e) => e.target.value && void saveRhythm({ ...rhythm, shoot_time: e.target.value })} /></label>
              <label>Hora de publicar<input type="time" value={rhythm.post_time} onChange={(e) => e.target.value && void saveRhythm({ ...rhythm, post_time: e.target.value })} /></label>
            </div>
            {open.length > 0 && (
              <button type="button" className="btn dark" disabled={busy} onClick={() => window.confirm('¿Poner fechas nuevas a todo lo pendiente con este ritmo? También cambia lo que moviste a mano.') && void again(open)}>
                Aplicar a lo pendiente
              </button>
            )}
          </div>
        )}
      </section>

      {late.length > 0 && (
        <section className="card pl-late">
          <b>{late.length === 1 ? 'Un video se quedó atrás.' : `${late.length} videos se quedaron atrás.`}</b>
          <p>No pasa nada. Les busco la próxima fecha libre sin mover lo demás.</p>
          <button type="button" className="btn dark" disabled={busy} onClick={() => void again(late)}>Reacomodar</button>
        </section>
      )}

      <div className="pl-weeks" role="group" aria-label="Semana">
        {weeks.map((w, i) => (
          <button key={i} type="button" className={`chip-btn${week === i ? ' on' : ''}`} aria-pressed={week === i} onClick={() => setWeek(i)}>
            {i === 0 ? 'Esta semana' : `${short(w)} – ${short(addDays(w, 6))}`}
          </button>
        ))}
      </div>
      {evs && (
        <div className="pl-sum">
          <span><b>{count('shoot')}</b> grabados</span>
          <span><b>{count('edit')}</b> editados</span>
          <span><b>{count('post')}</b> publicados</span>
        </div>
      )}

      {evs && days.map((d) => {
        const list = inWeek.filter((e) => dayOf(e) === d);
        const tk = weekTasks.filter((t) => t.day === d);
        const shootIds = list.filter((e) => e.kind === 'shoot' && e.piece_id && !e.done);
        const tip = shootIds[0] ? outfitFor(shootIds[0].title) : null;
        return (
          <section key={d} className={`card pl-day${list.length + tk.length === 0 ? ' free' : ''}`}>
            <h2>
              {long(d)}
              {d === today && <span className="pl-today">Hoy</span>}
            </h2>
            {ORDER.filter((k) => list.some((e) => e.kind === k)).map((k) => (
              <div key={k} className="pl-group">
                <h3><i className={`pl-dot k-${k}`} />{NAME[k]}</h3>
                {k === 'shoot' && tip && (
                  <div className="pl-tip">
                    <p><b>Ropa:</b> {tip.ropa}</p>
                    <p><b>Toma:</b> {tip.toma}</p>
                    <Link className="btn pink small" to={`/centro/sesion?ids=${shootIds.map((e) => e.piece_id).join(',')}`}>{shootIds.length > 1 ? `Grabar los ${shootIds.length} seguidos` : 'Grabar ahora'}</Link>
                  </div>
                )}
                {list.filter((e) => e.kind === k).map(row)}
              </div>
            ))}
            {tk.map((t) => (
              <div key={t.id} className={`pl-item${t.done ? ' done' : ''}`}>
                <label className="pl-check">
                  <input type="checkbox" checked={t.done} disabled={busy} onChange={() => void write(supabase.from('plan_items').update({ done: !t.done }).eq('id', t.id), t.done ? 'Desmarcado' : 'Hecho')} />
                  <span><b>{t.title}</b></span>
                </label>
                <button type="button" className="btn ghost small pl-in" disabled={busy} onClick={() => void write(supabase.from('plan_items').delete().eq('id', t.id), 'Quitado')}>Quitar</button>
              </div>
            ))}
            <button type="button" className="pl-add" onClick={() => addTask(d)}>+ Agregar</button>
          </section>
        );
      })}
      {openEv && <EventSheet id={openEv} onClose={() => { setOpenEv(''); void load(); }} />}
      {sheet && <PostSheet item={sheet} onClose={() => { setSheet(null); void load(); }} onChange={(it) => setSheet({ ...sheet, ...it })} />}
    </>
  );
}

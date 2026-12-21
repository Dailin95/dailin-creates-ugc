import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { dayText, draftFollowUp, isDue, isOpen, loadContacts, logContact, setDue, type Contact } from '../lib/followup';
import { localDay } from '../lib/record';
import { useToast } from '../lib/toast';
import './brands.css';

const STAGES = [
  ['prospect', 'Prospecto'],
  ['contacted', 'Contactada'],
  ['negotiating', 'Negociando'],
  ['active', 'Activa'],
  ['paused', 'En pausa'],
  ['closed', 'Cerrada']
] as const;
const TINT: Record<string, string> = { prospect: 'var(--sky)', contacted: 'var(--butter)', negotiating: 'var(--pink-soft)', active: 'var(--sage)', paused: '#E6DCCB', closed: '#D9D2C6' };

type Brand = { id: string; name: string; category: string | null; website: string | null; stage: string; notes: string | null };
type Drag = { id: string; x: number; y: number; dx: number; dy: number; w: number; over: string | null; started: boolean; sx: number; sy: number };

const link = (w: string) => (/^https?:\/\//i.test(w) ? w : w.startsWith('@') ? `https://instagram.com/${w.slice(1)}` : `https://${w}`);
const VIEW_KEY = 'dc-brands-view';

export function Brands() {
  const [rows, setRows] = useState<Brand[] | null>(null);
  const toast = useToast();
  const nav = useNavigate();
  const [seen, setSeen] = useState<Map<string, Contact>>(new Map());
  const [busy, setBusy] = useState('');
  const [onlyDue, setOnlyDue] = useState(() => new URLSearchParams(window.location.search).get('ver') === 'toca');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [website, setWebsite] = useState('');
  const [notes, setNotes] = useState('');
  const [view, setView] = useState<'board' | 'list'>(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (v === 'board' || v === 'list') return v;
    } catch { /* sin almacenamiento */ }
    return window.matchMedia('(min-width: 900px)').matches ? 'board' : 'list';
  });
  const [drag, setDrag] = useState<Drag | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const scrollTick = useRef<number | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('brands').select('id,name,category,website,stage,notes').order('updated_at', { ascending: false });
    if (e) setError('No se pudieron cargar las marcas.');
    else setRows(data as Brand[]);
    try {
      setSeen(await loadContacts());
    } catch {
      setError('No pude cargar las fechas de seguimiento.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function pickView(v: 'board' | 'list') {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* sin almacenamiento */ }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: err } = await supabase.from('brands').insert({ name: name.trim(), category: category.trim() || null, website: website.trim() || null, notes: notes.trim() || null });
    if (err) return setError('No se pudo guardar la marca.');
    setName(''); setCategory(''); setWebsite(''); setNotes(''); setAdding(false);
    await load();
  }

  async function setStage(id: string, stage: string) {
    const prev = rows?.find((b) => b.id === id);
    if (!prev || prev.stage === stage) return;
    // Al moverla queda arriba de su nueva columna.
    setRows((r) => (r ? [{ ...prev, stage }, ...r.filter((b) => b.id !== id)] : r));
    const { error: err } = await supabase.from('brands').update({ stage, updated_at: new Date().toISOString() }).eq('id', id);
    if (err) {
      setError('No se pudo actualizar la etapa.');
      await load();
    }
  }

  async function prepare(b: Brand) {
    setBusy(b.id);
    const x = await draftFollowUp(b, seen.get(b.id)?.last ?? null);
    setBusy('');
    if (!x.id) return toast(x.error ?? 'No se pudo preparar el correo.', 'error');
    nav(`/centro/email?d=${x.id}`);
  }
  async function wrote(b: Brand) {
    setBusy(b.id);
    const err = await logContact(b.id);
    setBusy('');
    if (err) return toast('No se pudo guardar.', 'error');
    toast(`Anotado. Te aviso si ${b.name} no contesta.`);
    await load();
  }
  async function reschedule(b: Brand, day: string) {
    if (!day) return;
    const err = await setDue(b.id, day);
    if (err) return toast(err, 'error');
    await load();
  }

  async function remove(b: Brand) {
    if (!window.confirm(`¿Borrar "${b.name}"? No se puede deshacer.`)) return;
    const { error: err } = await supabase.from('brands').delete().eq('id', b.id);
    if (err) setError('No se pudo borrar.');
    await load();
  }

  // ── Arrastrar (dedo, lápiz o mouse) ──
  function columnAt(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-stage]');
    return el?.dataset.stage ?? null;
  }

  function autoScroll(x: number) {
    const el = board.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const edge = 70;
    const v = x < r.left + edge ? -14 : x > r.right - edge ? 14 : 0;
    if (scrollTick.current) cancelAnimationFrame(scrollTick.current);
    if (!v) return;
    const step = () => {
      el.scrollLeft += v;
      scrollTick.current = requestAnimationFrame(step);
    };
    scrollTick.current = requestAnimationFrame(step);
  }

  function onDown(e: RPointerEvent<HTMLElement>, b: Brand) {
    if (e.button !== 0) return;
    const fromGrip = (e.target as HTMLElement).closest('.bk-grip');
    // Con el dedo solo se arrastra desde el asa (así la columna sigue haciendo scroll); con mouse o lápiz, desde toda la tarjeta.
    if (e.pointerType === 'touch' && !fromGrip) return;
    if ((e.target as HTMLElement).closest('a,button:not(.bk-grip),select,input,label')) return;
    const card = (e.currentTarget as HTMLElement).getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: b.id, x: e.clientX, y: e.clientY, dx: e.clientX - card.left, dy: e.clientY - card.top, w: card.width, over: b.stage, started: Boolean(fromGrip), sx: e.clientX, sy: e.clientY });
  }

  function onMove(e: RPointerEvent<HTMLElement>) {
    if (!drag) return;
    const started = drag.started || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6;
    if (!started) return;
    e.preventDefault();
    setDrag({ ...drag, started, x: e.clientX, y: e.clientY, over: columnAt(e.clientX, e.clientY) });
    autoScroll(e.clientX);
  }

  function onUp() {
    if (scrollTick.current) cancelAnimationFrame(scrollTick.current);
    if (drag?.started && drag.over) void setStage(drag.id, drag.over);
    setDrag(null);
  }

  const dueRows = (rows ?? []).filter((b) => isDue(b.stage, seen.get(b.id)));
  const nextDue = (rows ?? []).filter((b) => isOpen(b.stage) && seen.get(b.id)?.due).map((b) => seen.get(b.id)?.due as string).sort()[0];
  const list = onlyDue ? dueRows : rows ?? [];

  const dragged = drag?.started ? rows?.find((b) => b.id === drag.id) : undefined;

  // Función (no componente) para que la tarjeta no se vuelva a montar al mover y no pierda el puntero.
  function card(b: Brand, compact = false) {
    const hidden = drag?.started && drag.id === b.id;
    return (
      <div
        key={b.id}
        className={`bk-card${hidden ? ' is-source' : ''}`}
        onPointerDown={compact ? (e) => onDown(e, b) : undefined}
        onPointerMove={compact ? onMove : undefined}
        onPointerUp={compact ? onUp : undefined}
        onPointerCancel={compact ? onUp : undefined}
      >
        <div className="bk-top">
          {compact && <button type="button" className="bk-grip" aria-label={`Arrastrar ${b.name}`}>⠿</button>}
          <b>{b.name}</b>
          {b.category && <span className="chip">{b.category}</span>}
        </div>
        {b.website && <a className="bk-web" href={link(b.website)} target="_blank" rel="noreferrer">{b.website}</a>}
        {b.notes && <p className="bk-notes">{b.notes}</p>}
        {isOpen(b.stage) && (() => {
          const c = seen.get(b.id);
          const due = isDue(b.stage, c);
          if (!c?.last) return <div className="bk-fu"><p>Sin fecha de contacto.</p><button type="button" className="btn ghost small" disabled={!!busy} onClick={() => void wrote(b)}>Ya le escribí</button></div>;
          return (
            <div className={`bk-fu${due ? ' due' : ''}`}>
              <p>Último contacto: {dayText(c.last)}{c.count > 1 && ` · ${c.count} veces`}</p>
              {due ? (
                <>
                  <p><b>{c.count >= 3 ? 'Ya le escribiste 3 veces. Puedes ponerla en pausa.' : 'Toca escribirle otra vez.'}</b></p>
                  <div className="bk-acts">
                    <button type="button" className="btn pink small" disabled={!!busy} onClick={() => void prepare(b)}>{busy === b.id ? 'Preparando…' : 'Preparar correo'}</button>
                    <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => void wrote(b)}>Ya le escribí</button>
                    {b.stage === 'contacted' && <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => void setStage(b.id, 'negotiating')}>Ya respondió</button>}
                  </div>
                </>
              ) : (
                <label>Volver a escribir el<input type="date" min={localDay()} value={c.due ?? ''} onChange={(e) => void reschedule(b, e.target.value)} /></label>
              )}
            </div>
          );
        })()}
        <div className="bk-foot">
          <select aria-label={`Etapa de ${b.name}`} value={b.stage} onChange={(e) => void setStage(b.id, e.target.value)}>
            {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button className="btn ghost small" onClick={() => void remove(b)}>Borrar</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 className="h1">Marcas</h1>
      <p className="lead">Tu CRM de marcas: de prospecto a colaboración activa. Arrastra cada marca a su etapa.</p>

      <div className="bk-bar">
        <div className="bk-seg" role="tablist" aria-label="Vista">
          <button role="tab" aria-selected={view === 'board'} className={view === 'board' ? 'on' : ''} onClick={() => pickView('board')}>Tablero</button>
          <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => pickView('list')}>Lista</button>
        </div>
        <button className="btn pink small" onClick={() => setAdding((a) => !a)}>{adding ? 'Cerrar' : '+ Nueva marca'}</button>
      </div>

      {rows && (dueRows.length > 0 || nextDue) && (
        <div className="bk-due">
          <span>{dueRows.length > 0 ? `Toca escribirle a ${dueRows.length} ${dueRows.length === 1 ? 'marca' : 'marcas'}.` : `Próximo seguimiento: ${dayText(nextDue)}.`}</span>
          {(dueRows.length > 0 || onlyDue) && <button type="button" className="btn dark small" onClick={() => { setOnlyDue(!onlyDue); if (!onlyDue) setView('list'); }}>{onlyDue ? 'Ver todas' : 'Ver cuáles'}</button>}
        </div>
      )}

      {adding && (
        <form className="card form" onSubmit={add}>
          <h2>Nueva marca</h2>
          <label>Nombre<input required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Categoría<input value={category} onChange={(e) => setCategory(e.target.value)} /></label>
          <label>Sitio web o Instagram<input inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          <label>Notas<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <button className="btn pink">Guardar marca</button>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {rows === null && <p className="lead">Cargando…</p>}
      {rows?.length === 0 && <div className="empty">Aún no tienes marcas. Toca «+ Nueva marca» para agregar la primera.</div>}

      {rows && rows.length > 0 && view === 'board' && (
        <div className={`bk-board${drag?.started ? ' dragging' : ''}`} ref={board}>
          {STAGES.map(([v, l]) => {
            const col = list.filter((b) => b.stage === v);
            return (
              <section key={v} data-stage={v} className={`bk-col${drag?.started && drag.over === v ? ' over' : ''}`} style={{ ['--tint' as string]: TINT[v] }}>
                <header><span>{l}</span><em>{col.length}</em></header>
                <div className="bk-stack">
                  {col.map((b) => card(b, true))}
                  {col.length === 0 && <div className="bk-drop">Suelta aquí</div>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {rows && rows.length > 0 && view === 'list' && (
        <div className="list">
          {list.map((b) => <div key={b.id} className="card" style={{ padding: 0 }}>{card(b)}</div>)}
          {list.length === 0 && <div className="empty">No le toca a ninguna marca hoy.</div>}
        </div>
      )}

      {dragged && drag && (
        <div className="bk-card bk-ghost" style={{ width: drag.w, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px) rotate(2deg)` }} aria-hidden="true">
          <div className="bk-top"><span className="bk-grip">⠿</span><b>{dragged.name}</b>{dragged.category && <span className="chip">{dragged.category}</span>}</div>
        </div>
      )}
    </>
  );
}

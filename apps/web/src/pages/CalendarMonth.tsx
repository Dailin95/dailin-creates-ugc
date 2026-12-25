import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { EventSheet } from '../components/EventSheet';
import { recorded } from '../lib/paquete';
import { calChanged, cleanCal } from '../lib/notices';
import { KindIcon } from '../components/KindIcon';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
import { TYPE_NAME, usePieceType, type PieceType } from '../lib/piecetype';
import { useToast } from '../lib/toast';
import { PostSheet, coverUrl, type PostItem } from '../components/PostSheet';
import { AccountPick } from '../components/AccountPick';
import { useAccounts } from '../lib/accounts';
import './calendar.css';
import './cuentas.css';

type Item = PostItem;

const COLS = 'id,title,kind,starts_at,done,notes,cover_path,video_url,caption,account_id,piece_id,campaign_id';

const KINDS: readonly (readonly [string, string])[] = [
  ['post', 'Publicación'],
  ['shoot', 'Grabación'],
  ['edit', 'Edición'],
  ['deadline', 'Entrega'],
  ['follow_up', 'Seguimiento'],
  ['other', 'Otro']
];
const KIND_LABEL = new Map(KINDS);
const TURN: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Entregar', follow_up: 'Seguimiento' };
const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const p2 = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
const at = (day: string, time: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).toISOString();
};

type Form = { id: string | null; title: string; kind: string; day: string; time: string; notes: string; account: string };

export function CalendarMonth() {
  const toast = useToast();
  const today = key(new Date());
  // Llega desde el buscador con un día elegido (?d=2027-01-16).
  const [sel, setSel] = useState(() => { const d = new URLSearchParams(window.location.search).get('d') ?? ''; return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : today; });
  const [month, setMonth] = useState(() => new Date(Number(sel.slice(0, 4)), Number(sel.slice(5, 7)) - 1, 1));
  const [items, setItems] = useState<Item[] | null>(null);
  const [nextPost, setNextPost] = useState<Item | null | undefined>(undefined);
  const [sheet, setSheet] = useState<Item | null>(null);
  // Desde el buscador (?e=…) la pieza se abre sola.
  const [openEv, setOpenEv] = useState(() => new URLSearchParams(window.location.search).get('e') ?? '');
  const [form, setForm] = useState<Form | null>(null);
  const [moving, setMoving] = useState<Item | null>(null);
  const [error, setError] = useState('');
  const accounts = useAccounts();
  // 'all' = todo, '' = tus cuentas de siempre, o el id de una cuenta (?cuenta=… desde Cuentas).
  const [who, setWho] = useState(() => new URLSearchParams(window.location.search).get('cuenta') || 'all');
  // Ver solo reels, posts o carruseles. Vacío = todo.
  const [only, setOnly] = useState<PieceType | ''>('');
  const kindOf = usePieceType();
  const handleOf = (it: Item) => accounts.find((a) => a.id === it.account_id)?.handle;

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - lead);
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const loaded = useRef(false);
  const loadNext = useCallback(async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const { data } = await supabase.from('calendar_items').select(COLS).eq('kind', 'post').eq('done', false).gte('starts_at', start.toISOString()).order('starts_at').limit(1);
    setNextPost(((data as Item[] | null) ?? [])[0] ?? null);
  }, []);

  const load = useCallback(async () => {
    const from = days[0].toISOString();
    const to = new Date(days[41].getFullYear(), days[41].getMonth(), days[41].getDate() + 1).toISOString();
    const { data, error: e } = await supabase.from('calendar_items').select(COLS).gte('starts_at', from).lt('starts_at', to).order('starts_at');
    if (e) setError('No se pudo cargar el calendario.');
    else {
      setError('');
      setItems(data as Item[]);
    }
    void loadNext();
    if (loaded.current) calChanged();
    loaded.current = true;
  }, [days, loadNext]);

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const it of items ?? []) {
      if (who !== 'all' && (it.account_id ?? '') !== who) continue;
      if (only && kindOf({ id: it.piece_id, title: it.title }) !== only) continue;
      const k = key(new Date(it.starts_at));
      m.set(k, [...(m.get(k) ?? []), it]);
    }
    return m;
  }, [items, who, only, kindOf]);

  const list = byDay.get(sel) ?? [];
  // Lo de hoy, esté o no a la vista el mes: se anuncia arriba y se mueve hasta que lo marques.
  const turn = (byDay.get(today) ?? []).filter((x) => !x.done);
  const selDate = new Date(`${sel}T00:00:00`);
  const title = month.toLocaleDateString('es', { month: 'long', year: 'numeric' });

  function pickDay(k: string) {
    if (moving) {
      void move(moving, k);
      return;
    }
    setSel(k);
    const d = new Date(`${k}T00:00:00`);
    if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  async function move(it: Item, day: string) {
    const iso = at(day, timeOf(it.starts_at));
    setMoving(null);
    const { error: e } = await supabase.from('calendar_items').update({ starts_at: iso }).eq('id', it.id);
    if (e) {
      toast('No se pudo mover', 'error');
      return;
    }
    toast('Movido');
    setSel(day);
    await load();
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const payload = { title: form.title.trim(), kind: form.kind, starts_at: at(form.day, form.time), notes: form.notes.trim() || null, account_id: form.account || null };
    const res = form.id ? await supabase.from('calendar_items').update(payload).eq('id', form.id) : await supabase.from('calendar_items').insert(payload);
    if (res.error) {
      toast('No se pudo guardar. Revisa los campos.', 'error');
      return;
    }
    toast('Guardado');
    setSel(form.day);
    setForm(null);
    await load();
  }

  async function toggle(it: Item) {
    setItems((xs) => xs?.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)) ?? xs);
    const { error: e } = await supabase.from('calendar_items').update({ done: !it.done }).eq('id', it.id);
    if (!e) recorded();
    if (e) toast('No se pudo actualizar', 'error');
    await load();
  }

  async function remove(it: Item) {
    if (!window.confirm(`¿Borrar "${it.title}"? No se puede deshacer.`)) return;
    const { error: e } = await supabase.from('calendar_items').delete().eq('id', it.id);
    if (e) toast('No se pudo borrar', 'error');
    await load();
  }

  function sheetChanged(it: Item) {
    setSheet(it);
    setItems((xs) => xs?.map((x) => (x.id === it.id ? it : x)) ?? xs);
    void loadNext();
  }

  const blank = (): Form => ({ id: null, title: '', kind: 'post', day: sel, time: '10:00', notes: '', account: who === 'all' ? '' : who });
  const edit = (it: Item): Form => ({ id: it.id, title: it.title, kind: it.kind, day: key(new Date(it.starts_at)), time: timeOf(it.starts_at), notes: it.notes ?? '', account: it.account_id ?? '' });

  const np = nextPost;
  const npCover = np ? coverUrl(np.cover_path) : '';

  return (
    <>
      <h1 className="h1">Calendario editorial</h1>
      <p className="lead">Publicaciones, grabaciones, ediciones y entregas por fecha.</p>
      {error && <div className="error">{error}</div>}

      {accounts.length > 0 && (
        <div className="chips cu-filter" role="group" aria-label="Ver por cuenta">
          {[['all', 'Todo'], ['', 'Mis cuentas de siempre'], ...accounts.filter((a) => a.status !== 'closed' || a.id === who).map((a) => [a.id, `@${a.handle}`])].map(([k, l]) => (
            <button key={k || 'mias'} type="button" aria-pressed={who === k} className={`chip-btn${who === k ? ' on' : ''}`} onClick={() => setWho(k)}>{l}</button>
          ))}
        </div>
      )}

      <div className="chips cu-filter cm-types" role="group" aria-label="Ver por tipo">
        {([['', 'Todo'], ['reel', 'Reels'], ['post', 'Posts'], ['carrusel', 'Carruseles']] as [PieceType | '', string][]).map(([k, l]) => (
          <button key={k || 'todo'} type="button" aria-pressed={only === k} className={`chip-btn${only === k ? ' on' : ''}`} onClick={() => setOnly(k)}>{l}</button>
        ))}
      </div>

      {turn.length > 0 && (
        <section className="turn" aria-label="Te toca hoy">
          <h2>Te toca hoy</h2>
          <div>
            {turn.map((it, i) => (
              <button key={it.id} type="button" style={{ animationDelay: `${i * 90}ms` }} onClick={() => setOpenEv(it.id)}>
                <KindIcon kind={it.kind} on />
                <span><small>{TURN[it.kind] ?? 'Tarea'} · {timeOf(it.starts_at)}</small><b>{cleanCal(it.title)}</b><TypeTag id={it.piece_id} title={it.title} /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="cm-layout">
        <div className="card calmonth">
          <div className="cal-head">
            <button type="button" className="btn ghost small" aria-label="Mes anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              ‹
            </button>
            <h2 style={{ textTransform: 'capitalize', margin: 0 }}>{title}</h2>
            <button type="button" className="btn ghost small" aria-label="Mes siguiente" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              ›
            </button>
          </div>
          <button
            type="button"
            className="btn ghost small"
            style={{ margin: '0 0 10px' }}
            onClick={() => {
              setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
              setSel(today);
            }}
          >
            Hoy
          </button>
          {moving && <div className="cal-moving">Toca el día nuevo para "{moving.title}". <button type="button" onClick={() => setMoving(null)}>Cancelar</button></div>}
          <div className="cal-grid">
            {DOW.map((d, i) => (
              <b key={i} className="cal-dow">
                {d}
              </b>
            ))}
            {days.map((d) => {
              const k = key(d);
              const its = byDay.get(k) ?? [];
              const live = k === today && its.some((x) => !x.done);
              const shoot = k >= today && its.some((x) => x.kind === 'shoot' && !x.done);
              const cls = ['cal-day', live ? 'live' : '', d.getMonth() !== month.getMonth() ? 'out' : '', k === today ? 'today' : '', k === sel ? 'sel' : ''].join(' ');
              return (
                <button type="button" key={k} className={cls} onClick={() => pickDay(k)} aria-label={`${d.getDate()}, ${its.length} eventos`}>
                  <span className="cal-n">{d.getDate()}{shoot && <i className="cal-rec" title="Toca grabar" />}</span>
                  <span className="cal-dots">
                    {its.slice(0, 4).map((it) => (
                      <i key={it.id} className={`k-${it.kind}${it.done ? ' done' : ''}`} />
                    ))}
                  </span>
                  <span className="cal-titles">
                    {its.slice(0, 2).map((it) => (
                      <em key={it.id} className={`k-${it.kind}${it.done ? ' done' : ''}`}>
                        {it.title}
                      </em>
                    ))}
                    {its.length > 2 && <em className="more">+{its.length - 2}</em>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="cal-legend">
            {KINDS.map(([k, l]) => (
              <span key={k}>
                <i className={`k-${k}`} /> {l}
              </span>
            ))}
          </div>
        </div>

        <div className="cm-side">
          <div className="card">
            <div className="brand-row" style={{ alignItems: 'center' }}>
              <h2 style={{ textTransform: 'capitalize', margin: 0 }}>{selDate.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
              {!form && (
                <button type="button" className="btn pink small" onClick={() => setForm(blank())}>
                  Nuevo evento
                </button>
              )}
            </div>

            {form && (
              <form className="form" onSubmit={save}>
                <label>
                  Título
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </label>
                <label>
                  Tipo
                  <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                    {KINDS.map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <AccountPick accounts={accounts} value={form.account} onChange={(account) => setForm({ ...form, account })} />
                <div className="cal-two">
                  <label>
                    Día
                    <input required type="date" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
                  </label>
                  <label>
                    Hora
                    <input required type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                  </label>
                </div>
                <label>
                  Notas
                  <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </label>
                <div className="actions">
                  <button className="btn pink">Guardar</button>
                  <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {items === null && !error && <div className="skeleton" />}
            {items !== null && list.length === 0 && !form && <p className="muted">{only ? `Nada de «${TYPE_NAME[only]}» este día.` : 'Nada este día. Toca "Nuevo evento".'}</p>}
            {list.map((it) => (
              <div className="cal-item" key={it.id}>
                <input type="checkbox" checked={it.done} onChange={() => void toggle(it)} aria-label="Hecho" style={{ width: 24, minHeight: 24, margin: 0 }} />
                <div style={{ flex: 1, minWidth: 0, opacity: it.done ? 0.5 : 1 }}>
                  <button type="button" className="open-ev" onClick={() => setOpenEv(it.id)}>
                    <TypeTag id={it.piece_id} title={it.title} />
                    <b style={{ textDecoration: it.done ? 'line-through' : 'none' }}>{it.title}</b>
                    <em>{it.kind === 'shoot' ? 'Ver guion y tomas' : it.kind === 'edit' ? 'Ver cómo se edita' : 'Abrir'} ›</em>
                  </button>
                  <small className="muted">
                    {timeOf(it.starts_at)} · <i className={`k-${it.kind} dot`} /> {KIND_LABEL.get(it.kind) ?? it.kind}
                    {handleOf(it) && <span className="cu-tag"> · @{handleOf(it)}</span>}
                  </small>
                  {it.notes && <p className="muted" style={{ margin: '4px 0 0' }}>{it.notes}</p>}
                </div>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {it.kind === 'post' && (
                    <button type="button" className="btn dark small" onClick={() => setSheet(it)}>
                      Ver publicación
                    </button>
                  )}
                  <button type="button" className="btn ghost small" onClick={() => setForm(edit(it))}>
                    Editar
                  </button>
                  <button type="button" className="btn ghost small" onClick={() => setMoving(it)}>
                    Mover
                  </button>
                  <button type="button" className="btn ghost small" onClick={() => void remove(it)}>
                    Borrar
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="card np">
            <h2 style={{ margin: '0 0 10px' }}>Próxima publicación</h2>
            {np === undefined && <div className="skeleton" />}
            {np === null && <p className="muted">No hay publicaciones pendientes. Crea un evento de tipo "Publicación" y aquí verás su preview.</p>}
            {np && (
              <button type="button" className="np-card" onClick={() => setSheet(np)}>
                <span className="np-cover">{npCover ? <img src={npCover} alt="" /> : <span>Sin portada</span>}</span>
                <span className="np-body">
                  <small>{new Date(np.starts_at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })} · {timeOf(np.starts_at)}</small>
                  <TypeTag id={np.piece_id} title={np.title} />
                  <b>{np.title}</b>
                  <span className="np-cap">{np.caption ? np.caption : 'Toca para agregar portada, texto y link del video.'}</span>
                  <span className="np-open">Abrir publicación</span>
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {openEv && <EventSheet id={openEv} onClose={() => { setOpenEv(''); void load(); }} />}
      {sheet && <PostSheet item={sheet} onClose={() => setSheet(null)} onArchived={() => void load()} onChange={sheetChanged} />}
    </>
  );
}

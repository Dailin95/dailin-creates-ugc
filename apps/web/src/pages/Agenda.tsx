import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { EventSheet } from '../components/EventSheet';
import { TypeTag } from '../components/TypeTag';
import { FindAll } from '../components/Palette';
import { cleanTitle, scriptsFor, type ScriptRow } from '../lib/eventScripts';
import { parseScript, spokenText, tonesOf, withTones } from '../lib/scriptSections';
import { localDay, promptText } from '../lib/record';
import '../components/scrolltext.css';
import { matches } from '../lib/match';
import './agenda.css';

type Ev = { id: string; piece_id: string | null; title: string; kind: string; starts_at: string; notes: string | null };
type Script = ScriptRow & { language: string | null };
type Tab = 'grabar' | 'publicar' | 'guiones';
const TABS: { id: Tab; label: string }[] = [{ id: 'grabar', label: 'Grabar' }, { id: 'publicar', label: 'Publicar' }, { id: 'guiones', label: 'Guiones' }];
const dayOf = (e: Ev) => localDay(new Date(e.starts_at));
const hour = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const SIZE = 'dc-letra';

/** Tres listas y nada más: qué días grabas, qué días publicas y tus guiones para leer. */
export function Agenda() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('t'))?.id ?? 'grabar') as Tab;
  const [evs, setEvs] = useState<Ev[] | null>(null);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const [read, setRead] = useState<{ list: Script[]; i: number } | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const [e, s] = await Promise.all([
      supabase.from('calendar_items').select('id,piece_id,title,kind,starts_at,notes').eq('done', false).in('kind', ['shoot', 'post']).order('starts_at'),
      supabase.from('scripts').select('id,title,hook,body,cta,language').order('updated_at', { ascending: false })
    ]);
    if (e.error || s.error) return setError('No pude abrir tu agenda. Revisa tu internet y prueba otra vez.');
    setError('');
    setEvs((e.data ?? []) as Ev[]);
    setScripts((s.data ?? []) as Script[]);
  }, []);
  useEffect(() => void load(), [load]);

  const today = localDay();
  const tomorrow = localDay(new Date(Date.now() + 864e5));
  const nameOf = (k: string) => {
    const d = cap(new Date(`${k}T12:00:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));
    return k === today ? `Hoy, ${d.toLowerCase()}` : k === tomorrow ? `Mañana, ${d.toLowerCase()}` : d;
  };
  const list = (evs ?? []).filter((e) => e.kind === (tab === 'publicar' ? 'post' : 'shoot'));
  const late = list.filter((e) => dayOf(e) < today);
  const next = list.filter((e) => dayOf(e) >= today);
  const days = [...new Set(next.map(dayOf))];
  const guide = (e: Ev) => scriptsFor(e.title, e.notes, null, scripts) as Script[];
  // El día en que se graba cada guion, para verlo en la lista de guiones.
  const shootDay = new Map<string, string>();
  (evs ?? []).filter((e) => e.kind === 'shoot' && dayOf(e) >= today).forEach((e) => guide(e).forEach((s) => shootDay.has(s.id) || shootDay.set(s.id, dayOf(e))));
  const texts = scripts
    .filter((s) => !q.trim() || matches(`${s.title} ${s.hook ?? ''} ${s.body}`, q))
    .sort((a, b) => (shootDay.get(a.id) ?? '9').localeCompare(shootDay.get(b.id) ?? '9'));

  const row = (e: Ev, among: Ev[]) => {
    const mine = tab === 'grabar' ? guide(e) : [];
    const pack = [...new Set(among.flatMap(guide))];
    return (
      <li key={e.id}>
        <button type="button" className="ag-what" onClick={() => setOpen(e.id)}>
          <span className="ag-meta"><time>{hour(e.starts_at)}</time><TypeTag id={e.piece_id} title={e.title} /></span>
          <b>{cleanTitle(e.title)}</b>
        </button>
        {mine.length > 0 && <button type="button" className="btn pink small" onClick={() => setRead({ list: pack, i: pack.indexOf(mine[0]) })}>Leer guion</button>}
        {tab === 'publicar' && <button type="button" className="btn ghost small" onClick={() => setOpen(e.id)}>Ver post</button>}
      </li>
    );
  };

  return (
    <>
      <h1 className="h1">Mi agenda</h1>
      <div className="ag-tabs" role="group" aria-label="Qué quieres ver">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setParams({ t: t.id }, { replace: true })}>{t.label}</button>)}
      </div>
      {error && <div className="error">{error} <button type="button" className="btn ghost small" onClick={() => void load()}>Reintentar</button></div>}
      {!evs && !error && <div className="skeleton" />}

      {evs && tab !== 'guiones' && (
        <>
          {!list.length && <div className="empty">{tab === 'grabar' ? 'No tienes días de grabar agendados.' : 'No tienes publicaciones agendadas.'} <Link to="/centro/plan">Abrir el plan</Link></div>}
          {late.length > 0 && <section className="card ag-day late"><h2>Se quedó pendiente</h2><ul>{late.map((e) => row(e, late))}</ul></section>}
          {days.map((k) => {
            const mine = next.filter((e) => dayOf(e) === k);
            return (
              <section key={k} className={`card ag-day${k === today ? ' now' : ''}`}>
                <h2>{nameOf(k)}</h2>
                <ul>{mine.map((e) => row(e, mine))}</ul>
                {tab === 'grabar' && k === today && <Link className="btn dark" to="/centro/sesion">Empezar a grabar</Link>}
              </section>
            );
          })}
          {list.length > 0 && <Link className="btn ghost" to={tab === 'grabar' ? '/centro/plan' : '/centro/calendario'}>{tab === 'grabar' ? 'Cambiar días en el plan' : 'Ver el mes completo'}</Link>}
        </>
      )}

      {evs && tab === 'guiones' && (
        <>
          <input className="crud-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un guion" aria-label="Buscar un guion" />
          <FindAll q={q} />
          {!texts.length && <div className="empty">{q ? 'Ningún guion coincide con tu búsqueda.' : 'Todavía no tienes guiones.'}</div>}
          <ul className="ag-scripts">
            {texts.map((s, i) => {
              const d = shootDay.get(s.id);
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setRead({ list: texts, i })}>
                    <b>{s.title}</b>
                    <small>{d ? `Grabas: ${nameOf(d).toLowerCase()}` : 'Sin día de grabar'}{s.language === 'en' ? ' · English' : ''}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {open && <EventSheet id={open} onClose={() => { setOpen(''); void load(); }} />}
      {read && <Reader list={read.list} at={read.i} onClose={() => setRead(null)} />}
    </>
  );
}

/** El guion en letra grande, a pantalla completa. Primero solo lo que dices; las tomas y lo demás, si lo pides. */
function Reader({ list, at, onClose }: { list: Script[]; at: number; onClose: () => void }) {
  const [i, setI] = useState(at);
  const [part, setPart] = useState('Lo que digo');
  const [size, setSize] = useState(() => {
    try { return Math.min(40, Math.max(16, Number(localStorage.getItem(SIZE)) || 22)); } catch { return 22; }
  });
  const s = list[i];
  const { sections } = parseScript(s.body);
  const parts = ['Lo que digo', ...sections.map((x) => x.label).filter((l) => l !== 'Guion')];
  const now = parts.includes(part) ? part : parts[0];
  const text = now === parts[0] ? promptText({ hook: s.hook, body: s.body }) || spokenText(s.body) : sections.find((x) => x.label === now)?.text ?? '';
  const grow = (d: number) => {
    const n = Math.min(40, Math.max(16, size + d));
    setSize(n);
    try { localStorage.setItem(SIZE, String(n)); } catch { /* sin almacenamiento */ }
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return createPortal(
    <div className="rd" role="dialog" aria-modal="true" aria-label={s.title}>
      <header>
        <button type="button" onClick={onClose}>Cerrar</button>
        <span>
          <button type="button" aria-label="Letra más pequeña" disabled={size <= 16} onClick={() => grow(-2)}>A−</button>
          <button type="button" aria-label="Letra más grande" disabled={size >= 40} onClick={() => grow(2)}>A+</button>
        </span>
      </header>
      <main key={`${s.id}${now}`}>
        <h2>{s.title}</h2>
        <div className="rd-parts" role="group" aria-label="Partes del guion">{parts.map((p) => <button key={p} type="button" aria-pressed={p === now} onClick={() => setPart(p)}>{p}</button>)}</div>
        <div className="rd-text" style={{ fontSize: size }}>{withTones(text, now === parts[0] ? tonesOf(s.body) : []).filter((x) => x.line.trim()).map((x, k) => <p key={k}>{x.how && <em className="sct-tone">{x.how}</em>}{x.line.trim()}</p>)}</div>
        <Link className="btn pink" to={`/centro/teleprompter?s=${s.id}&rec=1`}>Grabar con teleprompter</Link>
      </main>
      {list.length > 1 && (
        <footer>
          <button type="button" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</button>
          <small>{i + 1} de {list.length}</small>
          <button type="button" disabled={i === list.length - 1} onClick={() => setI(i + 1)}>Siguiente</button>
        </footer>
      )}
    </div>,
    document.body
  );
}

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
import { Pager, usePages } from '../components/Pager';
import { groupOf, GROUPS, type Group, type ScriptPiece } from '../lib/scriptGroups';
import { scriptSaved } from '../lib/paquete';
import { WordBox } from '../components/WordBox';
import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { postUrl } from '../lib/post';
import { useToast } from '../lib/toast';
import { parseScript, SCRIPT_TEMPLATE } from '../lib/scriptSections';
import './studio.css';
import './scripts.css';

type Row = { id: string; title: string; hook: string | null; body: string; cta: string | null; language: 'es' | 'en' };
type Draft = { title: string; hook: string; body: string; cta: string; language: 'es' | 'en' };

/** El grupo abierto: al volver de un guion sigues en el mismo. */
let lastGroup: Group = 'grabar';
const EMPTY: Draft = { title: '', hook: '', body: SCRIPT_TEMPLATE, cta: '', language: 'es' };

/** Un guion abierto: una sección a la vez, para no bajar tanto. */
function OneSection({ row }: { row: Row }) {
  const { producto, sections } = parseScript(row.body);
  const all = [...(sections.length ? sections : [{ label: 'Guion', text: row.body.trim() }]), ...(row.cta?.trim() ? [{ label: 'Caption', text: row.cta.trim() }] : [])];
  const [on, setOn] = useState(all[0].label);
  const s = all.find((x) => x.label === on) ?? all[0];
  return (
    <>
      {all.length > 1 && <div className="st-chips sc-tabs" role="group" aria-label="Partes del guion">{all.map((x) => <button key={x.label} type="button" className={`st-chip${x === s ? ' on' : ''}`} aria-pressed={x === s} onClick={() => setOn(x.label)}>{x.label}</button>)}</div>}
      {producto && <span className="sc-prod">Producto: {producto}</span>}
      <div className="sc-one">
        {s.label === 'Tomas' ? <ol>{s.text.split('\n').filter((l) => l.trim()).map((l, i) => <li key={i}>{l.replace(/^\d+[.)]\s*/, '')}</li>)}</ol> : <p>{s.text}</p>}
      </div>
    </>
  );
}

// Cuerpo de un guion en bloques cortos: producto, secciones y caption/CTA.
export function ScriptBody({ body, cta }: { body: string; cta?: string | null }) {
  const { producto, sections } = parseScript(body);
  const lines = (cta ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  return (
    <div className="sc-body">
      {producto && <span className="sc-prod">Producto: {producto}</span>}
      {sections.length === 0 && body.trim() && (
        <div className="sc-sec">
          <p>{body}</p>
        </div>
      )}
      {sections.map((s) => (
        <div key={s.label} className="sc-sec">
          <h4>{s.label}</h4>
          {s.label === 'Tomas' ? (
            <ol>
              {s.text
                .split('\n')
                .filter((l) => l.trim())
                .map((l, i) => (
                  <li key={i}>{l.replace(/^\d+[.)]\s*/, '')}</li>
                ))}
            </ol>
          ) : (
            <p>{s.text}</p>
          )}
        </div>
      ))}
      {lines.length > 0 && (
        <div className="sc-sec">
          <h4>Caption y CTA</h4>
          {lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </div>
  );
}

export function Scripts() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [group, setGroup] = useState<Group>(lastGroup);
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  // Vienes a editar un guion concreto: se abre solo su editor, y al terminar vuelves a donde estabas.
  const only = params.get('editar') === '1';
  const [posts, setPosts] = useState<Map<string, ScriptPiece>>(new Map());
  const asked = params.get('g');
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const began = useRef(false);

  const load = useCallback(async () => {
    const [{ data, error: e }, arc, cal] = await Promise.all([
      supabase.from('scripts').select('id,title,hook,body,cta,language').order('created_at', { ascending: false }),
      supabase.from('studio_pieces').select('id,title,script_id,on_hold,archived_at,status'),
      supabase.from('calendar_items').select('piece_id,starts_at').eq('kind', 'shoot').eq('done', false).order('starts_at', { ascending: false })
    ]);
    const day = new Map(((cal.data ?? []) as { piece_id: string | null; starts_at: string }[]).map((x) => [x.piece_id, x.starts_at]));
    // El guion de una pieza archivada no sale en la lista, salvo que llegues a él desde el buscador.
    const ps = (arc.data ?? []) as { id: string; title: string; script_id: string | null; on_hold: boolean; archived_at: string | null; status: string }[];
    const away = new Set(ps.filter((x) => x.archived_at).map((x) => x.title));
    setPosts(new Map(ps.filter((x) => x.script_id && !x.archived_at).map((x) => [x.script_id as string, { id: x.id, hold: x.on_hold, status: x.status, day: day.get(x.id) ?? null }])));
    if (e) setError('No se pudieron cargar los guiones.');
    else {
      setRows(((data ?? []) as Row[]).filter((r) => !away.has(r.title) || r.id === asked));
      const want = only && !began.current && ((data ?? []) as Row[]).find((r) => r.id === asked);
      if (want) {
        began.current = true;
        startEdit(want);
      }
    }
    setLoaded(true);
  }, [asked, only]);

  useEffect(() => {
    void load();
    const again = () => void load();
    window.addEventListener('dc:textos', again);
    return () => window.removeEventListener('dc:textos', again);
  }, [load]);

  const inGroup = useMemo(() => {
    const out = new Map<Group, Row[]>(GROUPS.map(([k]) => [k, []]));
    for (const r of rows) out.get(groupOf(posts.get(r.id)))?.push(r);
    out.get('grabar')?.sort((a, b) => (posts.get(a.id)?.day ?? '').localeCompare(posts.get(b.id)?.day ?? ''));
    return out;
  }, [rows, posts]);
  const tabs = GROUPS.filter(([k]) => inGroup.get(k)?.length);
  const tab = tabs.some(([k]) => k === group) ? group : tabs[0]?.[0];
  // Al buscar se mira en todos los grupos.
  const list = useMemo(() => (q.trim() ? rows.filter((r) => matches(`${r.title} ${r.hook ?? ''} ${r.body} ${r.cta ?? ''} guion grabar ${r.language === 'en' ? 'inglés english' : 'español'}`, q)) : (tab && inGroup.get(tab)) || []), [rows, inGroup, tab, q]);
  const pages = usePages(list, `guiones|${tab}|${q}`);
  const opened = asked ? rows.find((r) => r.id === asked) : undefined;
  const open = (id: string) => { setParams({ g: id }); window.scrollTo(0, 0); };
  const back = () => setParams({}, { replace: true });

  function startEdit(r: Row | null) {
    setError(null);
    setEditId(r ? r.id : 'new');
    setDraft(r ? { title: r.title, hook: r.hook ?? '', body: r.body, cta: r.cta ?? '', language: r.language } : EMPTY);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.body.trim()) {
      setError('Pon el título y el guion.');
      return;
    }
    const payload = { title: draft.title.trim(), hook: draft.hook.trim() || null, body: draft.body.trim(), cta: draft.cta.trim() || null, language: draft.language };
    const res = editId === 'new' ? await supabase.from('scripts').insert(payload) : await supabase.from('scripts').update(payload).eq('id', editId ?? '');
    if (res.error) {
      setError('No se pudo guardar.');
      return;
    }
    void scriptSaved(payload.title, payload.hook, editId === 'new');
    if (only) toast('Guion guardado');
    if (only) return leave();
    setEditId(null);
    await load();
  }
  /** Cierra el editor. Si viniste desde otra pantalla, te devuelve a ella. */
  function leave() {
    setEditId(null);
    if (!only) return;
    if (window.history.length > 1) nav(-1);
    else setParams({ g: asked ?? '' }, { replace: true });
  }

  async function remove(r: Row) {
    if (!window.confirm(`¿Borrar "${r.title}"? No se puede deshacer.`)) return;
    const { error: e } = await supabase.from('scripts').delete().eq('id', r.id);
    if (e) setError('No se pudo borrar.');
    else back();
    await load();
  }

  return (
    <>
      {!(opened && editId === null) && <div className="sc-top">
        <h1 className="h1">{only && editId ? 'Editar guion' : 'Guiones'}</h1>
        {editId === null && <button className="btn pink small" onClick={() => startEdit(null)}>Nuevo guion</button>}
      </div>}
      {only && editId && <p className="lead">{draft.title}</p>}
      {error && <div className="error">{error}</div>}

      {editId !== null && (
        <form className={`card form sc-form${only ? ' solo' : ''}`} onSubmit={save}>
          <h2>{editId === 'new' ? 'Nuevo guion' : 'Editar guion'}</h2>
          <label>
            Título del video
            <input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label>
            Hook exacto
            <textarea value={draft.hook} onChange={(e) => setDraft({ ...draft, hook: e.target.value })} />
          </label>
          <label>
            Guion, tomas y edición (usa los títulos GUION, TOMAS, EDICIÓN, POST y CARRUSEL)
            <textarea required value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </label>
          <label>
            Caption y CTA
            <textarea value={draft.cta} onChange={(e) => setDraft({ ...draft, cta: e.target.value })} />
          </label>
          <label>
            Idioma
            <select value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as 'es' | 'en' })}>
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
          <div className="actions">
            <button className="btn pink">Guardar</button>
            <button type="button" className="btn ghost" onClick={leave}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {!loaded && <div className="skeleton" />}
      {loaded && editId === null && opened && view(opened)}
      {loaded && editId === null && !opened && <>
      <input className="crud-search sc-find" type="search" placeholder="Buscar un guion" aria-label="Buscar guiones" value={q} onChange={(e) => setQ(e.target.value)} />
      {!q.trim() && tabs.length > 1 && (
        <div className="st-chips sc-groups" role="group" aria-label="Qué guiones ver">
          {tabs.map(([k, name]) => <button key={k} type="button" className={`st-chip${k === tab ? ' on' : ''}`} aria-pressed={k === tab} onClick={() => { lastGroup = k; setGroup(k); }}>{name}<small>{inGroup.get(k)?.length}</small></button>)}
        </div>
      )}
      <FindAll q={q} />
      {!q.trim() && tab === 'marcas' && <p className="muted sc-note">Marcas que no han contestado. No se graban hasta que te acepten.</p>}
      {list.length === 0 && <div className="empty">{q.trim() ? 'Ningún guion tiene esas palabras.' : 'Todavía no tienes guiones.'}</div>}
      {list.length > 0 && <div className="card pg-list">
        {pages.shown.map((r) => (
          <button key={r.id} type="button" className="pg-row" onClick={() => open(r.id)}>
            <span><b>{r.title}</b><small>{line(r)}</small></span>
            <TypeTag title={r.title} />
            <i aria-hidden="true">›</i>
          </button>
        ))}
      </div>}
      <Pager {...pages} />
      </>}
    </>
  );

  function line(r: Row) {
    const p = posts.get(r.id);
    const en = r.language === 'en' ? 'En inglés · ' : '';
    if (p?.day && groupOf(p) === 'grabar') return `${en}Grabas el ${new Date(p.day).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}`;
    return `${en}${r.hook ?? 'Sin gancho todavía'}`;
  }
  function view(r: Row) {
    const p = posts.get(r.id);
    return (
      <article className="sc-view">
        <button type="button" className="btn ghost small" onClick={back}>‹ Todos los guiones</button>
        <h1 className="h1">{r.title}</h1>
        {r.hook && <p className="lead">{r.hook}</p>}
        <div className="sc-actions">
          {!p?.hold && <Link className="btn pink small" to={`/centro/teleprompter?s=${r.id}&rec=1`}>Grabar</Link>}
          <button className="btn dark small" onClick={() => startEdit(r)}>Editar</button>
          {p && <Link className="btn ghost small" to={postUrl(p.id)}>Abrir su ficha</Link>}
        </div>
        <section className="card sc-read"><OneSection key={r.id} row={r} /></section>
        <details className="wb-fold">
          <summary>Más opciones</summary>
          <div className="sc-actions">
            <Link className="btn ghost small" to={`/centro/teleprompter?s=${r.id}`}>Solo leer</Link>
            <button className="btn ghost small" onClick={() => void remove(r)}>Borrar guion</button>
          </div>
          <p><b>¿Hay una palabra que no dices?</b></p>
          <WordBox />
        </details>
      </article>
    );
  }
}

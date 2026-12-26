import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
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

const EMPTY: Draft = { title: '', hook: '', body: SCRIPT_TEMPLATE, cta: '', language: 'es' };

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
  const [lang, setLang] = useState<'all' | 'es' | 'en'>('all');
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  // Vienes a editar un guion concreto: se abre solo su editor, y al terminar vuelves a donde estabas.
  const only = params.get('editar') === '1';
  const [posts, setPosts] = useState<Map<string, { id: string; hold: boolean }>>(new Map());
  const asked = params.get('g');
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const [openId, setOpenId] = useState<string | null>(() => params.get('g'));
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const began = useRef(false);

  const load = useCallback(async () => {
    const [{ data, error: e }, arc] = await Promise.all([
      supabase.from('scripts').select('id,title,hook,body,cta,language').order('created_at', { ascending: false }),
      supabase.from('studio_pieces').select('id,title,script_id,on_hold,archived_at')
    ]);
    // El guion de una pieza archivada no sale en la lista, salvo que llegues a él desde el buscador.
    const ps = (arc.data ?? []) as { id: string; title: string; script_id: string | null; on_hold: boolean; archived_at: string | null }[];
    const away = new Set(ps.filter((x) => x.archived_at).map((x) => x.title));
    setPosts(new Map(ps.filter((x) => x.script_id && !x.archived_at).map((x) => [x.script_id as string, { id: x.id, hold: x.on_hold }])));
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

  const shown = useMemo(() => {
    return rows.filter((r) => (lang === 'all' || r.language === lang) && matches(`${r.title} ${r.hook ?? ''} ${r.body} ${r.cta ?? ''} guion grabar`, q));
  }, [rows, lang, q]);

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
    setOpenId(null);
    await load();
  }

  const held = shown.filter((r) => posts.get(r.id)?.hold);
  const count = (l: 'es' | 'en') => rows.filter((r) => r.language === l).length;

  return (
    <>
      <h1 className="h1">{only && editId ? 'Editar guion' : 'Guiones'}</h1>
      {only && editId ? <p className="lead">{draft.title}</p> : <p className="lead">Cada video en bloques cortos: guion, tomas y edición. Toca uno para abrirlo.</p>}
      {error && <div className="error">{error}</div>}

      {editId === null && (
        <button className="btn pink" onClick={() => startEdit(null)}>
          Nuevo guion
        </button>
      )}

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

      {!(only && (editId || !loaded)) && <>
      <input className="crud-search sc-find" type="search" placeholder="Buscar un guion" aria-label="Buscar guiones" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="st-chips" style={{ marginTop: 14 }}>
        <button className={`st-chip ${lang === 'all' ? 'on' : ''}`} onClick={() => setLang('all')}>
          Todo<small>{rows.length}</small>
        </button>
        <button className={`st-chip ${lang === 'es' ? 'on' : ''}`} onClick={() => setLang('es')}>
          Español<small>{count('es')}</small>
        </button>
        <button className={`st-chip ${lang === 'en' ? 'on' : ''}`} onClick={() => setLang('en')}>
          English<small>{count('en')}</small>
        </button>
      </div>

      <FindAll q={q} />
      {loaded && shown.length === 0 && <div className="empty">No hay guiones en esta vista.</div>}

      <div className="sc-list">
        {shown.filter((r) => !posts.get(r.id)?.hold).map((r) => card(r))}
      </div>
      {held.length > 0 && (
        <details className="card" open={held.some((r) => r.id === asked) || Boolean(q.trim())}>
          <summary><b>De marcas que no han contestado ({held.length})</b></summary>
          <p className="muted">Borradores guardados. No se graban hasta que te acepten, y después se ajustan a lo que pidan.</p>
          <div className="sc-list">{held.map((r) => card(r))}</div>
        </details>
      )}
      </>}
    </>
  );

  function card(r: Row) {
          const isOpen = openId === r.id;
          return (
            <article key={r.id} className="card sc-card">
              <button className="sc-head" onClick={() => setOpenId(isOpen ? null : r.id)} aria-expanded={isOpen}>
                <span className="st-tag">{r.language === 'es' ? 'Español' : 'English'}</span>
                <TypeTag title={r.title} />
                <h3>{r.title}</h3>
                {r.hook && <p className="sc-hook">{r.hook}</p>}
              </button>
              {isOpen && (
                <>
                  <ScriptBody body={r.body} cta={r.cta} />
                  <div className="sc-body">
                    <details className="wb-fold">
                      <summary>¿Hay una palabra que no dices?</summary>
                      <WordBox />
                    </details>
                    <div className="sc-actions">
                      {!posts.get(r.id)?.hold && <Link className="btn pink small" to={`/centro/teleprompter?s=${r.id}&rec=1`}>
                        Grabar con teleprompter
                      </Link>}
                      {posts.has(r.id) && <Link className="btn dark small" to={postUrl(posts.get(r.id)?.id ?? '')}>Abrir su ficha</Link>}
                      <Link className="btn ghost small" to={`/centro/teleprompter?s=${r.id}`}>
                        Solo leer
                      </Link>
                      <button className="btn ghost small" onClick={() => startEdit(r)}>
                        Editar
                      </button>
                      <button className="btn ghost small" onClick={() => void remove(r)}>
                        Borrar
                      </button>
                    </div>
                  </div>
                </>
              )}
            </article>
          );
  }
}

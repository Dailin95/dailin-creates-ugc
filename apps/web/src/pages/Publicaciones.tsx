import { bundleOf } from '../lib/bundle';
import { brandText, loadBrand, newSlide, queueOpen } from '../lib/design';
import { isPost, postDoc } from '../lib/single';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PostFeed } from '../components/PostFeed';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { archivePiece, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { TypeTag } from '../components/TypeTag';
import { pieceToScript } from '../lib/pieceScript';

type Pub = {
  id: string;
  title: string;
  format: string | null;
  status: string;
  hook: string | null;
  cover_text: string | null;
  cover_note: string | null;
  hooks_alt: string | null;
  story: string | null;
  script: string | null;
  scenes: string | null;
  cover_done: boolean;
};

const COLS = 'id,title,format,status,hook,cover_text,cover_note,hooks_alt,story,script,scenes,cover_done';

const PLAYBOOK: readonly (readonly [string, string[]])[] = [
  ['Portada', [
    'Texto corto con un solo beneficio o curiosidad. Máximo 6 palabras por línea.',
    'Mantén el texto en el cuadro central: la cuadrícula del perfil recorta los bordes.',
    'Alto contraste (texto claro sobre fondo oscuro o al revés) y tu cara visible con una emoción clara.',
    'La portada debe coincidir con los primeros 3 segundos del video.',
    'Revísala en tu teléfono antes de publicar.'
  ]],
  ['Gancho (0 a 3 s)', [
    'Pon texto en pantalla desde el primer segundo: mucha gente ve sin sonido.',
    'Empieza en medio de la acción, sin saludo ni presentación.',
    'Las listas con número (3 errores, 5 cosas) funcionan bien.',
    'Cambia algo en pantalla cada 2 o 3 segundos para mantener la atención.'
  ]],
  ['Estructura de la historia', [
    'Gancho → problema → solución → prueba real → cierre con una acción.',
    'Video de 15 s: gancho 0–3, mensaje 3–12, cierre 12–15.',
    'Video de 30 s: gancho 0–3, problema 3–10, solución 10–22, prueba 22–27, cierre 27–30.',
    'El cierre debe responder lo que abrió el gancho: pregunta, guardar o comentar.'
  ]]
];

export function Publicaciones() {
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Pub[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Pub>>({});
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [msg, setMsg] = useState('');
  const [showPlay, setShowPlay] = useState(false);
  // Los posts que ya tienen su imagen salen arriba, no en la lista de portadas por hacer.
  const [finished, setFinished] = useState<string[]>([]);
  const [withScript, setWithScript] = useState<string[]>([]);

  useEffect(() => {
    void supabase
      .from('studio_pieces')
      .select(COLS)
      .eq('on_hold', false)
      .is('archived_at', null)
      .order('sort_order')
      .then(({ data, error }) => {
        if (error) setMsg(error.message);
        else {
          setRows((data ?? []) as Pub[]);
          // Llegas desde la ficha de un post: se abre ese.
          const want = ((data ?? []) as Pub[]).find((r) => r.id === new URLSearchParams(window.location.search).get('p'));
          if (want) {
            openRow(want);
            window.setTimeout(() => document.getElementById(`pb-${want.id}`)?.scrollIntoView({ block: 'start' }), 80);
          }
        }
      });
    void supabase
      .from('scripts')
      .select('title')
      .then(({ data }) => setWithScript((data ?? []).map((x: { title: string }) => x.title)));
  }, []);

  const list = useMemo(
    () => rows.filter((r) => !finished.includes(r.id) && (filter === 'all' ? true : filter === 'done' ? r.cover_done : !r.cover_done)),
    [rows, filter, finished]
  );
  const cur = rows.find((r) => r.id === open) ?? null;

  function openRow(r: Pub) {
    setOpen(r.id === open ? null : r.id);
    setDraft({ cover_text: r.cover_text, cover_note: r.cover_note, hook: r.hook, hooks_alt: r.hooks_alt, story: r.story });
    setMsg('');
  }

  async function save(extra: Partial<Pub> = {}) {
    if (!cur) return;
    const patch = { ...draft, ...extra };
    const { error } = await supabase.from('studio_pieces').update(patch).eq('id', cur.id);
    if (error) return setMsg(error.message);
    setRows((rs) => rs.map((r) => (r.id === cur.id ? { ...r, ...patch } : r)));
    setMsg('Guardado');
  }

  async function toScript() {
    if (!cur) return;
    await save();
    const r = await pieceToScript({ id: cur.id, title: cur.title, hook: draft.hook ?? cur.hook, story: draft.story ?? cur.story, script: cur.script, status: cur.status });
    setMsg(r.msg);
    if (r.ok) {
      setWithScript((w) => (w.includes(cur.title) ? w : [...w, cur.title]));
      void supabase.from('studio_pieces').select('id,status').eq('id', cur.id).single().then(({ data }) => { if (data) setRows((rs) => rs.map((x) => (x.id === cur.id ? { ...x, status: (data as { status: string }).status } : x))); });
    }
  }

  /** Abre el post entero de la pieza (portada, post, carrusel e historias). Sin guion todavía, empieza la portada con su texto. */
  async function makeCover() {
    if (!cur || busy) return;
    setBusy(true);
    await save();
    const text = (draft.cover_text ?? '').trim();
    if (isPost(cur)) {
      const { mode, doc } = postDoc({ ...cur, cover_text: text }, loadBrand());
      queueOpen(mode, doc);
      return nav('/centro/portadas');
    }
    try {
      const b = await bundleOf({ id: cur.id, title: cur.title, hook: draft.hook ?? cur.hook, script: cur.script }, text);
      if (b?.parts.reel) queueOpen('cover', { ...b.parts.reel, cur: 0, from: { pack: b.id, part: 'reel' } });
      else {
        const brand = loadBrand();
        queueOpen('cover', { size: '916', slides: [{ ...newSlide(brand), layers: [brandText(brand, 'title', text || cur.title, { size: 10 })] }], cur: 0 });
      }
      nav('/centro/portadas');
    } catch {
      setBusy(false);
      setMsg('No pude abrir tu post. Revisa tu conexión y prueba otra vez.');
    }
  }

  async function archive(id: string) {
    const ok = await archivePiece(id);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (!ok) return;
    setOpen(null);
    setRows((x) => x.filter((r) => r.id !== id));
  }

  const hooksList = (t: string | null | undefined) => (t ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

  return (
    <div>
      <h1 className="h1">Publicaciones</h1>
      <p className="lead">Portada, ganchos y estructura de cada pieza en un solo lugar. Todo se puede editar.</p>

      <PostFeed onIds={setFinished} />
      <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {(['all', 'todo', 'done'] as const).map((k) => (
          <button key={k} className={filter === k ? 'btn dark small' : 'btn ghost small'} onClick={() => setFilter(k)}>
            {k === 'all' ? `Todas (${rows.length - finished.length})` : k === 'todo' ? `Portada pendiente (${rows.filter((r) => !r.cover_done && !finished.includes(r.id)).length})` : `Portada lista (${rows.filter((r) => r.cover_done && !finished.includes(r.id)).length})`}
          </button>
        ))}
        <button className="btn ghost small" onClick={() => setShowPlay((v) => !v)}>{showPlay ? 'Ocultar guía' : 'Guía rápida'}</button>
      </div>

      {showPlay && (
        <div className="card" style={{ padding: 14 }}>
          {PLAYBOOK.map(([t, items]) => (
            <div key={t}>
              <h2>{t}</h2>
              <ul style={{ margin: '0 0 10px', paddingLeft: 20 }}>
                {items.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}

      {msg && <p className="muted">{msg}</p>}
      {list.length === 0 && <p className="muted">No hay piezas en este filtro.</p>}

      {list.map((r) => (
        <div key={r.id} id={`pb-${r.id}`} className="card" style={{ padding: 14, scrollMarginTop: 80 }}>
          <div className="row" style={{ cursor: 'pointer' }} onClick={() => openRow(r)}>
            <b><TypeTag id={r.id} title={r.title} />{r.title}</b>
            <small>{withScript.includes(r.title) ? 'con guion · ' : ''}{r.cover_done ? 'portada lista' : r.cover_text ? 'portada por hacer' : 'sin portada'}</small>
          </div>
          {open === r.id && (
            <div>
              <label>
                Texto de la portada
                <textarea rows={3} value={draft.cover_text ?? ''} onChange={(e) => setDraft({ ...draft, cover_text: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
              </label>
              <label>
                Nota de la portada
                <textarea rows={2} value={draft.cover_note ?? ''} onChange={(e) => setDraft({ ...draft, cover_note: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
              </label>
              <label>
                Gancho principal
                <textarea rows={2} value={draft.hook ?? ''} onChange={(e) => setDraft({ ...draft, hook: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
              </label>
              <label>
                Otros ganchos (uno por línea)
                <textarea rows={4} value={draft.hooks_alt ?? ''} onChange={(e) => setDraft({ ...draft, hooks_alt: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
              </label>
              {hooksList(draft.hooks_alt).length > 0 && (
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {hooksList(draft.hooks_alt).map((h) => (
                    <button key={h} className="btn ghost small" onClick={() => setDraft({ ...draft, cover_text: h })}>Usar en portada: {h.slice(0, 28)}</button>
                  ))}
                </div>
              )}
              <label>
                Historia / estructura
                <textarea rows={4} value={draft.story ?? ''} onChange={(e) => setDraft({ ...draft, story: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
              </label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn dark small" onClick={() => void save()}>Guardar</button>
                <button className="btn pink small" disabled={busy} onClick={() => void makeCover()}>{busy ? 'Abriendo…' : isPost(r) ? 'Hacer este post' : withScript.includes(r.title) ? 'Editar el post entero' : 'Hacer portada'}</button>
                {!isPost(r) && <button className="btn dark small" disabled={withScript.includes(r.title)} onClick={() => void toScript()}>{withScript.includes(r.title) ? 'Ya tiene guion' : 'Pasar a guion'}</button>}
                <button className="btn ghost small" onClick={() => void save({ cover_done: !r.cover_done })}>{r.cover_done ? 'Marcar pendiente' : 'Marcar portada lista'}</button>
                <Link className="btn ghost small" to={`/centro/post/${r.id}`}>Abrir ficha</Link>
                <button type="button" className="btn ghost small" onClick={() => void archive(r.id)}>Archivar</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

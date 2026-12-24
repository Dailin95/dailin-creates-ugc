import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MiniTag } from '../components/MiniTag';
import { useMyTags } from '../components/MyTags';
import { TagPanel } from '../components/TagPanel';
import { MAX_MINE, bare, dropTag, keepTag, newId } from '../lib/tags';
import { TAG_SHAPES, newTag, type Tag, type TagShape } from '../lib/site';
import { useToast } from '../lib/toast';
import '../components/mytags.css';

/** «Mis tags»: la colección para el portafolio y los posts. */
export function Tags() {
  const toast = useToast();
  const list = useMyTags();
  const [cur, setCur] = useState<Tag | null>(null);
  const wait = useRef<{ t: number; tag: Tag } | null>(null);
  const box = useRef<HTMLElement>(null);
  const save = (t: Tag) => keepTag(t).catch((e: Error) => toast(e.message, 'error'));
  const flush = () => {
    if (!wait.current) return;
    window.clearTimeout(wait.current.t);
    void save(wait.current.tag);
    wait.current = null;
  };
  const last = useRef(flush);
  last.current = flush;
  useEffect(() => () => last.current(), []);
  function change(p: Partial<Tag>) {
    if (!cur) return;
    const tag = { ...cur, ...p };
    setCur(tag);
    if (wait.current) window.clearTimeout(wait.current.t);
    wait.current = { tag, t: window.setTimeout(() => last.current(), 700) };
  }
  function open(t: Tag | null) {
    flush();
    setCur(t);
    if (t) window.setTimeout(() => box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30);
  }
  function make(t: Tag) {
    if (list.length >= MAX_MINE) return toast(`Ya tienes ${MAX_MINE} tags. Quita uno para hacer otro.`);
    open(t);
    void save(t);
  }
  const shown = cur ? list.map((t) => (t.id === cur.id ? cur : t)) : list;
  return (
    <>
      <h1 className="h1">Mini tags</h1>
      <p className="lead">Haz tus tags aquí y ponlos donde quieras: en tu portafolio y en tus posts.</p>
      {cur && (
        <section className="card form" ref={box} style={{ scrollMarginTop: 80 }}>
          <div className="mt-see"><MiniTag t={cur.es.trim() ? cur : { ...cur, es: 'Escribe aquí' }} lang="es" /></div>
          <TagPanel key={cur.id} tag={cur} onChange={change} />
          <div className="he-row">
            <button type="button" className="btn dark small" onClick={() => open(null)}>Listo</button>
            <button type="button" className="he-link" onClick={() => make({ ...bare(cur), id: newId() })}>Duplicar</button>
            <button type="button" className="he-link" onClick={() => { if (wait.current) window.clearTimeout(wait.current.t); wait.current = null; setCur(null); void dropTag(cur.id).then(() => toast('Quitado. Los que ya pusiste siguen en su lugar.')).catch((e: Error) => toast(e.message, 'error')); }}>Quitar</button>
          </div>
        </section>
      )}
      <section className="card form">
        <h2>Mis tags</h2>
        <div className="mt-new">{(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <button key={k} type="button" className="btn ghost small" onClick={() => make(bare({ ...newTag(k), id: newId() }))}>+ {TAG_SHAPES[k]}</button>)}</div>
        {shown.length === 0 ? <p className="muted">Todavía no tienes tags. Crea el primero arriba.</p> : (
          <div className="mt-grid">
            {shown.map((t) => <button key={t.id} type="button" className={cur?.id === t.id ? 'on' : ''} aria-pressed={cur?.id === t.id} aria-label={`Editar ${t.es || 'tag'}`} onClick={() => open(cur?.id === t.id ? null : t)}><MiniTag t={{ ...t, es: t.es.trim() || '…', size: Math.min(t.size, 130) }} lang="es" /></button>)}
          </div>
        )}
      </section>
      <section className="card form">
        <h2>Úsalos</h2>
        <Link className="btn pink" to="/centro/portafolio?tags=1">Ponerlos en mi portafolio</Link>
        <Link className="btn ghost" to="/centro/portadas?t=texto">Ponerlos en un post</Link>
      </section>
    </>
  );
}

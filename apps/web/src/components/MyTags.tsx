import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MiniTag } from './MiniTag';
import { MAX_MINE, bare, keepTag, myTags, newId, syncTags } from '../lib/tags';
import { useToast } from '../lib/toast';
import type { Tag } from '../lib/site';
import './mytags.css';

export function useMyTags(): Tag[] {
  const [list, setList] = useState(myTags);
  useEffect(() => {
    const again = () => setList(myTags());
    window.addEventListener('dc:tags', again);
    void syncTags().catch(() => undefined);
    return () => window.removeEventListener('dc:tags', again);
  }, []);
  return list;
}

/** «Mis tags» en cualquier editor: tocar uno lo pone. */
export function MyTags({ onPick, link = true }: { onPick: (t: Tag) => void; link?: boolean }) {
  const list = useMyTags();
  return (
    <div className="mt-box">
      <div className="mt-h"><b>Mis tags</b>{link && <Link to="/centro/tags">Editar mis tags</Link>}</div>
      {list.length === 0 ? <p className="muted">Todavía no tienes tags guardados.</p> : (
        <div className="mt-list" role="group" aria-label="Mis tags">
          {list.filter((t) => t.es.trim()).map((t) => <button key={t.id} type="button" aria-label={`Poner ${t.es}`} onClick={() => onPick(t)}><MiniTag t={{ ...t, size: 100 }} lang="es" /></button>)}
        </div>
      )}
    </div>
  );
}

/** Guarda una copia del tag que se está editando. */
export function SaveTag({ tag }: { tag: Tag }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!tag.es.trim()) return toast('Escribe algo en el tag antes de guardarlo.');
    if (myTags().length >= MAX_MINE) return toast(`Ya tienes ${MAX_MINE} tags. Quita uno para guardar otro.`);
    setBusy(true);
    try {
      await keepTag({ ...bare(tag), id: newId() });
      toast('Guardado en Mis tags');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }
  return <button type="button" className="he-link" disabled={busy} onClick={() => void save()}>{busy ? 'Guardando…' : 'Guardar en Mis tags'}</button>;
}

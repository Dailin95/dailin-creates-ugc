import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { PostSheet, coverUrl, type PostItem } from './PostSheet';

type Item = PostItem & { piece_id: string | null };
type Group = { key: string; name: string; items: Item[]; next: Item | undefined };

const clean = (t: string) => t.replace(/^Publicar:\s*/i, '').trim();
/** «Red Mile Deli · La identidad visual»: lo de antes del punto es la marca y junta sus posts. */
const split = (t: string) => {
  const s = clean(t);
  const i = s.indexOf(' · ');
  return i > 0 ? { set: s.slice(0, i).trim(), name: s.slice(i + 3).trim() } : { set: '', name: s };
};
const short = (s: string) => new Date(s).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
const long = (s: string) => new Date(s).toLocaleString('es', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysTo = (s: string) => Math.round((midnight(new Date(s)) - midnight(new Date())) / 864e5);
const away = (s: string) => {
  const n = daysTo(s);
  return n === 0 ? 'Toca hoy' : n === 1 ? 'Mañana' : n > 1 ? `En ${n} días` : n === -1 ? 'Era ayer' : `Era hace ${-n} días`;
};

/** Posts con su imagen ya hecha: cada marca es una sola portada y adentro están todos, por fecha. */
export function PostFeed({ onIds }: { onIds: (ids: string[]) => void }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [album, setAlbum] = useState<string | null>(null);
  useEffect(() => {
    void supabase.from('calendar_items').select('id,title,kind,starts_at,done,notes,cover_path,video_url,caption,account_id,piece_id,campaign_id').eq('kind', 'post').not('cover_path', 'is', null).not('piece_id', 'is', null).order('starts_at').then(({ data }) => {
      const xs = (data ?? []) as Item[];
      setRows(xs);
      onIds(xs.map((x) => x.piece_id as string));
    });
  }, [onIds]);
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const r of rows) {
      const key = split(r.title).set || r.id;
      m.set(key, [...(m.get(key) ?? []), r]);
    }
    return [...m].map(([key, items]): Group => ({ key, items, name: items.length > 1 ? key : clean(items[0].title), next: items.find((x) => !x.done) }));
  }, [rows]);
  const cur = rows.find((r) => r.id === open);
  const box = groups.find((g) => g.key === album);
  useEffect(() => {
    if (!box || cur) return undefined;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAlbum(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [box, cur]);
  if (!rows.length) return null;
  return (
    <section className="pfeed">
      <h2 className="ov-h">Posts terminados</h2>
      <div className="pf-sets">
        {groups.map((g) => {
          const many = g.items.length > 1;
          const face = g.items[0];
          return (
            <button key={g.key} type="button" className={many ? 'pf-set many' : 'pf-set'} onClick={() => (many ? setAlbum(g.key) : setOpen(face.id))}>
              <span className="im">
                <img src={coverUrl(face.cover_path)} alt="" loading="lazy" width={400} height={500} />
              </span>
              <b>{g.name}</b>
              <small>{many && `${g.items.length} posts · `}{g.next ? `${many ? 'sigue ' : ''}${short(g.next.starts_at)}` : '✓ Publicado'}</small>
            </button>
          );
        })}
      </div>
      {box && !cur && createPortal(
        <div className="ps-back" role="dialog" aria-modal="true" aria-label={`Posts de ${box.name}`} onClick={(e) => e.target === e.currentTarget && setAlbum(null)}>
          <div className="ps">
            <div className="ps-top">
              <div>
                <h2>{box.name}</h2>
                <small className="pf-count">{box.items.filter((x) => x.done).length} de {box.items.length} publicados</small>
              </div>
              <button type="button" className="btn ghost small" autoFocus onClick={() => setAlbum(null)}>Cerrar</button>
            </div>
            <ol className="pf-list">
              {box.items.map((r, i) => (
                <li key={r.id}>
                  <button type="button" className={r.done ? 'done' : r.id === box.next?.id ? 'next' : ''} onClick={() => setOpen(r.id)}>
                    <img src={coverUrl(r.cover_path)} alt="" loading="lazy" width={400} height={500} />
                    <span>
                      <em>{r.done ? '✓ Publicado' : r.id === box.next?.id ? `Sigue este · ${away(r.starts_at)}` : away(r.starts_at)}</em>
                      <b>{i + 1}. {split(r.title).name}</b>
                      <small>{long(r.starts_at)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>,
        document.body
      )}
      {cur && <PostSheet item={cur} onClose={() => setOpen(null)} onArchived={() => setRows((rs) => rs.filter((r) => r.id !== cur.id))} onChange={(x) => setRows((rs) => rs.map((r) => (r.id === x.id ? { ...r, ...x } : r)))} />}
    </section>
  );
}

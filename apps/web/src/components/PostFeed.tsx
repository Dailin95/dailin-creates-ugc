import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { PostSheet, coverUrl, type PostItem } from './PostSheet';

type Item = PostItem & { piece_id: string | null };
const day = (s: string) => new Date(s).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });

/** Posts con su imagen ya hecha, por fecha: tocar uno abre la imagen, el texto y el archivo de Drive. */
export function PostFeed({ onIds }: { onIds: (ids: string[]) => void }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    void supabase.from('calendar_items').select('id,title,kind,starts_at,done,notes,cover_path,video_url,caption,piece_id').eq('kind', 'post').not('cover_path', 'is', null).not('piece_id', 'is', null).order('starts_at').then(({ data }) => {
      const xs = (data ?? []) as Item[];
      setRows(xs);
      onIds(xs.map((x) => x.piece_id as string));
    });
  }, [onIds]);
  if (!rows.length) return null;
  const cur = rows.find((r) => r.id === open);
  return (
    <section className="pfeed">
      <h2 className="ov-h">Posts terminados ({rows.length})</h2>
      <div>
        {rows.map((r) => (
          <button key={r.id} type="button" onClick={() => setOpen(r.id)}>
            <span className="im"><img src={coverUrl(r.cover_path)} alt="" loading="lazy" width={400} height={500} /></span>
            <b>{r.title.replace(/^Publicar:\s*/i, '')}</b>
            <small>{r.done ? '✓ Publicado' : day(r.starts_at)}</small>
          </button>
        ))}
      </div>
      {cur && <PostSheet item={cur} onClose={() => setOpen(null)} onChange={(x) => setRows((rs) => rs.map((r) => (r.id === x.id ? { ...r, ...x } : r)))} />}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BOARDS, boards, photoUrl, syncBoards } from '../lib/tablero';
import type { Board } from '../lib/tomas';
import './tablero.css';

export function useBoards(): Board[] {
  const [list, setList] = useState(boards);
  useEffect(() => {
    const up = () => setList(boards());
    const go = () => { if (document.visibilityState === 'visible') void syncBoards().catch(() => undefined); };
    window.addEventListener(BOARDS, up);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', go);
    go();
    return () => {
      window.removeEventListener(BOARDS, up);
      window.removeEventListener('online', go);
      document.removeEventListener('visibilitychange', go);
    };
  }, []);
  return list;
}

export function Pic({ id, alt }: { id: string; alt: string }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    void photoUrl(id).then((u) => on && setUrl(u));
    return () => { on = false; };
  }, [id]);
  if (url === null) return <span className="tb-lost">No pude abrir esta foto. Revisa tu internet.</span>;
  return url ? <img src={url} alt={alt} draggable={false} /> : <span className="tb-wait" aria-hidden="true" />;
}

/** Las fotos del tablero de un video, para verlas mientras se graba. */
export function ShotPics({ piece }: { piece: string }) {
  const list = useBoards();
  const row = list.flatMap((b) => b.rows).find((r) => r.piece === piece && r.cells.some((c) => c.img));
  if (!row) return <p><Link className="btn ghost small" to="/centro/tablero">Poner fotos en mi tablero</Link></p>;
  return (
    <div className="tb-strip">
      {row.cells.map((c, i) => c.img && (
        <figure key={c.id}>
          <div className="tb-pic"><Pic id={c.img} alt={c.text || 'Foto de referencia'} /></div>
          <figcaption>{i + 1}. {c.text}</figcaption>
        </figure>
      ))}
    </div>
  );
}

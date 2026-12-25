import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { restorePiece } from '../lib/archive';
import { matches } from '../lib/match';
import { useToast } from '../lib/toast';
import { TypeTag } from '../components/TypeTag';
import './studio.css';
import './archivo.css';

type Saved = { kind: string; starts_at: string; caption: string | null };
type Row = { id: string; title: string; hook: string | null; status: string; archived_at: string; archived_dates: Saved[]; series: { name: string } | null };
const STAGE: Record<string, string> = { idea: 'Idea', script: 'Guion', shoot: 'Grabación', edit: 'Edición', ready: 'Listo', published: 'Publicado' };
const day = (v: string) => new Date(v).toLocaleDateString('es', { day: 'numeric', month: 'long' });

/** Lo que decidiste no hacer por ahora. Nada se borra solo; «Devolver» lo pone donde estaba. */
export function Archivo() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [busy, setBusy] = useState('');
  const asked = params.get('q');
  useEffect(() => { if (asked) setQ(asked); }, [asked]);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('studio_pieces').select('id,title,hook,status,archived_at,archived_dates,series:studio_series(name)').not('archived_at', 'is', null).order('archived_at', { ascending: false });
    if (e) return setError('No pude cargar tu archivo. Revisa tu internet y toca «Actualizar» arriba.');
    setError('');
    setRows((data ?? []) as unknown as Row[]);
  }, []);
  useEffect(() => void load(), [load]);

  const shown = useMemo(() => (rows ?? []).filter((r) => !q.trim() || matches(`${r.title} ${r.hook ?? ''} ${r.series?.name ?? ''}`, q)), [rows, q]);

  async function back(r: Row) {
    setBusy(r.id);
    const { ok, at } = await restorePiece(r.id);
    setBusy('');
    if (!ok) return toast('No se pudo devolver. Revisa tu conexión y prueba otra vez.', 'error');
    setRows((x) => (x ?? []).filter((y) => y.id !== r.id));
    toast(at ? `Devuelta. Su primera fecha es el ${day(at)}.` : `Devuelta a ${STAGE[r.status] ?? 'su etapa'}. No tenía fecha.`);
  }

  return (
    <div className="arc">
      <h1 className="h1">Archivo</h1>
      <p className="lead">Lo que no vas a hacer por ahora. Al devolver algo, vuelve a su etapa y al calendario.</p>
      {error && <div className="error">{error}</div>}
      {!rows && !error && <div className="skeleton" />}
      {rows?.length === 0 && <div className="empty">Tu archivo está vacío. Para guardar algo aquí, abre una pieza o un post y toca «Archivar».</div>}
      {rows && rows.length > 5 && <input type="search" className="arc-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en ${rows.length} archivadas`} aria-label="Buscar en tu archivo" />}
      {rows && rows.length > 0 && shown.length === 0 && <p className="muted">Nada en tu archivo coincide con «{q}».</p>}
      {shown.map((r) => {
        const cap = r.archived_dates.find((d) => d.caption)?.caption;
        const post = r.archived_dates.find((d) => d.kind === 'post');
        return (
          <article key={r.id} className="card arc-row">
            <div className="arc-t">
              <span>{r.series && <span className="st-tag">{r.series.name}</span>}<span className="st-tag">{STAGE[r.status] ?? r.status}</span><TypeTag id={r.id} title={r.title} /></span>
              <h2>{r.title}</h2>
              <p className="muted">{post ? `Iba para el ${day(post.starts_at)}` : 'Sin fecha'}</p>
              {cap && <details><summary>Ver su caption</summary><p className="arc-cap">{cap}</p></details>}
            </div>
            <button type="button" className="btn dark small" disabled={busy === r.id} aria-label={`Devolver ${r.title}`} onClick={() => void back(r)}>{busy === r.id ? 'Devolviendo…' : 'Devolver'}</button>
          </article>
        );
      })}
    </div>
  );
}

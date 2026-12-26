import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { postUrl } from '../lib/post';
import { supabase } from '../lib/supabase';

type P = { id: string; title: string; hook: string | null; status: string; campaign_id?: string | null; on_hold?: boolean };
type C = { id: string; title: string; brand_id: string | null };

/** Los posts de marcas, aparte de los tuyos: primero las campañas activas y después las que esperan respuesta. */
export function BrandPosts({ list, stage }: { list: P[]; stage: (s: string) => string }) {
  const [camps, setCamps] = useState<C[]>([]);
  useEffect(() => {
    void supabase.from('campaigns').select('id,title,brand_id').then(({ data }) => setCamps((data ?? []) as C[]));
  }, []);
  const groups = useMemo(() => {
    const m = new Map<string, P[]>();
    for (const p of list) if (p.campaign_id) m.set(p.campaign_id, [...(m.get(p.campaign_id) ?? []), p]);
    return [...m].map(([id, ps]) => ({ c: camps.find((x) => x.id === id), id, ps, wait: ps.some((x) => x.on_hold) })).sort((a, b) => Number(a.wait) - Number(b.wait));
  }, [list, camps]);
  if (!groups.length) return <div className="empty">No tienes posts de marcas. Aquí salen cuando una marca tiene campaña.</div>;
  return (
    <div className="bp">
      {groups.map((g) => (
        <section key={g.id} className="card">
          <p className="fp-tags"><span className={`st-tag${g.wait ? ' fp-hold' : ''}`}>{g.wait ? 'En espera' : 'Campaña activa'}</span></p>
          <h2>{g.c?.title ?? 'Campaña'}</h2>
          {g.wait && <p className="muted">No se graban ni llevan fecha hasta que te acepten. Son borradores: después se ajustan a lo que pida la marca.</p>}
          {[...g.ps].sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true })).map((p) => (
            <Link key={p.id} className="fm-row" to={postUrl(p.id)}><span><b>{p.title}</b>{p.hook && <small>{p.hook}</small>}</span><em>{g.wait ? 'Borrador' : stage(p.status)}</em></Link>
          ))}
          {g.c?.brand_id && <div className="actions"><Link className="btn ghost small" to={`/centro/marcas/${g.c.brand_id}`}>{g.wait ? 'Abrir la marca o activar' : 'Abrir la marca'}</Link></div>}
        </section>
      ))}
    </div>
  );
}

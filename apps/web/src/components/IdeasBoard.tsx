import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './summary.css';

type P = { id: string; title: string; hook: string | null; format: string | null; series_id: string | null };

const GROUPS: Array<[string, RegExp | ((p: P) => boolean)]> = [
  ['Posts de una sola imagen', (p) => /single post|carrusel|carousel/i.test(p.format ?? '') || /^carrusel/i.test(p.title)],
  ['Perfumes', /perfum|fragrance|floral|golden|sexy|daisy|gucci|after dark|colecci/i],
  ['Skincare y rutina', /cerave|curology|precision|piel|skin|rutina|toner|moistur/i],
  ['Apps, edición y UGC', /app|ugc|portafolio|edit|clientes|ins y outs|recap|primera impresi/i]
];

// Las ideas que siguen en etapa Idea en Publicaciones, agrupadas por tema. Solo lectura.
export function IdeasBoard() {
  const [rows, setRows] = useState<P[] | null>(null);

  useEffect(() => {
    void Promise.all([
      supabase.from('studio_pieces').select('id,title,hook,format,series_id').eq('status', 'idea').order('sort_order'),
      supabase.from('studio_series').select('id').eq('kind', 'ai_series')
    ]).then(([p, ai]) => {
      const ids = new Set((ai.data ?? []).map((x: { id: string }) => x.id));
      setRows(((p.data ?? []) as P[]).filter((x) => !(x.series_id && ids.has(x.series_id))));
    });
  }, []);

  const groups = useMemo(() => {
    const left = [...(rows ?? [])];
    const out: Array<[string, P[]]> = [];
    for (const [name, test] of GROUPS) {
      const hit = left.filter((p) => (typeof test === 'function' ? test(p) : test.test(`${p.title} ${p.format ?? ''}`)));
      hit.forEach((h) => left.splice(left.indexOf(h), 1));
      if (hit.length) out.push([name, hit]);
    }
    if (left.length) out.push(['Otras', left]);
    return out;
  }, [rows]);

  if (rows === null || rows.length === 0) return null;
  return (
    <section className="ib">
      <h2>Ideas del Studio ({rows.length})</h2>
      <p className="muted">Las que aún no tienen guion, agrupadas por tema. Para pasarlas a guion, ve a Publicaciones.</p>
      {groups.map(([name, list]) => (
        <details key={name} className="card ib-g" open={list.length <= 6}>
          <summary>
            {name} <small>{list.length}</small>
          </summary>
          {list.map((p) => (
            <div key={p.id} className="ib-i">
              <b>{p.title}</b>
              {p.hook && p.hook !== p.title && <p>{p.hook}</p>}
            </div>
          ))}
          <Link className="btn ghost small" to="/centro/publicaciones">
            Abrir en Publicaciones
          </Link>
        </details>
      ))}
    </section>
  );
}

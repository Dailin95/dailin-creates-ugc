import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadBrand, queueOpen } from '../lib/design';
import { isCarousel, isPost, postDoc } from '../lib/single';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './summary.css';

type P = { id: string; title: string; hook: string | null; format: string | null; series_id: string | null; script: string | null; scenes: string | null; cover_text: string | null; notes: string | null };
const POSTS = 'Posts de una sola imagen';

const GROUPS: Array<[string, RegExp | ((p: P) => boolean)]> = [
  [POSTS, (p) => isPost(p) || /carrusel|carousel/i.test(p.format ?? '')],
  ['Perfumes', /perfum|fragrance|floral|golden|sexy|daisy|gucci|after dark|colecci/i],
  ['Skincare y rutina', /cerave|curology|precision|piel|skin|rutina|toner|moistur/i],
  ['Apps, edición y UGC', /app|ugc|portafolio|edit|clientes|ins y outs|recap|primera impresi/i]
];

// Las ideas que siguen en etapa Idea en Publicaciones, agrupadas por tema. Los posts de una imagen se hacen desde aquí.
export function IdeasBoard() {
  const [rows, setRows] = useState<P[] | null>(null);
  const nav = useNavigate();
  const toast = useToast();
  function make(p: P) {
    const { mode, doc } = postDoc(p, loadBrand());
    queueOpen(mode, doc);
    nav('/centro/portadas');
  }
  async function finish(p: P) {
    const { error } = await supabase.from('studio_pieces').update({ status: 'ready', cover_done: true }).eq('id', p.id);
    if (error) return toast('No se guardó. Revisa tu conexión y prueba otra vez.', 'error');
    setRows((r) => (r ?? []).filter((x) => x.id !== p.id));
    return toast('Listo. Ya está en «Listo» en tu Studio.');
  }
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Caption copiado.')).catch(() => toast('No se pudo copiar. Mantén el dedo sobre el texto y cópialo.', 'error'));

  useEffect(() => {
    void Promise.all([
      supabase.from('studio_pieces').select('id,title,hook,format,series_id,script,scenes,cover_text,notes').eq('status', 'idea').eq('on_hold', false).is('archived_at', null).order('sort_order'),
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
      <p className="muted">Las que aún no tienen guion, agrupadas por tema. Los posts de una imagen se hacen aquí mismo: toca uno. Los videos se pasan a guion en Publicaciones.</p>
      {groups.map(([name, list]) => (
        <details key={name} className="card ib-g" open={list.length <= 6}>
          <summary>
            {name} <small>{list.length}</small>
          </summary>
          {name === POSTS && list.map((p) => {
            const steps = (p.scenes ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
            const car = isCarousel(p);
            return (
              <details key={p.id} className="ib-post">
                <summary>{p.title}</summary>
                {!car && steps.length > 0 && <><b>1. Toma la foto</b><ul>{steps.map((x) => <li key={x}>{x}</li>)}</ul></>}
                <b>{car ? '1. Abre el carrusel' : '2. Ponla en el diseño'}</b>
                <p>{car ? 'Ya viene escrito con tu estilo. Cambia lo que quieras y agrega tus fotos.' : 'El texto y tu usuario ya están puestos. Toca el hueco, sube tu foto y luego «Guardar».'}</p>
                <button type="button" className="btn pink" onClick={() => make(p)}>{car ? 'Hacer este carrusel' : 'Hacer este post'}</button>
                {p.notes && <><b>{car ? '2' : '3'}. Copia el caption</b><p className="ib-cap">{p.notes}</p><button type="button" className="btn dark small" onClick={() => void copy(p.notes ?? '')}>Copiar caption</button></>}
                <button type="button" className="btn ghost small" onClick={() => void finish(p)}>Ya lo hice</button>
              </details>
            );
          })}
          {name !== POSTS && list.map((p) => (
            <div key={p.id} className="ib-i">
              <b><Link to={`/centro/post/${p.id}`}>{p.title}</Link></b>
              {p.hook && p.hook !== p.title && <p>{p.hook}</p>}
            </div>
          ))}
          {name !== POSTS && <Link className="btn ghost small" to="/centro/publicaciones">Abrir en Publicaciones</Link>}
        </details>
      ))}
    </section>
  );
}

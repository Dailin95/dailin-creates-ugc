import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadBrand, queueOpen } from '../lib/design';
import { isCarousel, isPost, postDoc } from '../lib/single';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { Pager, usePages } from './Pager';
import './summary.css';

type P = { id: string; title: string; hook: string | null; format: string | null; series_id: string | null; script: string | null; scenes: string | null; cover_text: string | null; notes: string | null };
const isDesignIdea = (p: P) => isPost(p) || /carrusel|carousel/i.test(p.format ?? '');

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

  const [open, setOpen] = useState<string | null>(null);
  const pages = usePages(rows ?? [], 'sin-guion');
  const p = rows?.find((x) => x.id === open);

  if (rows === null) return <div className="skeleton" />;
  if (p) {
    const steps = (p.scenes ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
    const car = isCarousel(p);
    return (
      <article className="card ib-post">
        <button type="button" className="btn ghost small" onClick={() => setOpen(null)}>‹ Todas las ideas</button>
        <h2>{p.title}</h2>
        {!car && steps.length > 0 && <><b>1. Toma la foto</b><ul>{steps.map((x) => <li key={x}>{x}</li>)}</ul></>}
        <b>{car ? '1. Abre el carrusel' : '2. Ponla en el diseño'}</b>
        <p>{car ? 'Ya viene escrito con tu estilo. Cambia lo que quieras y agrega tus fotos.' : 'El texto y tu usuario ya están puestos. Toca el hueco, sube tu foto y luego «Guardar».'}</p>
        <button type="button" className="btn pink" onClick={() => make(p)}>{car ? 'Hacer este carrusel' : 'Hacer este post'}</button>
        {p.notes && <><b>{car ? '2' : '3'}. Copia el caption</b><p className="ib-cap">{p.notes}</p><button type="button" className="btn dark small" onClick={() => void copy(p.notes ?? '')}>Copiar caption</button></>}
        <button type="button" className="btn ghost small" onClick={() => void finish(p).then(() => setOpen(null))}>Ya lo hice</button>
      </article>
    );
  }
  if (!rows.length) return null;
  return (
    <section className="ib-now" aria-label="Ideas sin guion">
      <p className="muted">{rows.length === 1 ? 'Una idea' : `${rows.length} ideas`} sin guion. Toca una para seguir con ella.</p>
      <div className="card pg-list">
        {pages.shown.map((x) => {
          const inside = <><span><b>{x.title}</b><small>{x.hook && x.hook !== x.title ? x.hook : isDesignIdea(x) ? 'Se diseña, no se graba' : 'Falta su guion'}</small></span><i aria-hidden="true">›</i></>;
          return isDesignIdea(x) ? <button key={x.id} type="button" className="pg-row" onClick={() => setOpen(x.id)}>{inside}</button> : <Link key={x.id} className="pg-row" to={`/centro/post/${x.id}`}>{inside}</Link>;
        })}
      </div>
      <Pager {...pages} />
    </section>
  );
}

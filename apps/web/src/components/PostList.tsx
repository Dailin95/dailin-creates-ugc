import { useState } from 'react';
import type { ImgCache } from '../lib/design';
import type { PackRow } from '../lib/paquete';
import { dayOf, type Ask, type Dates } from '../lib/postreq';
import { SlideView } from './CarouselStudio';
import './posts.css';

const FEW = 4;
/** Tus posts y carruseles, de lo que sale primero a lo que no tiene fecha. */
export function PostList({ rows, dates, asks, cache, onOpen }: { rows: PackRow[]; dates: Dates; asks: Ask[]; cache: ImgCache; onOpen: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const first = (x: PackRow) => { const d = dates.get(x.title); return [d?.post, d?.carousel].filter(Boolean).sort()[0] ?? '9999'; };
  const list = [...rows].sort((a, b) => first(a).localeCompare(first(b)));
  const asked = (x: PackRow) => asks.some((a) => a.title === x.title);
  const done = (x: PackRow) => Boolean(x.ok?.post && x.ok.carousel);
  const wait = list.filter((x) => asked(x));
  const todo = list.filter((x) => !asked(x) && !done(x));
  const ready = list.filter((x) => !asked(x) && done(x));
  const card = (x: PackRow) => {
    const d = dates.get(x.title);
    const when = first(x);
    return (
      <button key={x.id} type="button" className="po-card" onClick={() => onOpen(x.id)}>
        <span className="po-pair">
          {x.post && <SlideView doc={x.post} i={0} cache={cache} w={92} />}
          {x.carousel && <SlideView doc={x.carousel} i={0} cache={cache} w={92} />}
        </span>
        <span className="po-txt">
          <b>{x.title}</b>
          <small>{d && when !== '9999' ? `Sale el ${dayOf(when)}` : 'Sin fecha todavía'}</small>
          <small>{x.ok?.post && !x.ok.carousel ? 'Post aprobado ✓ · falta el carrusel' : x.ok?.carousel && !x.ok.post ? 'Carrusel aprobado ✓ · falta el post' : `Post y carrusel de ${x.carousel?.slides.length ?? 0}`}</small>
        </span>
        <span className="po-go" aria-hidden="true">›</span>
      </button>
    );
  };
  return (
    <>
      <section className="card po">
        <h2>Por revisar ({todo.length})</h2>
        {!todo.length && <p className="muted">No tienes nada por revisar.</p>}
        {(all ? todo : todo.slice(0, FEW)).map(card)}
        {todo.length > FEW && <button type="button" className="btn ghost small" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver los otros ${todo.length - FEW}`}</button>}
      </section>
      {wait.length > 0 && <section className="card po"><h2>Con cambio pedido ({wait.length})</h2>{wait.map(card)}</section>}
      {ready.length > 0 && <section className="card po"><h2>Aprobados ({ready.length})</h2>{ready.map(card)}</section>}
    </>
  );
}

/** Aprobar o pedir un cambio, debajo de cada diseño. */
export function Verdict({ name, ok, ask, busy, onOk, onAsk, onDrop }: { name: string; ok: boolean; ask?: Ask; busy: boolean; onOk: (v: boolean) => void; onAsk: (t: string) => Promise<boolean>; onDrop: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState('');
  if (ask) return (
    <div className="po-ask" role="status">
      <p><b>Cambio pedido.</b> {ask.body.replace(/^(Post|Carrusel):\s*/, '')}</p>
      <p className="muted">El agente lo hace en su próximo turno: miércoles o domingo por la noche.</p>
      <button type="button" className="btn ghost small" disabled={busy} onClick={() => onDrop(ask.id)}>Ya no hace falta</button>
    </div>
  );
  return (
    <div className="po-verdict">
      <div className="actions">
        <button type="button" className={ok ? 'btn dark' : 'btn pink'} aria-pressed={ok} disabled={busy} onClick={() => onOk(!ok)}>{ok ? 'Aprobado ✓' : `Aprobar ${name}`}</button>
        <button type="button" className="btn ghost" aria-expanded={open} onClick={() => setOpen(!open)}>Pedir un cambio</button>
      </div>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); void onAsk(t).then((y) => { if (y) { setOpen(false); setT(''); } }); }}>
          <label>{`¿Qué le cambio ${name === "el post" ? "al post" : "al carrusel"}?`}<textarea rows={3} value={t} placeholder="Ejemplo: hazlo más corto y cambia el cierre." onChange={(e) => setT(e.target.value)} /></label>
          <button className="btn dark small" disabled={busy || t.trim().length < 4}>Enviar al agente</button>
          <p className="muted">Es para los textos. El estilo, las fotos y la letra los cambias tú aquí mismo, al momento.</p>
        </form>
      )}
    </div>
  );
}

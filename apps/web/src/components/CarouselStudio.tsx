import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LOOKS, SIZES, loadDocAll, renderSlideOf, type Doc, type ImgCache, type Look } from '../lib/design';
import './carousel-studio.css';

/** Una diapositiva dibujada con la misma función que la descarga. `w`: ancho en pantalla para calcular la nitidez. */
export function SlideView({ doc, i, cache, w, fluid = false }: { doc: Doc; i: number; cache: ImgCache; w: number; fluid?: boolean }) {
  const size = doc.size;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const { w: W, h: H } = SIZES[size];
    const k = Math.min(1, (w * 2) / W);
    void loadDocAll(doc, cache).then(() => {
      const c = ref.current;
      if (!live || !c || !doc.slides[i]) return;
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      const g = c.getContext('2d');
      if (!g) return;
      g.setTransform(k, 0, 0, k, 0, 0);
      renderSlideOf(g, doc, i, cache.get);
    });
    return () => {
      live = false;
    };
  }, [doc, i, size, cache, w]);
  return <canvas ref={ref} style={fluid ? { width: '100%', aspectRatio: `${SIZES[size].w} / ${SIZES[size].h}` } : { width: w, borderRadius: 10, boxShadow: '0 2px 10px rgba(0,0,0,.12)', background: '#fff', flex: '0 0 auto' }} />;
}

export type Version = { key: Look | 'manera'; doc: Doc };
/** Las versiones de una imagen suelta (portada o post): tocar una la pone. */
export function VersionRow({ name, versions, now, cache, busy, onVersion }: { name: string; versions: Version[]; now: Version['key'] | ''; cache: ImgCache; busy: boolean; onVersion: (v: Version) => void }) {
  return (
    <div className="cs"><div className="cs-vers" role="group" aria-label={`Versiones de ${name}`}>
      {versions.map((v) => (
        <button key={v.key} type="button" className={now === v.key ? 'on' : ''} aria-pressed={now === v.key} disabled={busy} onClick={() => onVersion(v)}>
          <SlideView doc={v.doc} i={0} cache={cache} w={84} />
          {v.key === 'manera' ? 'Mi manera' : LOOKS[v.key].label}
        </button>
      ))}
    </div></div>
  );
}
type Props = {
  doc: Doc;
  cache: ImgCache;
  name: string;
  versions: Version[];
  /** La versión que tiene puesta; vacío si la cambiaste a mano. */
  now: Version['key'] | '';
  onVersion: (v: Version) => void;
  onEdit: (i: number) => void;
  onSave: (only?: number) => void;
  busy: boolean;
  /** El caption y sus botones: al lado en pantalla grande, debajo en el teléfono. */
  side?: ReactNode;
};

/** El carrusel en grande: se pasa con el dedo o con las flechas, se cambia de versión y se guarda. */
export function CarouselStudio({ doc, cache, name, versions, now, onVersion, onEdit, onSave, busy, side }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const n = doc.slides.length;
  const cur = Math.min(at, n - 1);
  const go = (i: number, smooth = true) => {
    const v = view.current;
    if (v) v.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * v.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  };
  const covers = useMemo(() => versions.map((v) => ({ ...v, doc: { ...v.doc, slides: v.doc.slides.slice(0, 2) } })), [versions]);
  return (
    <div className="cs">
      {versions.length > 1 && (
        <div className="cs-vers" role="group" aria-label={`Versiones de ${name}`}>
          {covers.map((v, i) => (
            <button key={v.key} type="button" className={now === v.key ? 'on' : ''} aria-pressed={now === v.key} disabled={busy} onClick={() => { onVersion(versions[i]); go(0, false); }}>
              <SlideView doc={v.doc} i={0} cache={cache} w={76} />
              {v.key === 'manera' ? 'Mi manera' : LOOKS[v.key].label}
            </button>
          ))}
        </div>
      )}
      <div className="cs-main">
        <div className="cs-stage">
          <div className="cs-frame">
            <div ref={view} className="cs-view" tabIndex={0} role="group" aria-label={`${name}: ${n} diapositivas`} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
              {doc.slides.map((s, i) => <div key={s.id}><SlideView doc={doc} i={i} cache={cache} w={400} fluid /></div>)}
            </div>
          </div>
          <div className="cs-nav">
            <button type="button" className="cs-arrow" aria-label="Diapositiva anterior" disabled={cur === 0} onClick={() => go(cur - 1)}>‹</button>
            <div className="cs-dots" role="group" aria-label="Ir a una diapositiva">
            {doc.slides.map((s, i) => <button key={s.id} type="button" className={i === cur ? 'on' : ''} aria-current={i === cur ? 'true' : undefined} aria-label={`Diapositiva ${i + 1}`} onClick={() => go(i)}><SlideView doc={doc} i={i} cache={cache} w={44} /></button>)}
            </div>
            <button type="button" className="cs-arrow" aria-label="Diapositiva siguiente" disabled={cur === n - 1} onClick={() => go(cur + 1)}>›</button>
          </div>
        </div>
        <div className="cs-side">
          <div className="actions">
            <button type="button" className="btn pink small" disabled={busy} onClick={() => onSave()}>Guardar las {n}</button>
            <button type="button" className="btn dark small" onClick={() => onEdit(cur)}>Editar esta</button>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => onSave(cur)}>Guardar solo la {cur + 1}</button>
          </div>
          {side}
        </div>
      </div>
    </div>
  );
}

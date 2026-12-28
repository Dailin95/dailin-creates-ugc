import { SALE } from '../lib/edicion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_SITE_TAGS, TAG_SHAPES, newTag, type SiteCfg, type SiteTag, type Tag, type TagShape } from '../lib/site';
import type { DraftForm } from '../lib/draft';
import type { ToEditor, ToPage } from '../lib/tagdrag';
import { bare, newId } from '../lib/tags';
import { useToast } from '../lib/toast';
import { MyTags, SaveTag } from './MyTags';
import { TagPanel } from './TagPanel';

/** Tu página de verdad, en teléfono o computadora, para poner mini tags en cualquier sección. Todo queda en el borrador. */
export function TagStage({ f, onChange, onClose }: { f: DraftForm; onChange: (fn: (s: SiteCfg) => SiteCfg) => void; onClose: () => void }) {
  const toast = useToast();
  const [wide, setWide] = useState(false);
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState('');
  const [box, setBox] = useState({ w: 390, h: 600 });
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  /** Recién puestos: esperan a que la página diga qué sección se está viendo. */
  const waiting = useRef(new Map<string, Tag>());
  const wideRef = useRef(wide);
  wideRef.current = wide;
  const tags = f.site.tags;
  const cur = tags.find((t) => t.id === sel);
  const send = (m: ToPage) => frame.current?.contentWindow?.postMessage(m, window.location.origin);
  const design = wide ? 1280 : 390;
  const scale = Math.min(wide ? 1 : 1.25, box.w / design);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const had = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = had;
    };
  }, []);
  // Cada cambio se ve en la página al momento.
  useEffect(() => {
    if (ready) send({ dc: 'tags', k: 'form', form: f, sel });
  }, [f, sel, ready]);

  const place = useRef(onChange);
  place.current = onChange;
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      const m = e.data as ToEditor;
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || m?.dc !== 'tags') return;
      if (m.k === 'listo') setReady(true);
      if (m.k === 'toca') setSel(m.id);
      if (m.k === 'portada') toast('Los tags de arriba se mueven en Portafolio › Portada.');
      if (m.k === 'falta') toast('Ese tag está en una sección que no se ve. Toca «Traer aquí».');
      if (m.k === 'lugar') {
        const fresh = waiting.current.get(m.id);
        waiting.current.delete(m.id);
        place.current((s) => ({
          ...s,
          tags: fresh ? [...s.tags, { ...fresh, p: m.spot }] : s.tags.map((t): SiteTag => (t.id !== m.id ? t : wideRef.current ? { ...t, w: m.spot } : { ...t, p: m.spot }))
        }));
      }
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, [toast]);

  function add(t: Tag) {
    if (tags.length >= MAX_SITE_TAGS) return toast(`Ya tienes ${MAX_SITE_TAGS} en tu página. Quita uno para poner otro.`);
    const x = { ...bare(t), id: newId() };
    waiting.current.set(x.id, x);
    send({ dc: 'tags', k: 'aqui', id: x.id });
    setSel(x.id);
  }
  const up = (p: Partial<Tag>) => onChange((s) => ({ ...s, tags: s.tags.map((t) => (t.id === sel ? { ...t, ...p } : t)) }));

  return createPortal(
    <div className="ts" role="dialog" aria-modal="true" aria-label="Poner tags en tu página">
      <div className="ts-top">
        <div className="he-seg" role="group" aria-label="Cómo se ve">
          <button type="button" className={wide ? '' : 'on'} aria-pressed={!wide} onClick={() => setWide(false)}>Teléfono</button>
          <button type="button" className={wide ? 'on' : ''} aria-pressed={wide} onClick={() => setWide(true)}>Computadora</button>
        </div>
        <button type="button" onClick={onClose}>Listo</button>
      </div>
      <div className="ts-stage" ref={stage}>
        <iframe ref={frame} title="Tu portafolio" src={`${import.meta.env.BASE_URL}${SALE ? 'vista' : ''}?preview=1&edit=tags&lang=es`} style={{ width: design, height: box.h / scale, transform: `scale(${scale})`, left: Math.max(0, (box.w - design * scale) / 2) }} />
        {!ready && <p className="ts-wait" role="status">Abriendo tu página…</p>}
      </div>
      <div className="ts-low">
        {cur ? (
          <>
            <div className="he-panel-h"><b>{cur.es || 'Mini tag'}</b><button type="button" onClick={() => setSel('')}>Hecho</button></div>
            <TagPanel key={cur.id} tag={cur} onChange={up} />
            <div className="he-row">
              <button type="button" className="he-link" onClick={() => send({ dc: 'tags', k: 'aqui', id: cur.id })}>Traer aquí</button>
              <button type="button" className="he-link" onClick={() => add(cur)}>Duplicar</button>
              <SaveTag tag={cur} />
              <button type="button" className="he-link" onClick={() => { onChange((s) => ({ ...s, tags: s.tags.filter((t) => t.id !== cur.id) })); setSel(''); }}>Quitar</button>
            </div>
          </>
        ) : (
          <>
            {ready && <MyTags link={false} onPick={add} />}
            <div className="ts-add">{(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <button key={k} type="button" className="btn ghost small" disabled={!ready} onClick={() => add(newTag(k))}>+ {TAG_SHAPES[k]}</button>)}</div>
            <p className="muted">{tags.length ? `${tags.length === 1 ? '1 tag puesto' : `${tags.length} tags puestos`}. Tócalo para cambiarlo o arrástralo.` : 'Baja a la sección que quieras y toca un tag. Sale en el centro y lo arrastras a su lugar.'}</p>
            {tags.length > 0 && <div className="ts-add" role="group" aria-label="Tags puestos">{tags.map((t) => <button key={t.id} type="button" className="chip-btn" onClick={() => { setSel(t.id); send({ dc: 'tags', k: 'ver', id: t.id }); }}>{t.es || 'Mini tag'}</button>)}</div>}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

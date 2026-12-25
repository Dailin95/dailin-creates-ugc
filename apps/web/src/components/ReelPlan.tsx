import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SIZES, loadDocAll, renderSlideOf, secsOf, stack, visibleOn, type Doc, type ImgCache } from '../lib/design';
import type { Scene, Who } from '../lib/reel';
import { ScenePics } from './ScenePics';

/** Una animación en pequeño: quieta hasta que la tocas, y ahí se mueve igual que en el video. */
function Mini({ doc: all, ids, cache }: { doc: Doc; ids: string; cache: ImgCache }) {
  // Cada toma es un video aparte: lo de la siguiente no se asoma.
  const doc = useMemo<Doc>(() => ({ ...all, slides: ids.split(' ').flatMap((id) => all.slides.filter((s) => s.id === id)) }), [all, ids]);
  const ref = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    let live = true;
    let raf = 0;
    const { w: W, h: H } = SIZES[doc.size];
    const k = 240 / W;
    void loadDocAll(doc, cache).then(() => {
      const c = ref.current;
      const g = c?.getContext('2d');
      if (!live || !c || !g) return;
      c.width = 240;
      c.height = Math.round(H * k);
      let dur = 0;
      const parts = doc.slides.map((s) => {
        const one: Doc = { ...doc, slides: [s] };
        const p = { one, from: dur, dur: secsOf(s), list: visibleOn(one, 0, cache.get, stack(one)) };
        dur += p.dur;
        return p;
      });
      const draw = (t: number) => {
        const p = parts.findLast((x) => t >= x.from) ?? parts[0];
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, W, H);
        renderSlideOf(g, p.one, 0, cache.get, false, p.list, { t: t - p.from, dur: p.dur });
      };
      // Quieta enseña el primer golpe completo.
      if (!run) return draw(parts[0].dur - 0.05);
      const from = performance.now();
      const step = (now: number) => {
        if (!live) return;
        const t = (now - from) / 1000;
        draw(Math.min(t, dur - 0.05));
        if (t < dur) raf = requestAnimationFrame(step);
        else setRun(0);
      };
      raf = requestAnimationFrame(step);
      return undefined;
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
    };
  }, [doc, cache, run]);
  return (
    <button type="button" className="rp-mini" aria-label="Ver la animación" onClick={() => setRun((n) => n + 1)}>
      <canvas ref={ref} />
      {!run && <i aria-hidden="true">▶</i>}
    </button>
  );
}

const TAG: Record<Who, string> = { tu: 'Sales tú', anim: 'Ya hecha', toma: 'La grabas sin salir' };
type Props = {
  scenes: Scene[];
  doc: Doc | undefined;
  cache: ImgCache;
  scriptId: string | null;
  busy: string;
  /** Las fotos de este post, primero en la lista. */
  frames: string[];
  onPic: (id: string, pic: string | null) => void;
  onError: (t: string) => void;
  onWho: (id: string, who: Who) => void;
  onEdit: (slide: number) => void;
  onRender: (toDrive: boolean) => void;
  onStop: () => void;
};
/** El reel toma por toma: dónde sales tú, qué grabas y qué ya está animado. */
export function ReelPlan({ scenes, doc, cache, scriptId, busy, frames, onPic, onError, onWho, onEdit, onRender, onStop }: Props) {
  const sum = (w: Who) => Math.round(scenes.filter((x) => x.who === w).reduce((a, x) => a + x.secs, 0));
  const count = (w: Who) => scenes.filter((x) => x.who === w).length;
  const [me, real] = [count('tu'), count('toma')];
  const wait = scenes.filter((x) => x.need).length;
  const anim = count('anim') - wait;
  const [open, setOpen] = useState('');
  return (
    <div className="card" style={{ padding: 14 }}>
      <h2>Tu reel, toma por toma</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        {me > 0 ? `Sales tú en ${me} ${me === 1 ? 'toma' : 'tomas'}, unos ${sum('tu')} segundos.` : 'En este no hace falta que salgas.'}
        {anim > 0 && ` ${anim === 1 ? 'Una animación ya está hecha' : `${anim} animaciones ya están hechas`}.`}
        {wait > 0 && ` ${wait === 1 ? 'Una espera' : `${wait} esperan`} una foto o captura tuya.`}
        {real > 0 && ` ${real === 1 ? 'Una toma es' : `${real} tomas son`} de algo real: ${real === 1 ? 'esa la' : 'esas las'} grabas tú.`}
      </p>
      <ol className="rp">
        {scenes.map((x, i) => {
          const at = doc?.slides.findIndex((s) => s.id === x.slide) ?? -1;
          return (
            <li key={x.id} className={x.need ? 'rp-falta' : `rp-${x.who}`}>
              <div className="rp-t">
                <b>{i + 1}</b>
                <span className="rp-tag">{x.need ? 'Falta tu foto' : TAG[x.who]}</span>
                <small>{x.secs} s</small>
              </div>
              <div className="rp-b">
                {x.who === 'anim' && at >= 0 && doc && <Mini doc={doc} ids={[x.slide, ...(x.more ?? [])].join(' ')} cache={cache} />}
                <div>
                  {x.say ? <p className="rp-say">«{x.say}»</p> : <p className="muted">Sin voz.</p>}
                  {x.need ? <p><b>Necesito:</b> {x.need.what}</p> : <p className="muted">{x.who === 'anim' ? 'Tu voz va encima; no sales.' : x.how}</p>}
                  {x.ready && x.who === 'anim' && <p className="muted">Si «{x.ready}» ya está en tu Biblioteca, uso esa y no la repito.</p>}
                  <div className="actions">
                    {x.who === 'anim' && <button type="button" className={x.need ? 'btn pink small' : 'btn ghost small'} disabled={!!busy} aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? '' : x.id)}>{open === x.id ? 'Cerrar' : x.need ? 'Poner la foto' : x.pic ? 'Cambiar la foto' : 'Escoger la foto'}</button>}
                    {x.need && <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => onPic(x.id, null)}>Hacerla solo con letras</button>}
                    {x.who === 'anim' && at >= 0 && <button type="button" className="btn dark small" onClick={() => onEdit(at)}>Editar en el lienzo</button>}
                    {x.who !== 'anim' && <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => onWho(x.id, 'anim')}>Hacerla animada</button>}
                    {x.who !== 'tu' && <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => onWho(x.id, 'tu')}>Mejor salgo yo</button>}
                  </div>
                </div>
              </div>
              {open === x.id && x.who === 'anim' && <ScenePics now={x.pic} frames={frames} onError={onError} onPick={(f) => { setOpen(''); onPic(x.id, f); }} />}
            </li>
          );
        })}
      </ol>
      {me + anim + wait > 0 && <p className="muted">Lo más fácil: lee el guion completo a la cámara, de corrido. En tus tomas se ve tu cara, y en las animadas se usa solo tu voz.</p>}
      <div className="actions">
        {anim > 0 && (busy ? <button type="button" className="btn dark" onClick={onStop}>{busy} · Parar</button> : <button type="button" className="btn pink" onClick={() => onRender(true)}>{anim === 1 ? 'Crear el video de la animación' : `Crear los ${anim} videos animados`}</button>)}
        {scriptId && <Link className="btn dark small" to={`/centro/teleprompter?s=${scriptId}&rec=1`}>Grabar con teleprompter</Link>}
        {anim > 0 && !busy && <button type="button" className="btn ghost small" onClick={() => onRender(false)}>Guardarlos en este dispositivo</button>}
      </div>
      {anim > 0 && <p className="muted">Los videos se crean aquí mismo y se guardan en el Drive de este proyecto. No cierres la app mientras tanto.</p>}
    </div>
  );
}

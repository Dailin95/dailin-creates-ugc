import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { findSlots } from '../lib/slots';
import { promptText } from '../lib/record';
import { tonesOf } from '../lib/scriptSections';
import { Said, readTime } from '../components/ScrollText';
import { RecordStudio } from './RecordStudio';
import { supabase } from '../lib/supabase';

type Script = { id: string; title: string; hook: string | null; body: string; teleprompter_wpm: number };

export function Teleprompter() {
  const [scripts, setScripts] = useState<Script[] | null>(null);
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get('s') ?? '');
  const [wpm, setWpm] = useState(140);
  const [size, setSize] = useState(40);
  const [mirror, setMirror] = useState(false);
  const [running, setRunning] = useState(false);
  const [rec, setRec] = useState(params.get('rec') === '1');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void supabase
      .from('scripts')
      .select('id,title,hook,body,teleprompter_wpm')
      .order('created_at', { ascending: false })
      .then(({ data }) => setScripts((data as Script[] | null) ?? []));
  }, []);

  const current = scripts?.find((s) => s.id === id);
  const said = current ? promptText(current) : '';
  const slots = findSlots(current ? `${current.hook ?? ''}\n${current.body}` : '');

  useEffect(() => {
    if (current) setWpm(current.teleprompter_wpm);
    setRunning(false);
    box.current?.scrollTo({ top: 0 });
  }, [current]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let raf = 0;
    // La posición exacta se lleva aparte: Safari redondea scrollTop y el texto no avanzaba.
    let pos = box.current?.scrollTop ?? 0;
    const tick = (now: number) => {
      const el = box.current;
      if (el) {
        const end = el.scrollHeight - el.clientHeight;
        // Si lo moviste con el dedo, sigue desde ahí.
        if (Math.abs(el.scrollTop - pos) > 2) pos = el.scrollTop;
        pos = Math.min(end, pos + (end / readTime(said, wpm)) * (Math.min(now - last, 250) / 1000));
        el.scrollTop = pos;
        if (pos >= end - 1) setRunning(false);
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, wpm, said]);

  return (
    <>
      <h1 className="h1">Teleprompter</h1>
      <p className="lead">Elige un guion y léelo mientras grabas. Pon el teléfono o iPad frente a ti.</p>

      {rec && (
        <>
          <button className="btn ghost small" onClick={() => setRec(false)}>Volver a solo leer</button>
          {slots.length > 0 && <div className="error">Faltan por rellenar: {slots.join(', ')}. Edítalos en Guiones antes de grabar.</div>}
          <RecordStudio onSaved={() => undefined} initialScriptId={id} />
        </>
      )}

      {scripts?.length === 0 && <div className="empty">Primero crea un guion en "Guiones".</div>}

      {!rec && scripts && scripts.length > 0 && (
        <div className="card form">
          <label>
            Guion
            <select value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">Elige uno…</option>
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Velocidad: {wpm} palabras por minuto
            <input type="range" min={60} max={300} step={10} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} />
          </label>
          <label>
            Tamaño del texto: {size}px
            <input type="range" min={24} max={72} step={2} value={size} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
          <label>
            <span>
              <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Espejo (para vidrio de teleprompter)
            </span>
          </label>
          <div className="actions">
            <button className="btn pink" disabled={!current} onClick={() => setRunning((r) => !r)}>
              {running ? 'Pausar' : 'Empezar'}
            </button>
            <button className="btn ghost" disabled={!current} onClick={() => box.current?.scrollTo({ top: 0 })}>
              Volver al inicio
            </button>
            <button className="btn dark" disabled={!current} onClick={() => setRec(true)}>
              Grabar mientras leo
            </button>
          </div>
        </div>
      )}

      {!rec && slots.length > 0 && (
        <div className="error">Faltan por rellenar: {slots.join(', ')}. Edítalos en Guiones antes de grabar.</div>
      )}

      {!rec && current && (
        <div
          ref={box}
          style={{
            height: '60vh',
            overflowY: 'auto',
            background: '#14110E',
            color: '#FAF3E3',
            borderRadius: 24,
            padding: '30vh 24px',
            fontSize: size,
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
            transform: mirror ? 'scaleX(-1)' : undefined
          }}
        >
          <Said text={said} tones={tonesOf(current.body)} />
        </div>
      )}
    </>
  );
}

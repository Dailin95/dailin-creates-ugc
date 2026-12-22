import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { TimedLine } from '../lib/prompter';
import './voicecoach.css';

type Props = {
  mode: 'practice' | 'record';
  lines: TimedLine[];
  total: number;
  /** El cuadro del montaje, que aquí se ve en grande. */
  source: RefObject<HTMLCanvasElement | null>;
  startedAt: RefObject<number | null>;
  onGo: () => void;
  onEnd: (keep: boolean) => void;
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Teleprompter sobre el video: las palabras se pintan cuando toca decirlas y las pausas se ven correr. */
export function VoiceCoach({ mode, lines, total, source, startedAt, onGo, onEnd }: Props) {
  const view = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(3);
  const [t, setT] = useState(0);
  const go = useRef(onGo);
  go.current = onGo;

  useEffect(() => {
    if (count <= 0) {
      go.current();
      return undefined;
    }
    const id = setTimeout(() => setCount((c) => c - 1), 900);
    return () => clearTimeout(id);
  }, [count]);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      const s = source.current;
      const c = view.current;
      if (s?.width && c) {
        const w = Math.round(s.width / 2);
        const h = Math.round(s.height / 2);
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
        }
        c.getContext('2d')!.drawImage(s, 0, 0, w, h);
      }
      if (startedAt.current != null) setT((performance.now() - startedAt.current) / 1000);
      id = requestAnimationFrame(loop);
    };
    loop();
    // Sin que la pantalla se apague ni la página se mueva detrás.
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = before;
      void lock?.then((l) => l?.release());
    };
  }, [source, startedAt]);

  const live = count <= 0;
  const last = lines.length ? lines[lines.length - 1].to : 0;
  const k = lines.findIndex((l) => t < l.to);
  const line = k >= 0 ? lines[k] : null;
  const next = k >= 0 ? lines[k + 1] : null;
  const wait = line ? line.from - t : 0;
  const gap = line ? line.from - (k ? lines[k - 1].to : 0) : 0;
  const pausing = live && line != null && wait > 0;
  const span = Math.max(total, last, 0.1);
  return createPortal(
    <div className="vc" role="dialog" aria-modal="true" aria-label="Teleprompter para tu voz">
      <div className="vc-top">
        <span className={mode === 'record' && live ? 'vc-rec on' : 'vc-rec'}>{mode === 'record' ? (live ? 'Grabando' : 'Listo para grabar') : 'Práctica'}</span>
        <span>{clock(t)} / {clock(span)}</span>
      </div>
      <canvas ref={view} className="vc-video" />
      <div className="vc-track" aria-hidden="true">
        {lines.map((l, x) => <i key={x} style={{ left: `${(l.from / span) * 100}%`, width: `${((l.to - l.from) / span) * 100}%` }} />)}
        <b style={{ left: `${Math.min(100, (t / span) * 100)}%` }} />
      </div>
      <div className="vc-say">
        {!live && <p className="vc-count" aria-live="assertive">{count}</p>}
        {live && (
          <p className={`vc-cue${pausing ? ' pause' : ''}`}>
            {pausing ? (
              <>
                <span>{wait > 0.9 ? `Pausa, respira ${Math.ceil(wait)}` : 'Prepárate'}</span>
                <i style={{ transform: `scaleX(${Math.min(1, wait / Math.max(0.3, gap))})` }} />
              </>
            ) : line ? <span>Habla</span> : <span>{t < total ? 'Ya terminaste. Deja correr el video o toca el botón de abajo.' : 'Listo. Toca el botón de abajo.'}</span>}
          </p>
        )}
        {line && (
          <p className={`vc-line${pausing ? ' wait' : ''}`}>
            {line.words.map((w, x) => {
              const p = live ? Math.min(1, Math.max(0, (t - w.from) / (w.to - w.from))) : 0;
              return <span key={x} className={p > 0 && p < 1 ? 'now' : ''} style={{ backgroundSize: `${p * 100}% 100%, 100% 100%` }}>{w.t}</span>;
            })}
          </p>
        )}
        {next && <p className="vc-next">{next.text}</p>}
        {!lines.length && live && <p className="vc-next">Sin guion: habla mientras ves tu video.</p>}
      </div>
      <div className="vc-end">
        <button type="button" className="btn ghost" onClick={() => onEnd(false)}>{mode === 'record' ? 'Cancelar' : 'Cerrar'}</button>
        {mode === 'record' && <button type="button" className="btn pink" disabled={!live} onClick={() => onEnd(true)}>Terminar y usar mi voz</button>}
      </div>
    </div>,
    document.body
  );
}

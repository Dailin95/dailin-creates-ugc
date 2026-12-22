import { useState } from 'react';
import { TALKS, type ScriptLine, type TimedLine } from '../lib/prompter';
import './voicecoach.css';

type Props = {
  lines: ScriptLine[];
  timed: TimedLine[];
  total: number;
  talk: number;
  /** Ya lo cambiaste a mano. */
  custom: boolean;
  /** Las tomas tienen texto: se puede volver a seguirlas. */
  canFollow: boolean;
  disabled: boolean;
  onLines: (l: ScriptLine[] | null) => void;
  onTalk: (n: number) => void;
  onAsk: () => void;
};

const at = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const secs = (n: number) => `${n.toFixed(1).replace('.', ',')} s`;

/** Guion de la voz: cada frase con su segundo y su pausa, para cambiarlos antes de grabar. */
export function VoiceScript({ lines, timed, total, talk, custom, canFollow, disabled, onLines, onTalk, onAsk }: Props) {
  const [text, setText] = useState<string | null>(null);
  const shown = lines.filter((l) => l.text.trim());
  const end = timed.length ? timed[timed.length - 1].to : 0;
  const setPause = (k: number, v: number) => onLines(shown.map((l, i) => (i === k ? { ...l, pause: Math.min(8, Math.max(0, Math.round(v * 10) / 10)) } : l)));
  if (text != null)
    return (
      <div className="vs">
        <label>
          Tu guion (una frase por línea)
          <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe o pega lo que vas a decir" />
        </label>
        <div className="actions">
          <button type="button" className="btn dark small" onClick={() => { onLines(text.split('\n').map((t) => t.trim()).filter(Boolean).map((t, i) => (shown[i]?.text === t ? shown[i] : { text: t, at: shown[i]?.at }))); setText(null); }}>Guardar guion</button>
          <button type="button" className="btn ghost small" onClick={() => setText(null)}>Cancelar</button>
        </div>
      </div>
    );
  if (!timed.length)
    return (
      <div className="vs">
        <p className="muted">Este video todavía no tiene guion. Escríbelo aquí o pídeselo a Maya. También puedes grabar sin guion.</p>
        <div className="actions">
          <button type="button" className="btn dark small" disabled={disabled} onClick={() => setText('')}>Escribir mi guion</button>
          <button type="button" className="btn ghost small" disabled={disabled} onClick={onAsk}>Pedir guion al equipo</button>
        </div>
      </div>
    );
  return (
    <details className="vs">
      <summary>Guion, pausas y tiempos ({timed.length} frases)</summary>
      {end > total + 0.4 && <p className="vs-warn">Al ritmo que elegiste, tu voz termina en {secs(end)} y el video dura {secs(total)}. Alarga una toma, acorta el guion o habla un poco más rápido. Si lo dejas así, la última imagen se queda fija.</p>}
      <label>
        Qué tan rápido hablas
        <select value={talk} disabled={disabled} onChange={(e) => onTalk(Number(e.target.value))}>
          {TALKS.map((x) => <option key={x.v} value={x.v}>{x.label}</option>)}
        </select>
      </label>
      <ol className="vs-list">
        {timed.map((l, k) => {
          const pause = l.from - (k ? timed[k - 1].to : 0);
          return (
            <li key={k}>
              <div className="vs-pause">
                <span>Pausa {secs(pause)}</span>
                <button type="button" className="btn ghost small" disabled={disabled || pause < 0.05} aria-label="Menos pausa" onClick={() => setPause(k, pause - 0.5)}>−</button>
                <button type="button" className="btn ghost small" disabled={disabled} aria-label="Más pausa" onClick={() => setPause(k, pause + 0.5)}>+</button>
              </div>
              <p><small>{at(l.from)}</small> {l.text}</p>
            </li>
          );
        })}
      </ol>
      <div className="actions">
        <button type="button" className="btn dark small" disabled={disabled} onClick={() => setText(shown.map((l) => l.text).join('\n'))}>Cambiar el guion</button>
        {custom && <button type="button" className="btn ghost small" disabled={disabled} onClick={() => onLines(null)}>{canFollow ? 'Volver al texto de mis tomas' : 'Volver al guion de la pieza'}</button>}
      </div>
    </details>
  );
}

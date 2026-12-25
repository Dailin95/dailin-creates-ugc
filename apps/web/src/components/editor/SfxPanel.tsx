import { useState } from 'react';
import { SFX, sfxLabel, type Cue, type Ev, type Sfx, type SfxCfg } from '../../lib/sfx';
import type { VoiceReport } from '../../lib/voicecheck';

const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
/** Cómo quedó un sonido, en palabras normales. */
function how(c: Cue | undefined, off: boolean): string {
  if (off) return 'Sin sonido';
  if (!c) return '';
  if (c.mode === 'calm') return 'Parte emocional: sin sonido';
  if (c.mode === 'off') return 'Apagado: tapaba tu voz';
  if (c.mode === 'full') return 'En un silencio: completo y fuerte';
  return `Encima de tu voz: corto, ${Math.abs(Math.round(c.level))} dB más bajo`;
}
export const cueList = (events: Ev[], cues: Cue[]) =>
  events.map((e) => ({ e, c: cues.find((x) => x.id === e.id) })).filter((x) => x.c && (x.c.mode === 'full' || x.c.mode === 'short')).map(({ e, c }) => `${clock(c!.t)}  ${e.what}: ${sfxLabel(e.kind)}`).join('\n');

type Props = {
  cfg: SfxCfg;
  /** Todo lo que se mueve, con lo que ella apagó incluido. */
  all: Ev[];
  cues: Cue[];
  busy: string;
  disabled: boolean;
  lines: string[];
  lost: boolean;
  report: VoiceReport | null;
  hasVoice: boolean;
  onCfg: (p: Partial<SfxCfg>) => void;
  onHear: (at: number) => void;
  onAdd: () => void;
  onCheck: () => void;
  onLayer: () => void;
  onCopy: () => void;
};
/** Un sonido distinto en cada cosa que se mueve, ninguno en la parte emocional y nunca encima de su voz. */
export function SfxPanel(p: Props) {
  const [more, setMore] = useState(false);
  const { cfg } = p;
  const pick = (id: string, v: string) => {
    const next = { ...cfg.pick };
    const base = p.all.find((e) => e.id === id)?.kind;
    if (v === base) delete next[id];
    else next[id] = v as Sfx | 'none';
    const trim = { ...cfg.trim };
    delete trim[id];
    p.onCfg({ pick: next, trim });
  };
  const seen = more ? p.all : p.all.slice(0, 12);
  const lines = p.lines.map((t, i) => <option key={`${i}${t}`} value={t}>{t.length > 60 ? `${t.slice(0, 59)}…` : t}</option>);
  return (
    <div className="card form sfx">
      <h2>Efectos de sonido</h2>
      <label className="shot-check">
        <input type="checkbox" checked={cfg.on} disabled={p.disabled} onChange={(e) => p.onCfg({ on: e.target.checked })} />
        Un sonido en cada cosa que se mueve
      </label>
      {cfg.on && (
        <>
          <p className="muted">Cada tipo suena distinto. En tus silencios van completos; encima de tus palabras, cortos y bajitos. Tu voz no se toca.</p>
          <h3>Parte emocional</h3>
          <p className="muted">Ahí no suena ningún efecto: manda la música.</p>
          <label>
            Empieza en
            <select value={cfg.calm?.from ?? ''} disabled={p.disabled} onChange={(e) => p.onCfg({ calm: e.target.value ? { from: e.target.value, to: cfg.calm?.to && p.lines.lastIndexOf(cfg.calm.to) >= p.lines.indexOf(e.target.value) ? cfg.calm.to : e.target.value } : null })}>
              <option value="">Este video no tiene</option>
              {lines}
              {p.lost && cfg.calm && !p.lines.includes(cfg.calm.from) && <option value={cfg.calm.from}>{cfg.calm.from}</option>}
            </select>
          </label>
          {cfg.calm && !p.lost && (
            <label>
              Termina en
              <select value={cfg.calm.to} disabled={p.disabled} onChange={(e) => p.onCfg({ calm: { from: cfg.calm!.from, to: e.target.value } })}>{lines.slice(p.lines.indexOf(cfg.calm.from))}</select>
            </label>
          )}
          {p.lost && <p className="error" role="alert">Esa frase ya no está en el video. Escoge otra vez dónde empieza la parte emocional.</p>}
          <h3>{p.all.length ? `${p.all.length} cosas que se mueven` : 'Nada se mueve todavía'}</h3>
          {!p.all.length && <p className="muted">Pon un título, un elemento, una transición o un zoom y aquí sale su sonido. Si algo se mueve dentro de tu toma, agrégalo tú.</p>}
          <ol className="sfx-list">
            {seen.map((e) => {
              const k = cfg.pick?.[e.id] ?? e.kind;
              const c = p.cues.find((x) => x.id === e.id);
              return (
                <li key={e.id} className={k === 'none' || c?.mode === 'calm' || c?.mode === 'off' ? 'off' : ''}>
                  <button type="button" disabled={p.disabled} aria-label={`Oír en ${clock(e.at)}: ${e.what}`} onClick={() => p.onHear(e.at)}>▶ {clock(e.at)}</button>
                  <b>{e.what}</b>
                  <select aria-label={`Sonido de: ${e.what}`} value={k} disabled={p.disabled} onChange={(ev) => pick(e.id, ev.target.value)}>
                    {SFX.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    <option value="none">Sin sonido</option>
                  </select>
                  <small>{how(c, k === 'none')}</small>
                </li>
              );
            })}
          </ol>
          {p.all.length > 12 && <button type="button" className="btn ghost small" onClick={() => setMore(!more)}>{more ? 'Ver menos' : `Ver los ${p.all.length}`}</button>}
          <div className="actions">
            <button type="button" className="btn dark small" disabled={p.disabled} onClick={p.onAdd}>+ Sonido en la línea blanca</button>
            {(cfg.extra?.length ?? 0) > 0 && <button type="button" className="btn ghost small" disabled={p.disabled} onClick={() => p.onCfg({ extra: cfg.extra!.slice(0, -1) })}>Quitar el último que puse</button>}
          </div>
          {p.busy && <p className="muted" role="status">{p.busy}</p>}
          {p.all.length > 0 && (
            <div className="actions">
              {p.hasVoice && <button type="button" className="btn pink small" disabled={p.disabled || Boolean(p.busy)} onClick={p.onCheck}>Revisar que mi voz se entienda</button>}
              <button type="button" className="btn ghost small" disabled={p.disabled || Boolean(p.busy)} onClick={p.onLayer}>Guardar solo los sonidos</button>
              <button type="button" className="btn ghost small" disabled={p.disabled} onClick={p.onCopy}>Copiar la lista</button>
            </div>
          )}
          {p.report && <VoiceNote r={p.report} />}
        </>
      )}
    </div>
  );
}

/** Lo que se revisó de la voz, si algo cambió y qué se hizo. */
export function VoiceNote({ r }: { r: VoiceReport }) {
  return (
    <div className="sfx-note" role="status">
      <p><b>{r.fixed.length ? 'Tu voz se entiende igual después de los arreglos.' : 'Tu voz se entiende igual.'}</b> Comparé {r.pieces === 1 ? '1 pedazo' : `${r.pieces} pedazos`} con y sin sonidos.</p>
      {r.fixed.map((f, i) => (
        <p key={i}>{clock(f.at)}: «{f.was || 'un silencio'}» se oía «{f.now || 'nada'}». Sonido {f.how}: {f.what.toLowerCase()}.</p>
      ))}
    </div>
  );
}

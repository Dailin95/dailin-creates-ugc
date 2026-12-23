import { useState } from 'react';
import type { El } from '../../lib/elements';
import { EXAMPLES } from '../../lib/askedit';
import { FX_STYLES, type FxStyle } from '../../lib/fx';
import { FONT_GROUPS, FONT_LABELS } from '../../lib/substyle';
import { gfxOf, type Gfx } from '../../lib/gfx';
import type { Brand } from '../../lib/design';
import { GfxPicker } from './GfxPicker';
import { FxPicker } from '../FxPicker';

const secs = (n: number) => `${n.toFixed(1).replace('.', ',')} s`;
const COLORS = ['#FFF1A8', '#FFC4DF', '#C3D6FF', '#C9F2B4', '#FFFFFF', '#17131C'];

type ElProps = {
  els: El[];
  sel: El | null;
  total: number;
  disabled: boolean;
  busy: string;
  stickers: { id: string; url: string }[];
  clips: { id: string; name: string; thumb: string | null }[];
  onAdd: (files: File[], kind: 'screen' | 'sticker') => void;
  brand: Brand;
  onGfx: (k: Gfx) => void;
  /** Foto dentro del teléfono animado. */
  onPhoto: (id: string, f: File) => void;
  onCard: () => void;
  onSticker: (id: string) => void;
  onClip: (id: string) => void;
  onSel: (id: string | null) => void;
  onPatch: (id: string, p: Partial<El>) => void;
  onDel: (id: string) => void;
  onCopy: (id: string) => void;
  /** Reproduce solo la entrada o la salida de un elemento. */
  onTry: (id: string, part: 'in' | 'out') => void;
  onStyle: (s: FxStyle) => void;
};
/** Pantallas, tarjetas y stickers que salen encima del video. */
export function ElementsPanel(p: ElProps) {
  const e = p.sel;
  const set = (x: Partial<El>) => e && p.onPatch(e.id, x);
  return (
    <div className="card form">
      <h2>Elementos</h2>
      <p className="muted">Salen encima de tu video desde el punto donde está la línea blanca. Tócalos en la línea de tiempo para moverlos.</p>
      <div className="actions">
        <label className="btn pink small">
          + Foto o pantalla
          <input type="file" accept="image/*,video/*" multiple hidden disabled={p.disabled} onChange={(ev) => { const f = Array.from(ev.target.files ?? []); ev.target.value = ''; if (f.length) p.onAdd(f, 'screen'); }} />
        </label>
        <button type="button" className="btn dark small" disabled={p.disabled} onClick={p.onCard}>+ Tarjeta de texto</button>
        <label className="btn ghost small">
          + Sticker
          <input type="file" accept="image/*" multiple hidden disabled={p.disabled} onChange={(ev) => { const f = Array.from(ev.target.files ?? []); ev.target.value = ''; if (f.length) p.onAdd(f, 'sticker'); }} />
        </label>
      </div>
      <details className="gfx" open={p.els.length === 0}>
        <summary>Gráficos animados con tu texto</summary>
        <GfxPicker brand={p.brand} disabled={p.disabled} onPick={p.onGfx} />
      </details>
      {p.stickers.length > 0 && (
        <div className="el-row" aria-label="Tus stickers">
          {p.stickers.map((s) => <button type="button" key={s.id} disabled={p.disabled} aria-label="Poner este sticker" onClick={() => p.onSticker(s.id)}><img src={s.url} alt="" /></button>)}
        </div>
      )}
      {p.clips.length > 0 && (
        <details>
          <summary>Usar un clip de este proyecto como pantalla</summary>
          <div className="el-row">
            {p.clips.map((c) => <button type="button" key={c.id} disabled={p.disabled} aria-label={c.name} onClick={() => p.onClip(c.id)}>{c.thumb ? <img src={c.thumb} alt="" /> : c.name}</button>)}
          </div>
        </details>
      )}
      {p.busy && <p className="muted" role="status">{p.busy}</p>}
      {p.els.length > 0 && (
        <div className="fx-font" role="group" aria-label="Animar todos">
          <span>Animar todos:</span>
          {FX_STYLES.map(([k, t]) => <button type="button" key={k} className="btn ghost small" disabled={p.disabled} onClick={() => p.onStyle(k)}>{t}</button>)}
        </div>
      )}
      {p.els.length > 0 && (
        <div className="el-list">
          {p.els.map((x) => (
            <button type="button" key={x.id} className={x.id === e?.id ? 'on' : ''} onClick={() => p.onSel(x.id)}>
              <b>{x.kind === 'card' ? x.text?.trim() || 'Tarjeta' : x.name}</b>
              <small>{secs(x.from)} a {secs(x.to)}</small>
            </button>
          ))}
        </div>
      )}
      {e && (
        <div className="shot-panel">
          <h3>{e.kind === 'card' ? 'Tarjeta' : e.kind === 'screen' ? 'Pantalla' : e.kind === 'gfx' ? gfxOf(e.gfx).label : 'Sticker'}</h3>
          <p className="muted">Arrástralo con el dedo sobre el video para ponerlo donde quieras.</p>
          {e.kind === 'gfx' && <p className="muted">{gfxOf(e.gfx).help} Usa los colores de tu estilo; puedes cambiar el principal.</p>}
          {(e.kind === 'card' || e.kind === 'gfx') && (
            <>
              <label>
                Texto
                <textarea rows={e.kind === 'gfx' ? 5 : 2} value={e.text ?? ''} disabled={p.disabled} onChange={(ev) => set({ text: ev.target.value })} />
              </label>
              <div className="el-colors" role="group" aria-label="Color de la tarjeta">
                {[...(e.kind === 'gfx' ? [p.brand.accent] : []), ...COLORS].map((c) => <button type="button" key={c} style={{ background: c }} className={e.color === c ? 'on' : ''} aria-label={`Color ${c}`} aria-pressed={e.color === c} onClick={() => set({ color: c })} />)}
              </div>
            </>
          )}
          {e.gfx === 'feed' && (
            <label className="btn dark small">
              {e.media ? 'Cambiar foto' : '+ Tu foto en el teléfono'}
              <input type="file" accept="image/*" hidden disabled={p.disabled} onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) p.onPhoto(e.id, f); }} />
            </label>
          )}
          <label>
            Tamaño
            <input type="range" min={10} max={100} step={1} value={e.w} disabled={p.disabled} onChange={(ev) => set({ w: Number(ev.target.value) })} />
          </label>
          <label>
            Sale en {secs(e.from)}
            <input type="range" min={0} max={Math.max(0.5, p.total)} step={0.1} value={e.from} disabled={p.disabled} onChange={(ev) => { const from = Math.min(Number(ev.target.value), p.total - 0.4); set({ from, to: Math.min(p.total, from + (e.to - e.from)) }); }} />
          </label>
          <label>
            Se queda {secs(e.to - e.from)}
            <input type="range" min={0.4} max={Math.max(0.5, p.total - e.from)} step={0.1} value={e.to - e.from} disabled={p.disabled} onChange={(ev) => set({ to: Math.min(p.total, e.from + Number(ev.target.value)) })} />
          </label>
          {(e.kind === 'card' || e.kind === 'gfx') && (
            <label>
              Letra
              <select value={e.font ?? ''} disabled={p.disabled} onChange={(ev) => set({ font: ev.target.value || undefined })}>
                <option value="">La de mis títulos</option>
                {FONT_GROUPS.map((x) => <optgroup key={x.label} label={x.label}>{x.keys.map((k) => <option key={k} value={k}>{FONT_LABELS[k]}</option>)}</optgroup>)}
              </select>
            </label>
          )}
          <h3>Animación</h3>
          <FxPicker
            fx={{ in: e.anim, loop: e.loop, out: e.out ?? 'fade', len: e.len }} typed={e.kind === 'card'} chars={(e.text ?? '').trim().length} disabled={p.disabled}
            onChange={(x, part) => {
              const { in: anim, ...rest } = x;
              set(anim ? { ...rest, anim } : rest);
              p.onTry(e.id, part);
            }}
          />
          <button type="button" className="btn dark small" disabled={p.disabled} onClick={() => p.onTry(e.id, 'in')}>▶ Ver la animación</button>
          <label className="shot-check">
            <input type="checkbox" checked={e.pop} disabled={p.disabled} onChange={(ev) => set({ pop: ev.target.checked })} />
            Sonido «pop» al aparecer
          </label>
          <div className="actions">
            <button type="button" className="btn ghost small" disabled={p.disabled} onClick={() => p.onCopy(e.id)}>Duplicar</button>
            <button type="button" className="btn ghost small" disabled={p.disabled} onClick={() => p.onDel(e.id)}>Quitar</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Cambios escritos en palabras normales. */
export function AskPanel({ log, disabled, onAsk, onNova, onUndo }: { log: { me: string; it: string; ok: boolean }[]; disabled: boolean; onAsk: (t: string) => void; onNova: (t: string) => void; onUndo: () => void }) {
  const [t, setT] = useState('');
  const send = (x: string) => {
    if (!x.trim()) return;
    onAsk(x.trim());
    setT('');
  };
  return (
    <div className="card form ask">
      <h2>Dime qué cambiar</h2>
      <p className="muted">Escríbelo normal y se hace al momento. Si dices «todo», va a todas las tomas; si no, a la que tienes elegida.</p>
      {log.slice(-4).map((m, i, a) => (
        <div key={i} className="ask-turn">
          <p className="ask-me">{m.me}</p>
          <p className="ask-it">{m.it}</p>
          {i === a.length - 1 && (
            <div className="actions">
              {m.ok ? <button type="button" className="btn ghost small" onClick={onUndo}>Deshacer</button> : <button type="button" className="btn dark small" onClick={() => onNova(m.me)}>Pasárselo a Nova</button>}
            </div>
          )}
        </div>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); send(t); }}>
        <input value={t} disabled={disabled} aria-label="Qué quieres cambiar" placeholder="Ejemplo: acércate en esta toma" enterKeyHint="send" onChange={(e) => setT(e.target.value)} />
        <button type="submit" className="btn pink small" disabled={disabled || !t.trim()}>Hacer</button>
      </form>
      <div className="ask-ex">{EXAMPLES.map((x) => <button type="button" key={x} disabled={disabled} onClick={() => send(x)}>{x}</button>)}</div>
    </div>
  );
}

/** El ritmo de tu inspiración contra el tuyo. */
export function PacePanel({ refLens, mine, busy, disabled, onFile, onCopy, onClear }: { refLens: number[] | null; mine: number[]; busy: string; disabled: boolean; onFile: (f: File) => void; onCopy: () => void; onClear: () => void }) {
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const bar = (a: number[], cls: string) => <div className={`pace ${cls}`}>{a.map((x, i) => <i key={i} style={{ flexGrow: x }} />)}</div>;
  return (
    <div className="card form">
      <h2>Copiar el ritmo de una inspiración</h2>
      <p className="muted">Sube un video que te guste. Leo dónde corta y cuánto dura cada toma, y le pongo ese ritmo al tuyo. El video no se guarda ni se copia nada de lo que sale en él.</p>
      <label className="btn dark small">
        {refLens ? 'Subir otra inspiración' : 'Subir inspiración'}
        <input type="file" accept="video/*" hidden disabled={disabled || Boolean(busy)} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      </label>
      {busy && <p className="muted" role="status">{busy}</p>}
      {refLens && (
        <>
          <p className="pace-l">Inspiración: {refLens.length} tomas, una cada {secs(avg(refLens))}</p>
          {bar(refLens, 'a')}
          <p className="pace-l">Tuyo: {mine.length} tomas, una cada {secs(avg(mine))}</p>
          {bar(mine, 'b')}
          <div className="actions">
            <button type="button" className="btn pink small" disabled={disabled} onClick={onCopy}>Poner este ritmo a mi video</button>
            <button type="button" className="btn ghost small" disabled={disabled} onClick={onClear}>Quitar</button>
          </div>
          <p className="muted">Si una toma lleva texto, dura lo que hace falta para leerlo aunque la inspiración corte antes.</p>
        </>
      )}
    </div>
  );
}

/** Portada del video con tus mejores cuadros. */
export function CoverPanel({ frames, pick, text, busy, disabled, preview, onFind, onPick, onText, onSave, onStudio }: { frames: { url: string; why: string }[]; pick: number; text: string; busy: string; disabled: boolean; preview: string | null; onFind: () => void; onPick: (i: number) => void; onText: (t: string) => void; onSave: () => void; onStudio: () => void }) {
  return (
    <div className="card form">
      <h2>Portada</h2>
      <p className="muted">Busco los cuadros más nítidos y con mejor luz de tus tomas. Elige uno y ponle título.</p>
      <button type="button" className={frames.length ? 'btn ghost small' : 'btn pink small'} disabled={disabled || Boolean(busy)} onClick={onFind}>{busy || (frames.length ? 'Buscar otra vez' : 'Buscar mis mejores cuadros')}</button>
      {frames.length > 0 && (
        <div className="cov">
          <div className="cov-grid">
            {frames.map((f, i) => <button type="button" key={f.url} className={i === pick ? 'on' : ''} aria-pressed={i === pick} aria-label={`Cuadro ${i + 1}: ${f.why}`} onClick={() => onPick(i)}><img src={f.url} alt="" /></button>)}
          </div>
          <div className="cov-prev">
            {preview && <img src={preview} alt="Vista de tu portada" />}
          </div>
          <label>
            Título de la portada
            <input value={text} maxLength={60} onChange={(e) => onText(e.target.value)} placeholder="Pocas palabras y grandes" />
          </label>
          <div className="actions">
            <button type="button" className="btn pink small" disabled={!preview} onClick={onSave}>Guardar portada</button>
            <button type="button" className="btn dark small" disabled={!preview} onClick={onStudio}>Seguir en Photo Studio</button>
          </div>
          <p className="muted">También será la imagen de este video en Videos terminados.</p>
        </div>
      )}
    </div>
  );
}

/** Música, silencios y volumen. */
export function SoundPanel({ music, musicVol, disabled, busy, onMusic, onVol, onOff, onSilence, onBeat }: { onBeat: () => void; music: string | null; musicVol: number; disabled: boolean; busy: string; onMusic: (f: File) => void; onVol: (v: number) => void; onOff: () => void; onSilence: () => void }) {
  return (
    <div className="card form">
      <h2>Cortes de audio y música</h2>
      <button type="button" className="btn pink small" disabled={disabled || Boolean(busy)} onClick={onSilence}>{busy || 'Quitar silencios de lo que digo'}</button>
      <p className="muted">Corta el aire entre frases en las tomas donde hablas, o en la toma elegida. Los cortes suenan limpios y puedes deshacerlos.</p>
      <div className="actions">
        <label className="btn dark small">
          {music ? 'Cambiar música' : 'Agregar música'}
          <input type="file" accept="audio/*,.m4a,.mp3,.wav" hidden disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onMusic(f); }} />
        </label>
        {music && <button type="button" className="btn ghost small" disabled={disabled} onClick={onOff}>Quitar música</button>}
      </div>
      {music && (
        <label>
          {music}: {Math.round(musicVol * 100)}%
          <input type="range" min={0} max={1} step={0.05} value={musicVol} disabled={disabled} onChange={(e) => onVol(Number(e.target.value))} />
        </label>
      )}
      {music && (
        <>
          <button type="button" className="btn dark small" disabled={disabled || Boolean(busy)} onClick={onBeat}>Cortar al ritmo de la música</button>
          <p className="muted">Mueve los cortes de tus tomas sin voz para que cambien con el golpe de la canción. Se puede deshacer.</p>
        </>
      )}
      <p className="muted">Baja sola cuando hablas. Usa solo música que tengas permiso de usar; para sonidos en tendencia, súbelo sin música y agrégalo en Instagram o TikTok.</p>
    </div>
  );
}

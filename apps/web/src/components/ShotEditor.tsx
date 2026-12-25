import { useEffect, useRef, useState } from 'react';
import { readSecs, segLen, speedOf, type Seg, type ShotFx } from '../lib/segments';
import { PACES, type SubStyle } from '../lib/substyle';
import { TRANSITIONS, type Transition } from '../lib/vmotion';
import './shoteditor.css';

export type ShotRef = { i: number; k: number };
export type ShotRow = ShotRef & { seg: Seg; name: string; thumb: string | null; voice: boolean; screen?: boolean; low: boolean; min: number; max: number; sharp: number; /** Cuánto se ve su frase, contando las tomas que la continúan. */ span?: number };

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const FX: { id: ShotFx; label: string }[] = [
  { id: 'none', label: 'Quieta' },
  { id: 'in', label: 'Acercar' },
  { id: 'out', label: 'Alejar' },
  { id: 'left', label: 'Mover a la izquierda' },
  { id: 'right', label: 'Mover a la derecha' },
  { id: 'punch', label: 'Zoom de golpe' }
];
const CAPS: { id: SubStyle['effect']; label: string }[] = [
  { id: 'none', label: 'Fijo, sin efecto' },
  { id: 'fade', label: 'Aparece suave' },
  { id: 'demo', label: 'Demo (título con sombra)' },
  { id: 'cine', label: 'Cine (la palabra clave gigante en cursiva)' },
  { id: 'pila', label: 'Creadora (palabra enorme)' },
  { id: 'destacar', label: 'Destacar palabras clave' },
  { id: 'pop', label: 'Pop' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'type', label: 'Máquina' },
  { id: 'marker', label: 'Marcador' },
  { id: 'rise', label: 'Suben' },
  { id: 'blur', label: 'Desde borroso' },
  { id: 'shine', label: 'Brillo' },
  { id: 'wave', label: 'Ola' },
  { id: 'underline', label: 'Subrayado' }
];
const secs = (n: number) => `${n.toFixed(1).replace('.', ',')} s`;
const times = (n: number) => `${String(n).replace('.', ',')}×`;

type Props = {
  rows: ShotRow[];
  sel: ShotRef | null;
  disabled: boolean;
  /** Hay una voz grabada encima: el texto en pantalla sale de esa voz. */
  hasVoice: boolean;
  canUndo: boolean;
  onSelect: (r: ShotRef) => void;
  onScrub: (t: number) => void;
  onPatch: (r: ShotRef, p: Partial<Seg>, what: string) => void;
  onTrim: (r: ShotRef, start: number, end: number, shown: number) => void;
  onPlay: (r: ShotRef) => void;
  onStop: () => void;
  onSplit: (r: ShotRef) => void;
  onMove: (r: ShotRef, to: number) => void;
  onFitText: (r: ShotRef) => void;
  onAll: (r: ShotRef) => void;
  onCalm: () => void;
  onUndo: () => void;
  onNormal: () => void;
  /** Otros clips del proyecto para cambiar la toma. */
  swaps: { id: string; name: string; thumb: string | null }[];
  busy: string;
  onSwap: (r: ShotRef, id: string) => void;
  /** «Demo en pantalla»: títulos por toma y zoom al botón. */
  demo?: { titles: string[]; auto: (s: Seg) => string; tapping: boolean; onTap: () => void } | null;
};

/** Desde y hasta: mientras mueves el dedo se ve el cuadro; al soltar se aplica. */
function Cut({ row, disabled, onScrub, onTrim }: { row: ShotRow; disabled: boolean; onScrub: Props['onScrub']; onTrim: Props['onTrim'] }) {
  const { seg, min, max } = row;
  const [a, setA] = useState(seg.start);
  const [b, setB] = useState(seg.end);
  useEffect(() => {
    setA(seg.start);
    setB(seg.end);
  }, [seg.start, seg.end]);
  const GAP = 0.3;
  const done = (shown: number) => (a !== seg.start || b !== seg.end) && onTrim(row, a, b, shown);
  const ends = (shown: number) => ({ onPointerUp: () => done(shown), onTouchEnd: () => done(shown), onKeyUp: () => done(shown), onBlur: () => done(shown) });
  return (
    <>
      <label>
        Empieza en {secs(a)}
        <input type="range" min={min} max={max} step={0.05} value={a} disabled={disabled} onChange={(e) => { const v = Math.max(min, Math.min(Number(e.target.value), b - GAP)); setA(v); onScrub(v); }} {...ends(a)} />
      </label>
      <label>
        Termina en {secs(b)}
        <input type="range" min={min} max={max} step={0.05} value={b} disabled={disabled} onChange={(e) => { const v = Math.min(max, Math.max(Number(e.target.value), a + GAP)); setB(v); onScrub(Math.max(a, v - 0.05)); }} {...ends(Math.max(a, b - 0.05))} />
      </label>
    </>
  );
}

/** Editor toma por toma: velocidad, corte, movimiento, transición, subtítulo y nitidez de cada una. */
export function ShotEditor(p: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const at = p.rows.findIndex((r) => r.i === p.sel?.i && r.k === p.sel?.k);
  const row = p.rows[at];
  useEffect(() => {
    const box = strip.current;
    const el = box?.children[at] as HTMLElement | undefined;
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [at]);
  const s = row?.seg;
  const len = s ? segLen(s) : 0;
  const need = s ? readSecs(s.text) : 0;
  const sel = row ? { i: row.i, k: row.k } : null;
  const set = (patch: Partial<Seg>, what: string) => sel && p.onPatch(sel, patch, what);
  // Ordenar: arrastras una toma y la sueltas donde la quieres.
  const [sorting, setSorting] = useState(false);
  const [drag, setDrag] = useState<{ from: number; to: number; x: number; y: number } | null>(null);
  const over = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-shot]');
    return el && strip.current?.contains(el) ? Number(el.dataset.shot) : null;
  };
  let n = 0;
  return (
    <div className="card form shot-ed" id="tomas">
      <div className="shot-top">
        <h2>Toma por toma</h2>
        <button type="button" className="btn ghost small" disabled={!p.canUndo || p.disabled} onClick={p.onUndo}>Deshacer</button>
      </div>
      <p className="muted">{sorting ? 'Arrastra cada toma al lugar donde la quieres y suéltala.' : 'Toca una toma y cámbiala. El resultado se ve arriba al momento.'}</p>
      <div
        className={`shot-strip${sorting ? ' sorting' : ''}`}
        ref={strip}
        onPointerMove={(e) => {
          if (!drag) return;
          const to = over(e.clientX, e.clientY);
          setDrag({ ...drag, x: e.clientX, y: e.clientY, to: to ?? drag.to });
        }}
        onPointerUp={() => {
          if (drag && drag.to !== drag.from) p.onMove(p.rows[drag.from], drag.to);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
      >
        {p.rows.map((r, x) => (
          <button type="button" key={`${r.i}-${r.k}`} className={`shot-tile${x === at ? ' on' : ''}${r.seg.keep ? '' : ' out'}`} aria-pressed={x === at} aria-label={`Toma ${x + 1}, ${r.seg.keep ? secs(segLen(r.seg)) : 'fuera del video'}`} data-shot={x} data-drop={drag && drag.to === x && drag.from !== x ? (drag.from < x ? 'after' : 'before') : undefined} data-drag={drag?.from === x || undefined}
            onPointerDown={(e) => {
              if (!sorting || p.disabled) return;
              strip.current?.setPointerCapture(e.pointerId);
              setDrag({ from: x, to: x, x: e.clientX, y: e.clientY });
            }}
            onClick={() => !sorting && p.onSelect(r)}>
            {r.thumb ? <img src={r.thumb} alt="" /> : <i />}
            <b>{r.seg.keep ? ++n : '✕'}</b>
            <span>{r.seg.keep ? secs(segLen(r.seg)) : 'fuera'}</span>
            {speedOf(r.seg) !== 1 && <em>{times(speedOf(r.seg))}</em>}
          </button>
        ))}
      </div>
      {drag && <div className="shot-ghost" style={{ left: drag.x, top: drag.y }}>{p.rows[drag.from].thumb ? <img src={p.rows[drag.from].thumb!} alt="" /> : <i />}</div>}
      <div className="actions">
        <button type="button" className={sorting ? 'btn dark small' : 'btn ghost small'} disabled={p.disabled || p.rows.length < 2} onClick={() => setSorting((x) => !x)}>{sorting ? 'Listo, ya están en orden' : 'Ordenar tomas'}</button>
        <button type="button" className="btn ghost small" disabled={p.disabled} onClick={p.onCalm}>Calmar todo el video</button>
        {p.rows.some((r) => speedOf(r.seg) !== 1) && <button type="button" className="btn ghost small" disabled={p.disabled} onClick={p.onNormal}>Todo a velocidad normal</button>}
      </div>

      {row && s && !sorting && (
        <div className="shot-panel">
          <p className="shot-name"><b>{row.name}</b> · dura {secs(len)} en el video</p>
          <div className="actions">
            <button type="button" className="btn pink small" disabled={p.disabled || !s.keep} onClick={() => p.onPlay(row)}>Ver esta toma</button>
            <button type="button" className="btn ghost small" onClick={p.onStop}>Parar</button>
            <button type="button" className="btn ghost small" disabled={p.disabled} onClick={() => set({ keep: !s.keep }, 'keep')}>{s.keep ? 'Quitar toma' : 'Volver a poner'}</button>
          </div>

          {p.demo && (
            <>
              <h3>Título de este paso</h3>
              <label>
                Escribe en MAYÚSCULAS lo que va grande
                <input value={s.title ?? ''} disabled={p.disabled} placeholder={p.demo.auto(s) || 'edita POR MÍ'} onChange={(e) => set({ title: e.target.value || undefined }, 'title')} />
              </label>
              {p.demo.titles.length > 0 && (
                <div className="shot-titles" role="group" aria-label="Títulos de tu guion">
                  {p.demo.titles.map((x) => <button type="button" key={x} aria-pressed={s.title === x} className={s.title === x ? 'btn dark small' : 'btn ghost small'} disabled={p.disabled} onClick={() => set({ title: s.title === x ? undefined : x }, 'title')}>{x}</button>)}
                </div>
              )}
              {row.screen && (
                <>
                  <h3>Zoom al botón</h3>
                  <p className="muted">{p.demo.tapping ? 'Ahora toca ese botón en el video de arriba.' : 'Pausa el video justo cuando tocas el botón y después usa «Acercar a un botón». De 1 a 3 por video.'}</p>
                  <div className="actions">
                    <button type="button" className={p.demo.tapping ? 'btn dark small' : 'btn pink small'} aria-pressed={p.demo.tapping} disabled={p.disabled} onClick={p.demo.onTap}>{p.demo.tapping ? 'Cancelar' : 'Acercar a un botón'}</button>
                    {(s.taps?.length ?? 0) > 0 && <button type="button" className="btn ghost small" disabled={p.disabled} onClick={() => set({ taps: undefined }, 'taps')}>Quitar {s.taps!.length === 1 ? 'el zoom' : `los ${s.taps!.length} zooms`}</button>}
                  </div>
                </>
              )}
            </>
          )}

          <h3>Velocidad</h3>
          <div className="shot-chips" role="group" aria-label="Velocidad">
            {SPEEDS.map((v) => (
              <button type="button" key={v} className={speedOf(s) === v ? 'btn dark small' : 'btn ghost small'} disabled={p.disabled} onClick={() => set({ speed: v === 1 ? undefined : v }, 'speed')}>{times(v)}</button>
            ))}
          </div>
          <label>
            Ajuste fino: {times(speedOf(s))} {speedOf(s) < 1 ? '(más lenta)' : speedOf(s) > 1 ? '(más rápida)' : '(normal)'}
            <input type="range" min={0.5} max={2} step={0.05} value={speedOf(s)} disabled={p.disabled} onChange={(e) => { const v = Number(e.target.value); set({ speed: v === 1 ? undefined : v }, 'speed'); }} />
          </label>

          <h3>Corte</h3>
          <Cut key={`${row.i}-${row.k}`} row={row} disabled={p.disabled} onScrub={p.onScrub} onTrim={p.onTrim} />
          <div className="actions">
            <button type="button" className="btn ghost small" disabled={p.disabled || s.end - s.start < 0.8} onClick={() => p.onSplit(row)}>Dividir en dos</button>
          </div>

          <h3>Lugar en el video</h3>
          <div className="actions">
            <button type="button" className="btn ghost small" disabled={p.disabled || at === 0} onClick={() => p.onMove(row, at - 1)}>← Antes</button>
            <button type="button" className="btn ghost small" disabled={p.disabled || at === p.rows.length - 1} onClick={() => p.onMove(row, at + 1)}>Después →</button>
          </div>
          <label>
            O ponla en la posición
            <select value={at} disabled={p.disabled} onChange={(e) => p.onMove(row, Number(e.target.value))}>
              {p.rows.map((_, x) => <option key={x} value={x}>{x + 1}{x === 0 ? ' (al inicio)' : x === p.rows.length - 1 ? ' (al final)' : ''}</option>)}
            </select>
          </label>

          <h3>Volumen</h3>
          <label>
            {(s.vol ?? 1) === 0 ? 'Sin sonido' : `${Math.round((s.vol ?? 1) * 100)}%`}
            <input type="range" min={0} max={2} step={0.05} value={s.vol ?? 1} disabled={p.disabled} onChange={(e) => { const v = Number(e.target.value); set({ vol: v === 1 ? undefined : v }, 'vol'); }} />
          </label>

          {p.swaps.length > 1 && (
            <details className="shot-swap">
              <summary>Cambiar esta toma por otro clip</summary>
              {p.busy && <p className="muted" role="status">{p.busy}</p>}
              <div className="el-row">
                {p.swaps.map((c) => <button type="button" key={c.id} disabled={p.disabled || Boolean(p.busy)} aria-label={`Usar ${c.name}`} onClick={() => p.onSwap(row, c.id)}>{c.thumb ? <img src={c.thumb} alt="" /> : c.name}</button>)}
              </div>
            </details>
          )}

          <h3>Subtítulo</h3>
          {p.hasVoice && <p className="muted">Tienes tu voz encima: el texto en pantalla sale de esa voz, no de aquí.</p>}
          <label>
            Texto
            <textarea rows={2} value={s.text} disabled={p.disabled} placeholder={s.cont ? 'Sigue la frase de la toma anterior' : 'Sin texto en esta toma'} onChange={(e) => set({ text: e.target.value }, 'text')} />
          </label>
          {!row.voice && !p.hasVoice && !s.capOff && need > Math.max(len, row.span ?? 0) + 0.15 && (
            <div className="shot-warn" role="note">
              <p>Este texto necesita unos {secs(need)} para leerse y se ve {secs(Math.max(len, row.span ?? 0))}.</p>
              <button type="button" className="btn dark small" disabled={p.disabled} onClick={() => p.onFitText(row)}>Darle más tiempo</button>
            </div>
          )}
          <label>
            Cuánto se queda cada grupo de palabras
            <select value={s.hold ?? ''} disabled={p.disabled} onChange={(e) => set({ hold: e.target.value ? Number(e.target.value) : undefined }, 'hold')}>
              <option value="">Como el resto del video</option>
              {PACES.map((x) => <option key={x.hold} value={x.hold}>{x.label}</option>)}
            </select>
          </label>
          <label>
            Efecto del subtítulo
            <select value={s.capFx ?? ''} disabled={p.disabled} onChange={(e) => set({ capFx: (e.target.value || undefined) as Seg['capFx'] }, 'capFx')}>
              <option value="">Como el resto del video</option>
              {CAPS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
          <label className="shot-check">
            <input type="checkbox" checked={!s.capOff} disabled={p.disabled} onChange={(e) => set({ capOff: e.target.checked ? undefined : true }, 'capOff')} />
            Mostrar subtítulo en esta toma
          </label>

          <h3>Efectos</h3>
          <label>
            Movimiento
            <select value={s.fx ?? ''} disabled={p.disabled} onChange={(e) => set({ fx: (e.target.value || undefined) as ShotFx | undefined }, 'fx')}>
              <option value="">Como el resto del video</option>
              {FX.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
          <label>
            Cómo entra esta toma
            <select value={s.trans ?? ''} disabled={p.disabled} onChange={(e) => set({ trans: (e.target.value || undefined) as Transition | undefined }, 'trans')}>
              <option value="">Como el resto del video</option>
              {TRANSITIONS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>

          <h3>Nitidez</h3>
          <label>
            {Math.round(row.sharp * 100)}%
            <input type="range" min={0} max={1} step={0.05} value={row.sharp} disabled={p.disabled} onChange={(e) => set({ sharp: Number(e.target.value) }, 'sharp')} />
          </label>
          {row.low && <p className="shot-warn"><b>Este archivo llegó en baja calidad.</b> La nitidez ayuda un poco, pero para que se vea bien hay que subir el original desde Fotos.</p>}

          <button type="button" className="btn dark small" disabled={p.disabled} onClick={() => p.onAll(row)}>Usar esta velocidad y estos efectos en todas</button>
        </div>
      )}
    </div>
  );
}

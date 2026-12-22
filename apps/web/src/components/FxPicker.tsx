import { IN_FX, LOOP_FX, OUT_FX, inLen, type Fx, type InFx, type LoopFx, type OutFx } from '../lib/fx';
import './fx.css';

function Row<K extends string>({ title, list, value, disabled, onPick }: { title: string; list: [K, string][]; value: K; disabled?: boolean; onPick: (k: K) => void }) {
  return (
    <div className="fx-row" role="group" aria-label={title}>
      <b>{title}</b>
      <div>
        {list.map(([k, t]) => <button key={k} type="button" className={k === value ? 'on' : ''} aria-pressed={k === value} disabled={disabled} onClick={() => onPick(k)}><i className={`fx-d d-${k}`} aria-hidden="true">Aa</i>{t}</button>)}
      </div>
    </div>
  );
}
/** Entrada, movimiento y salida de un elemento. `typed`: solo los textos salen letra por letra. */
export function FxPicker({ fx, typed, chars = 0, disabled, onChange }: { fx: Fx; typed: boolean; chars?: number; disabled?: boolean; onChange: (p: Partial<Fx>, part: 'in' | 'out') => void }) {
  const len = inLen(fx, chars);
  return (
    <div className="fxp">
      <Row<InFx> title="Entra" list={IN_FX.filter(([k]) => typed || k !== 'type')} value={fx.in} disabled={disabled} onPick={(k) => onChange({ in: k, len: undefined }, 'in')} />
      {fx.in !== 'none' && (
        <label className="fx-len">
          <span>Tarda en entrar <b>{len.toFixed(1).replace('.', ',')} s</b></span>
          <input type="range" min={0.1} max={fx.in === 'type' ? 4 : 2} step={0.1} value={len} disabled={disabled} onChange={(e) => onChange({ len: Number(e.target.value) }, 'in')} />
        </label>
      )}
      <Row<LoopFx> title="Se mueve" list={LOOP_FX} value={fx.loop ?? 'none'} disabled={disabled} onPick={(k) => onChange({ loop: k }, 'in')} />
      <Row<OutFx> title="Sale" list={OUT_FX} value={fx.out ?? 'none'} disabled={disabled} onPick={(k) => onChange({ out: k }, 'out')} />
    </div>
  );
}

import { useState } from 'react';
import { TAG_SHAPES, contrast, onColor, type Tag, type TagShape } from '../lib/site';
import '../pages/hero-editor.css';

const SWATCHES = ['#F9F7F2', '#E3E6DA', '#EFE9DD', '#F4D9DF', '#E9C46A', '#C9A24B', '#C5667A', '#33452F', '#2F030D', '#1B1B17'];
const TAG_COLORS = ['#FF7DB8', '#FF4FA3', '#FF8A5C', '#C2572F', '#F6D66B', '#C8E66E', '#9CC9FF', '#1F4379', '#CDB4F6', '#F9F7F2', '#1B1B17'];
type TagTab = 'texto' | 'color' | 'forma' | 'tamano' | 'girar';
const TAG_TABS: [TagTab, string][] = [['texto', 'Texto'], ['color', 'Color'], ['forma', 'Forma'], ['tamano', 'Tamaño'], ['girar', 'Girar']];

export function Slide({ label, value, min, max, step = 1, unit = '%', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <label className="he-slide">
      <span>{label}<b>{Math.round(value * 10) / 10}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
export function Colors({ value, onChange, label, list = SWATCHES }: { list?: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="he-colors" role="group" aria-label={label}>
      {list.map((c) => <button key={c} type="button" style={{ background: c }} className={c.toLowerCase() === value.toLowerCase() ? 'on' : ''} aria-label={`Color ${c}`} aria-pressed={c.toLowerCase() === value.toLowerCase()} onClick={() => onChange(c)} />)}
      <label className="he-any" style={{ background: value }}><span>Otro color</span><input type="color" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    </div>
  );
}

/** Texto, color, forma, tamaño y giro de un mini tag. Es el mismo en la portada, las secciones y «Mis tags». */
export function TagPanel({ tag, onChange }: { tag: Tag; onChange: (p: Partial<Tag>) => void }) {
  const [tab, setTab] = useState<TagTab>('texto');
  return (
    <>
          <div className="he-tabs" role="group" aria-label="Qué ajustar">
            {TAG_TABS.map(([k, n]) => <button key={k} type="button" className={k === tab ? 'on' : ''} aria-pressed={k === tab} onClick={() => setTab(k)}>{n}</button>)}
          </div>
          <div className="he-body">
            {tab === 'texto' && (
              <div className="he-two">
                <label>Español<input maxLength={40} value={tag.es} onChange={(e) => onChange({ es: e.target.value, ...(tag.en && tag.en === tag.es ? { en: '' } : {}) })} /></label>
                <label>English<input maxLength={40} value={tag.en} placeholder={tag.es} onChange={(e) => onChange({ en: e.target.value })} /></label>
              </div>
            )}
            {tab === 'color' && (
              <>
                <span className="he-cap">Color del tag</span>
                <Colors label="Color del tag" list={TAG_COLORS} value={tag.bg} onChange={(bg) => onChange({ bg })} />
                <span className="he-cap">Color de la letra</span>
                <Colors label="Color de la letra" list={['#1B1B17', '#F9F7F2']} value={tag.color || onColor(tag.bg)} onChange={(color) => onChange({ color })} />
                {tag.color && <button type="button" className="he-link" onClick={() => onChange({ color: '' })}>Letra automática</button>}
                {contrast(tag.color || onColor(tag.bg), tag.bg) < 3 && <p className="he-warn">Esa letra casi no se lee sobre ese color.</p>}
              </>
            )}
            {tab === 'forma' && <div className="he-seg">{(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <button key={k} type="button" className={tag.shape === k ? 'on' : ''} aria-pressed={tag.shape === k} onClick={() => onChange({ shape: k })}>{TAG_SHAPES[k]}</button>)}</div>}
            {tab === 'tamano' && <Slide label="Tamaño" value={tag.size} min={60} max={260} step={5} onChange={(size) => onChange({ size })} />}
            {tab === 'girar' && <Slide label="Girar" value={tag.rot} min={-180} max={180} unit="°" onChange={(rot) => onChange({ rot })} />}
          </div>
    </>
  );
}

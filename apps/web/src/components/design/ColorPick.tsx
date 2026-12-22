import { useEffect, useMemo, useState } from 'react';

const RECENT = 'dc_colores';
const readRecent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? '[]') as string[];
  } catch {
    return [];
  }
};
/** Saca los colores que más se ven en una foto. */
export function paletteOf(im: HTMLImageElement): string[] {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return [];
  g.drawImage(im, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data;
  const bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const key = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
    const b = bins.get(key) ?? [0, 0, 0, 0];
    b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++;
    bins.set(key, b);
  }
  const all = [...bins.values()].map(([r, gg, b, n]) => ({ c: [r / n, gg / n, b / n], n: n * (1 + (Math.max(r, gg, b) - Math.min(r, gg, b)) / n / 90) })).sort((a, b) => b.n - a.n);
  const out: number[][] = [];
  for (const x of all) if (out.every((o) => Math.hypot(o[0] - x.c[0], o[1] - x.c[1], o[2] - x.c[2]) > 48)) if (out.push(x.c) >= 6) break;
  return out.map((o) => `#${o.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase());
}

type Props = { label: string; value: string; onChange: (hex: string) => void; brand: string[]; photo?: string[]; onDropper?: () => void; dropping?: boolean };
/** Color con tus tonos, los de tu foto, los últimos usados, gotero, código y rueda completa. */
export function ColorPick({ label, value, onChange, brand, photo = [], onDropper, dropping }: Props) {
  const [recent, setRecent] = useState(readRecent);
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const keep = (c: string) => {
    if (brand.includes(c)) return;
    const next = [c, ...readRecent().filter((x) => x !== c)].slice(0, 8);
    setRecent(next);
    try {
      localStorage.setItem(RECENT, JSON.stringify(next));
    } catch { /* sin almacenamiento */ }
  };
  const rows = useMemo(() => [['Mi estilo', brand], ['De tu foto', photo], ['Últimos', recent.filter((c) => !photo.includes(c))]] as [string, string[]][], [brand, photo, recent]);
  return (
    <div className="dc">
      <div className="dc-head">
        <b>{label}</b>
        <label className="dc-wheel" style={{ background: value }} title="Más colores">
          <input type="color" aria-label={`${label}: más colores`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} onBlur={(e) => keep(e.target.value.toUpperCase())} />
        </label>
        <input
          className="dc-hex"
          aria-label={`${label}: código`}
          value={hex}
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value.toUpperCase();
            setHex(v);
            if (/^#?[0-9A-F]{6}$/.test(v)) {
              const c = v.startsWith('#') ? v : `#${v}`;
              onChange(c);
              keep(c);
            }
          }}
        />
        {onDropper && <button type="button" className={dropping ? 'chip-btn on' : 'chip-btn'} onClick={onDropper}>{dropping ? 'Toca el lienzo' : 'Gotero'}</button>}
      </div>
      {rows.map(([t, cs]) => cs.length > 0 && (
        <div className="dc-row" key={t}>
          <small>{t}</small>
          {cs.map((c) => <button key={c} type="button" aria-label={`${label} ${c}`} className={c.toUpperCase() === value.toUpperCase() ? 'on' : ''} style={{ background: c }} onClick={() => { onChange(c); keep(c); }} />)}
        </div>
      ))}
    </div>
  );
}

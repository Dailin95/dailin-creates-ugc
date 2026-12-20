import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

export type Layer =
  | { id: string; kind: 'image'; path: string; x: number; y: number; w: number }
  | { id: string; kind: 'text'; text: string; x: number; y: number; size: number; color: string; font: 'serif' | 'sans'; bold: boolean };
export type Spec = { ratio: number; bg: string; layers: Layer[] };

const W = 1200;
const RATIOS: [string, number][] = [
  ['Vertical 4:5', 1.25],
  ['Horizontal 16:9', 0.5625],
  ['Cuadrada', 1]
];
const uid = () => Math.random().toString(36).slice(2, 9);
const fontOf = (l: Extract<Layer, { kind: 'text' }>) => `${l.bold ? '700' : '400'} ${Math.round(l.size * W)}px ${l.font === 'serif' ? "Georgia,'Times New Roman',serif" : "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"}`;

type Props = {
  images: { path: string }[];
  initial?: Spec;
  urlOf: (path: string) => string;
  onSave: (blob: Blob, spec: Spec) => Promise<void>;
  onClose: () => void;
};

export function Composer({ images, initial, urlOf, onSave, onClose }: Props) {
  const [spec, setSpec] = useState<Spec>(initial ?? { ratio: 1.25, bg: '#F9F7F2', layers: [] });
  const [sel, setSel] = useState<string | null>(null);
  const [, bump] = useState(0);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const cache = useRef(new Map<string, HTMLImageElement>());
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const H = Math.round(W * spec.ratio);

  const load = useCallback(
    (path: string): Promise<HTMLImageElement> =>
      new Promise((res, rej) => {
        const c = cache.current.get(path);
        if (c && c.complete) return res(c);
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          cache.current.set(path, im);
          res(im);
        };
        im.onerror = () => rej(new Error('No se pudo cargar la foto'));
        im.src = urlOf(path);
      }),
    [urlOf]
  );

  useEffect(() => {
    for (const l of spec.layers) if (l.kind === 'image' && !cache.current.has(l.path)) void load(l.path).then(() => bump((n) => n + 1)).catch(() => setErr('No se pudo cargar una foto'));
  }, [spec.layers, load]);

  const box = useCallback(
    (l: Layer): { x: number; y: number; w: number; h: number } => {
      if (l.kind === 'image') {
        const im = cache.current.get(l.path);
        const w = l.w * W;
        const h = im ? (w * im.naturalHeight) / im.naturalWidth : w;
        return { x: l.x * W - w / 2, y: l.y * H - h / 2, w, h };
      }
      const ctx = cv.current?.getContext('2d');
      const lines = l.text.split('\n');
      let w = l.size * W;
      if (ctx) {
        ctx.font = fontOf(l);
        w = Math.max(...lines.map((t) => ctx.measureText(t).width), 10);
      }
      const h = lines.length * l.size * W * 1.2;
      return { x: l.x * W - w / 2, y: l.y * H - h / 2, w, h };
    },
    [H]
  );

  // Dibujo
  useEffect(() => {
    const c = cv.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, W, H);
    for (const l of spec.layers) {
      if (l.kind === 'image') {
        const im = cache.current.get(l.path);
        if (!im) continue;
        const b = box(l);
        ctx.drawImage(im, b.x, b.y, b.w, b.h);
      } else {
        ctx.font = fontOf(l);
        ctx.fillStyle = l.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = l.text.split('\n');
        const lh = l.size * W * 1.2;
        lines.forEach((t, i) => ctx.fillText(t, l.x * W, l.y * H - ((lines.length - 1) * lh) / 2 + i * lh));
      }
    }
    const s = spec.layers.find((l) => l.id === sel);
    if (s) {
      const b = box(s);
      ctx.strokeStyle = '#FF3E8A';
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 12]);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.setLineDash([]);
    }
  });

  const pt = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  function down(e: RPointerEvent<HTMLCanvasElement>) {
    const p = pt(e);
    for (let i = spec.layers.length - 1; i >= 0; i--) {
      const l = spec.layers[i];
      const b = box(l);
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        setSel(l.id);
        drag.current = { id: l.id, dx: p.x - l.x * W, dy: p.y - l.y * H };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    setSel(null);
  }
  function move(e: RPointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d) return;
    const p = pt(e);
    patch(d.id, { x: Math.min(1.2, Math.max(-0.2, (p.x - d.dx) / W)), y: Math.min(1.2, Math.max(-0.2, (p.y - d.dy) / H)) });
  }

  function patch(id: string, p: Partial<Layer>) {
    setSpec((s) => ({ ...s, layers: s.layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)) }));
  }

  async function addImage(path: string) {
    try {
      const im = await load(path);
      const nh = im.naturalHeight / im.naturalWidth;
      setSpec((s) => {
        if (s.layers.length === 0) {
          // La primera foto manda: el lienzo toma su forma (vertical u horizontal) y la cubre.
          const ratio = Math.min(1.6, Math.max(0.5, nh));
          const w = Math.max(1, ratio / nh);
          return { ...s, ratio, layers: [{ id: uid(), kind: 'image', path, x: 0.5, y: 0.5, w }] };
        }
        const l: Layer = { id: uid(), kind: 'image', path, x: 0.5, y: 0.5, w: 0.3 };
        setSel(l.id);
        return { ...s, layers: [...s.layers, l] };
      });
      bump((n) => n + 1);
    } catch {
      setErr('No se pudo cargar la foto');
    }
  }

  function addText() {
    const l: Layer = { id: uid(), kind: 'text', text: 'Tu texto', x: 0.5, y: 0.5, size: 0.08, color: '#FFFFFF', font: 'serif', bold: false };
    setSpec((s) => ({ ...s, layers: [...s.layers, l] }));
    setSel(l.id);
  }

  function order(id: string, d: -1 | 1) {
    setSpec((s) => {
      const i = s.layers.findIndex((l) => l.id === id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= s.layers.length) return s;
      const a = [...s.layers];
      [a[i], a[j]] = [a[j], a[i]];
      return { ...s, layers: a };
    });
  }

  async function save() {
    const c = cv.current;
    if (!c || spec.layers.length === 0) return;
    setSel(null);
    setSaving(true);
    setErr('');
    await new Promise((r) => setTimeout(r, 60));
    try {
      const blob: Blob | null = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('No se pudo crear la imagen');
      await onSave(blob, spec);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo guardar');
      setSaving(false);
    }
  }

  const cur = spec.layers.find((l) => l.id === sel);

  return (
    <div className="cp-back" role="dialog" aria-label="Diseño con capas">
      <div className="cp">
        <div className="cp-top">
          <button className="btn ghost small" onClick={onClose}>Cerrar</button>
          <b>Foto con capas</b>
          <button className={`btn pink small${saving ? ' busy' : ''}`} disabled={saving || spec.layers.length === 0} onClick={() => void save()}>Guardar</button>
        </div>
        {err && <p className="es-note">{err}</p>}
        <div className="cp-stage">
          <canvas ref={cv} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} />
        </div>
        <p className="muted cp-hint">Toca una capa y arrástrala. Usa los controles para el tamaño.</p>

        <div className="cp-row">
          {RATIOS.map(([n, r]) => (
            <button key={n} className={Math.abs(spec.ratio - r) < 0.01 ? 'on' : ''} onClick={() => setSpec({ ...spec, ratio: r })}>{n}</button>
          ))}
          <label className="cp-color">Fondo <input type="color" value={spec.bg} onChange={(e) => setSpec({ ...spec, bg: e.target.value })} /></label>
        </div>

        {cur && (
          <div className="cp-sel">
            {cur.kind === 'image' ? (
              <label>Tamaño: {Math.round(cur.w * 100)}%
                <input type="range" min={5} max={250} value={Math.round(cur.w * 100)} onChange={(e) => patch(cur.id, { w: Number(e.target.value) / 100 })} />
              </label>
            ) : (
              <>
                <label>Texto<textarea rows={2} value={cur.text} onChange={(e) => patch(cur.id, { text: e.target.value })} /></label>
                <label>Tamaño: {Math.round(cur.size * 100)}
                  <input type="range" min={2} max={25} value={Math.round(cur.size * 100)} onChange={(e) => patch(cur.id, { size: Number(e.target.value) / 100 })} />
                </label>
                <div className="cp-row">
                  <label className="cp-color">Color <input type="color" value={cur.color} onChange={(e) => patch(cur.id, { color: e.target.value })} /></label>
                  <button className={cur.font === 'serif' ? 'on' : ''} onClick={() => patch(cur.id, { font: 'serif' })}>Serif</button>
                  <button className={cur.font === 'sans' ? 'on' : ''} onClick={() => patch(cur.id, { font: 'sans' })}>Sans</button>
                  <button className={cur.bold ? 'on' : ''} onClick={() => patch(cur.id, { bold: !cur.bold })}>Negrita</button>
                </div>
              </>
            )}
            <div className="cp-row">
              <button onClick={() => order(cur.id, 1)}>Subir capa</button>
              <button onClick={() => order(cur.id, -1)}>Bajar capa</button>
              <button onClick={() => { setSpec({ ...spec, layers: spec.layers.filter((l) => l.id !== cur.id) }); setSel(null); }}>Quitar</button>
            </div>
          </div>
        )}

        <h3 className="cp-h">Agregar</h3>
        <div className="cp-row"><button onClick={addText}>+ Texto</button></div>
        <div className="es-imgs">
          {images.length === 0 && <p className="muted">Sube fotos primero en la biblioteca del correo.</p>}
          {images.map((i) => (
            <figure key={i.path}>
              <button type="button" className="cp-pick" onClick={() => void addImage(i.path)}>
                <img src={urlOf(i.path)} alt="" loading="lazy" />
              </button>
            </figure>
          ))}
        </div>
        <p className="muted cp-hint">La primera foto es el fondo y define si queda vertical u horizontal.</p>
      </div>
    </div>
  );
}

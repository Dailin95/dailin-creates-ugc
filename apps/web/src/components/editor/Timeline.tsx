import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import type { El } from '../../lib/elements';

export type Block = { key: string; from: number; to: number; label: string; thumb?: string | null; on?: boolean; i?: number; k?: number; talk?: boolean };
type Props = {
  total: number;
  caps: Block[];
  shots: Block[];
  els: El[];
  selEl: string | null;
  wave: Float32Array | null;
  voice: Float32Array | null;
  music: string | null;
  now: () => number;
  playing: () => boolean;
  disabled: boolean;
  onSeek: (t: number) => void;
  onShot: (i: number, k: number) => void;
  onEl: (id: string) => void;
  onElTime: (id: string, from: number, to: number) => void;
};
const LABEL = 74;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Wave({ data, w, color }: { data: Float32Array | null; w: number; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const W = Math.min(4000, Math.round(w * 2));
    c.width = W;
    c.height = 76;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, W, 76);
    if (!data) return;
    g.fillStyle = color;
    const n = Math.floor(W / 6);
    for (let i = 0; i < n; i++) {
      const a = Math.floor((i * data.length) / n);
      const b = Math.max(a + 1, Math.floor(((i + 1) * data.length) / n));
      let m = 0;
      for (let j = a; j < b; j++) m = Math.max(m, data[j] ?? 0);
      const h = Math.max(3, Math.min(1, m) * 72);
      g.beginPath();
      g.roundRect(i * 6, 38 - h / 2, 4, h, 2);
      g.fill();
    }
  }, [data, w, color]);
  return <canvas ref={ref} style={{ width: w }} />;
}

/** Los elementos que coinciden en el tiempo van en renglones distintos para poder tocarlos. */
function lanes(list: El[]): El[][] {
  const out: El[][] = [];
  for (const e of [...list].sort((a, b) => a.from - b.from)) {
    const free = out.find((l) => l[l.length - 1].to <= e.from + 0.01);
    if (free) free.push(e);
    else out.push([e]);
  }
  return out.length ? out : [[]];
}

/** Línea de tiempo por pistas: subtítulos, pantallas, tarjetas, tú y sonido. */
export function Timeline(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(320);
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<{ id: string; mode: 'move' | 'end'; x: number; from: number; to: number; a: number; b: number } | null>(null);
  const live = useRef(p);
  live.current = p;
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setRoom(el.clientWidth - LABEL - 14));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const total = Math.max(0.5, p.total);
  const px = Math.max(room / total, 20) * zoom;
  const w = total * px;
  const pxRef = useRef(px);
  pxRef.current = px;
  useEffect(() => {
    let id = 0;
    const loop = () => {
      const x = live.current.now() * pxRef.current;
      if (head.current) head.current.style.transform = `translateX(${LABEL + x}px)`;
      const b = box.current;
      if (b && live.current.playing()) {
        const seen = x - b.scrollLeft;
        if (seen > b.clientWidth - LABEL - 40 || seen < 0) b.scrollLeft = Math.max(0, x - 30);
      }
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, []);
  const scrub = (e: PE<HTMLDivElement>) => {
    if (p.disabled || (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    p.onSeek(Math.min(total - 0.03, Math.max(0, (e.clientX - r.left) / px)));
  };
  const step = [1, 2, 5, 10, 15, 30].find((s) => s * px >= 54) ?? 60;
  const at = (b: { from: number; to: number }) => ({ left: b.from * px, width: Math.max(8, (b.to - b.from) * px - 2) });
  const elRow = (list: El[], cls: string) =>
    list.map((e) => {
      const d = drag?.id === e.id ? drag : null;
      const t = d ? { from: d.a, to: d.b } : e;
      const on = p.selEl === e.id;
      return (
        <button
          type="button"
          key={e.id}
          className={`tl-b ${cls}${on ? ' on' : ''}`}
          style={at(t)}
          disabled={p.disabled}
          onClick={() => !drag && p.onEl(e.id)}
          onPointerDown={(ev) => {
            if (!on || p.disabled) return;
            ev.currentTarget.setPointerCapture(ev.pointerId);
            const r = ev.currentTarget.getBoundingClientRect();
            setDrag({ id: e.id, mode: r.right - ev.clientX < 20 ? 'end' : 'move', x: ev.clientX, from: e.from, to: e.to, a: e.from, b: e.to });
          }}
          onPointerMove={(ev) => {
            if (!d) return;
            const dt = (ev.clientX - d.x) / px;
            const len = d.to - d.from;
            if (d.mode === 'end') setDrag({ ...d, b: Math.min(total, Math.max(d.from + 0.4, d.to + dt)) });
            else {
              const a = Math.min(Math.max(0, total - len), Math.max(0, d.from + dt));
              setDrag({ ...d, a, b: a + len });
            }
          }}
          onPointerUp={() => {
            if (d && (d.a !== d.from || d.b !== d.to)) p.onElTime(e.id, d.a, d.b);
            setDrag(null);
          }}
          onPointerCancel={() => setDrag(null)}
        >
          {e.kind === 'card' ? e.text?.trim() || 'Tarjeta' : e.name}
          {on && <i className="tl-grip" />}
        </button>
      );
    });
  return (
    <div className="ed-tl">
      <div className="tl-scroll" ref={box}>
        <div className="tl-in" style={{ width: LABEL + w + 12 }}>
          <div className="tl-row tl-rule">
            <span className="tl-l" />
            <div className="tl-track" style={{ width: w }} onPointerDown={scrub} onPointerMove={scrub}>
              {Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => <small key={i} style={{ left: i * step * px }}>{clock(i * step)}</small>)}
            </div>
          </div>
          <div className="tl-row">
            <span className="tl-l">Subtítulos</span>
            <div className="tl-track" style={{ width: w }}>
              {p.caps.map((b) => <button type="button" key={b.key} className={`tl-b cap${b.on ? ' on' : ''}`} style={at(b)} disabled={p.disabled} onClick={() => (b.i != null && b.k != null ? p.onShot(b.i, b.k) : p.onSeek(b.from + 0.05))}>{b.label}</button>)}
            </div>
          </div>
          {(['Pantallas', 'Tarjetas'] as const).map((name) =>
            lanes(p.els.filter((e) => (e.kind === 'screen') === (name === 'Pantallas'))).map((l, n) => (
              <div className="tl-row" key={`${name}${n}`}>
                <span className="tl-l">{n ? '' : name}</span>
                <div className="tl-track" style={{ width: w }}>{elRow(l, name === 'Pantallas' ? 'scr' : 'crd')}</div>
              </div>
            ))
          )}
          <div className="tl-row tall">
            <span className="tl-l">Tomas</span>
            <div className="tl-track" style={{ width: w }}>
              {p.shots.map((b, n) => (
                <button type="button" key={b.key} aria-label={`Toma ${n + 1}`} className={`tl-b shot${b.on ? ' on' : ''}`} style={{ ...at(b), backgroundImage: b.thumb ? `url(${b.thumb})` : undefined }} disabled={p.disabled} onClick={() => p.onShot(b.i!, b.k!)}>
                  <em>{n + 1}</em>
                </button>
              ))}
            </div>
          </div>
          <div className="tl-row">
            <span className="tl-l">{p.voice ? 'Tu voz' : 'Sonido'}</span>
            <div className="tl-track wave" style={{ width: w }} onPointerDown={scrub} onPointerMove={scrub}>
              <Wave data={p.voice ?? p.wave} w={w} color="#BFD3FF" />
            </div>
          </div>
          {p.music && (
            <div className="tl-row">
              <span className="tl-l">Música</span>
              <div className="tl-track" style={{ width: w }}><span className="tl-b mus" style={{ left: 0, width: w - 2 }}>{p.music}</span></div>
            </div>
          )}
          <div className="tl-head" ref={head} aria-hidden="true" />
        </div>
      </div>
      <label className="tl-zoom">
        Acercar la línea
        <input type="range" min={1} max={5} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
    </div>
  );
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { SIZES, boundsOf, fixOrder, measureCtx, renderSlideOf, secsOf, stack, visibleOn, type Doc, type GetImg, type ImgL, type Layer, type Placed } from '../../lib/design';

type Props = {
  doc: Doc;
  getImg: GetImg;
  /** Cambia cuando termina de cargar una foto o una letra. */
  tick: number;
  selId: string | null;
  zoom: number;
  picking: boolean;
  /** Reproduce una diapositiva desde el segundo `from` hasta `to`. `n` cambia en cada toque. */
  play: { i: number; from: number; to: number; n: number } | null;
  onPlayed: () => void;
  onSelect: (id: string | null, slide: number) => void;
  onCur: (i: number) => void;
  onZoom: (z: number) => void;
  onEdit: (id: string) => void;
  onPick: (hex: string) => void;
  /** Guarda un punto para «Deshacer» antes de empezar a mover. */
  onStart: () => void;
  change: (fn: (d: Doc) => Doc) => void;
};
type Mode = 'move' | 'pan' | 'scale' | 'rot' | 'wrap' | 'pw' | 'ph' | 'pinch' | 'zoom' | 'tap';
type G = { mode: Mode; id: string; j: number; l0: Layer | null; twins: string[]; sx: number; sy: number; px: number; py: number; cx: number; cy: number; d0: number; a0: number; z0: number; w0: number; moved: boolean };
type Guide = { x?: number; y?: number; j: number };

export const twinsOf = (d: Doc, j: number, l: Layer): string[] =>
  l.type !== 'img' ? [l.id] : d.slides[j].layers.filter((x): x is ImgL => x.type === 'img' && x.origId === l.origId && x.x === l.x && x.y === l.y && x.w === l.w).map((x) => x.id);

export function Stage(p: Props) {
  const { doc, getImg, tick, selId } = p;
  const { w: W, h: H } = SIZES[doc.size];
  const n = doc.slides.length;
  const view = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const cvs = useRef<(HTMLCanvasElement | null)[]>([]);
  const seen = useRef<unknown[][]>([]);
  const [box, setBox] = useState({ w: 360, h: 420 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [guide, setGuide] = useState<Guide | null>(null);
  const [live, setLive] = useState(false);
  const [, setStill] = useState(0);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<G | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const panRef = useRef(pan);
  panRef.current = pan;

  useEffect(() => {
    const el = view.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // En carrusel siempre se asoman las de al lado, para acomodar lo que cruza el corte.
  // Ancho en píxeles enteros: así no se ve una rayita entre diapositivas.
  const cssW = Math.max(40, Math.round(Math.min((box.h - 28) * (W / H), n > 1 ? box.w * 0.74 : box.w - 28) * p.zoom));
  const cssH = Math.round((cssW * H) / W);
  const k = cssW / W;
  const total = cssW * n;

  const home = useCallback((i: number) => {
    const x = total <= box.w - 24 ? (box.w - total) / 2 : Math.min(14, Math.max(box.w - total - 14, box.w / 2 - (i + 0.5) * cssW));
    return { x: total > box.w - 24 && cssW > box.w - 24 ? box.w / 2 - (i + 0.5) * cssW : x, y: (box.h - cssH) / 2 };
  }, [box, total, cssW, cssH]);
  useLayoutEffect(() => {
    if (g.current?.mode === 'zoom' || g.current?.mode === 'move') return;
    setPan(home(doc.cur));
  }, [home, doc.cur]);

  // Cada diapositiva se redibuja solo si cambió algo que se ve en ella.
  const list = useMemo(() => stack(doc), [doc]);
  useLayoutEffect(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    doc.slides.forEach((s, i) => {
      const c = cvs.current[i];
      if (!c) return;
      const vis = visibleOn(doc, i, getImg, list);
      const now: unknown[] = [cssW, doc.size, s.bg, tick, ...vis.flatMap((v) => [v.l, v.j - i])];
      const old = seen.current[i];
      if (old && old.length === now.length && c.dataset.id === s.id && now.every((x, q) => x === old[q])) return;
      seen.current[i] = now;
      c.dataset.id = s.id;
      const pw = Math.min(W, Math.round(cssW * dpr));
      const ph = Math.round((pw * H) / W);
      if (c.width !== pw || c.height !== ph) {
        c.width = pw;
        c.height = ph;
      }
      const x = c.getContext('2d');
      if (!x) return;
      x.imageSmoothingQuality = 'high';
      x.setTransform(pw / W, 0, 0, ph / H, 0, 0);
      renderSlideOf(x, doc, i, getImg, true, vis);
    });
  });

  // El movimiento se dibuja aquí mismo, sin pasar por React en cada cuadro.
  const { play } = p;
  const played = useRef(p.onPlayed);
  played.current = p.onPlayed;
  useEffect(() => {
    if (!play) return undefined;
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const d = docRef.current;
      const c = cvs.current[play.i];
      const g2 = c?.getContext('2d');
      const t = play.from + (performance.now() - t0) / 1000;
      if (!c || !g2 || !d.slides[play.i] || t >= play.to) {
        played.current();
        return;
      }
      const size = SIZES[d.size];
      g2.setTransform(c.width / size.w, 0, 0, c.height / size.h, 0, 0);
      renderSlideOf(g2, d, play.i, getImg, true, undefined, { t, dur: secsOf(d.slides[play.i]) });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const drawn = seen.current;
    return () => {
      cancelAnimationFrame(raf);
      // Al terminar se vuelve a ver todo en su lugar.
      drawn[play.i] = [];
      setStill((x) => x + 1);
    };
  }, [play, getImg]);

  const at = (e: { clientX: number; clientY: number }) => {
    const r = strip.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const sizeOf = (l: Layer) => boundsOf(measureCtx(), l, W, getImg);
  function hit(x: number, y: number): Placed | null {
    const slack = 10 / k;
    const test = ({ l, j }: Placed, extra = 0) => {
      const b = sizeOf(l);
      const dx = x - (l.x / 100) * W - j * W;
      const dy = y - (l.y / 100) * H;
      const a = (-l.rot * Math.PI) / 180;
      return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= b.w / 2 + extra && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= b.h / 2 + extra;
    };
    const sel = list.find((q) => q.l.id === selId);
    if (sel && test(sel)) return sel;
    const top = [...list].reverse();
    // El texto va primero para poder tocar también el que está detrás de ti.
    return top.find((q) => q.l.type === 'text' && test(q)) ?? top.find((q) => !(q.l.type === 'img' && q.l.cut) && !isBig(q.l) && test(q, Math.min(slack, 30))) ?? top.find((q) => test(q)) ?? null;
  }
  const isBig = (l: Layer) => {
    if (l.type === 'text') return false;
    const b = sizeOf(l);
    return b.w >= W * 0.92 && b.h >= H * 0.8;
  };

  function begin(e: RPE<HTMLDivElement>) {
    if (e.button === 2) return;
    if (play) p.onPlayed();
    e.currentTarget.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pt = at(e);
    if (p.picking) {
      const i = Math.floor((pt.x * k) / cssW);
      const c = cvs.current[i];
      const d = c?.getContext('2d')?.getImageData(Math.round(((pt.x - i * W) / W) * c.width), Math.round((pt.y / H) * c.height), 1, 1).data;
      if (d) p.onPick(`#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase());
      ptrs.current.delete(e.pointerId);
      return;
    }
    const sel = list.find((q) => q.l.id === selId) ?? null;
    const base = { sx: e.clientX, sy: e.clientY, px: panRef.current.x, py: panRef.current.y, d0: 0, a0: 0, z0: p.zoom, moved: false };
    const from = (mode: Mode, q: Placed | null): G => ({
      ...base, mode, id: q?.l.id ?? '', j: q?.j ?? 0, l0: q?.l ?? null, twins: q ? twinsOf(doc, q.j, q.l) : [],
      cx: q ? (q.l.x / 100) * W + q.j * W : 0, cy: q ? (q.l.y / 100) * H : 0, w0: q ? sizeOf(q.l).w : 0
    });
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      const two = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, a0: Math.atan2(b.y - a.y, b.x - a.x) };
      const was = g.current;
      if (sel && !sel.l.lock) {
        if (!was?.moved) p.onStart();
        g.current = { ...from('pinch', sel), ...two, moved: true };
      } else g.current = { ...from('zoom', null), ...two };
      return;
    }
    if (ptrs.current.size > 2) return;
    const h = (e.target as HTMLElement).dataset.h;
    if (h && sel) {
      const m: Mode = h === 'rot' || h === 'wrap' || h === 'pw' || h === 'ph' ? h : 'scale';
      const q = from(m, sel);
      q.d0 = Math.hypot(pt.x - q.cx, pt.y - q.cy) || 1;
      q.a0 = Math.atan2(pt.y - q.cy, pt.x - q.cx);
      g.current = q;
      return;
    }
    const q = hit(pt.x, pt.y);
    // Una foto que llena el cuadro (o algo bloqueado) no se mueve sin querer: el primer toque la elige.
    const free = q && !q.l.lock && (q.l.id === selId || !isBig(q.l));
    g.current = from(free ? 'move' : 'pan', q);
  }

  function move(e: RPE<HTMLDivElement>) {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const q = g.current;
    if (!q) return;
    const dx = e.clientX - q.sx;
    const dy = e.clientY - q.sy;
    if (!q.moved) {
      if (q.mode !== 'zoom' && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 3 : 7)) return;
      q.moved = true;
      if (['move', 'scale', 'rot', 'wrap', 'pw', 'ph'].includes(q.mode)) {
        p.onStart();
        setLive(true);
        if (q.mode === 'move' && q.id !== selId) p.onSelect(q.id, q.j);
      }
    }
    if (q.mode === 'pan') return setPan({ x: q.px + dx, y: p.zoom > 1 ? q.py + dy : q.py });
    const [a, b] = [...ptrs.current.values()];
    if (q.mode === 'zoom') return b && p.onZoom(Math.min(4, Math.max(0.5, q.z0 * (Math.hypot(a.x - b.x, a.y - b.y) / q.d0))));
    const l0 = q.l0;
    if (!l0) return;
    const pt = at(e);
    if (q.mode === 'move') {
      let x = l0.x + (dx / k / W) * 100;
      let y = l0.y + (dy / k / H) * 100;
      const s = sizeOf(l0);
      const hw = ((l0.rot % 180 === 0 ? s.w : 0) / W) * 50;
      const hh = ((l0.rot % 180 === 0 ? s.h : 0) / H) * 50;
      const near = 8 / k;
      const gl: Guide = { j: q.j };
      const snapTo = (v: number, half: number, lines: number[], full: number): [number, number | undefined] => {
        for (const t of lines) for (const o of half ? [0, -half, half] : [0]) if (Math.abs(v + o - t) * full < near * 100) return [t - o, t];
        return [v, undefined];
      };
      // Imán suave: centro, márgenes y la línea donde se corta el carrusel.
      const cuts = Array.from({ length: n + 1 }, (_, i) => (i - q.j) * 100);
      const mids = Array.from({ length: n }, (_, i) => (i - q.j) * 100 + 50);
      const sides = Array.from({ length: n }, (_, i) => [(i - q.j) * 100 + 6, (i - q.j) * 100 + 94]).flat();
      if (!e.altKey) {
        const [x1, gx] = snapTo(x, 0, [...mids, ...cuts], W);
        const [x2, gx2] = gx === undefined && hw && hw < 44 ? snapTo(x, hw, sides, W) : [x1, gx];
        const [y1, gy] = snapTo(y, 0, [50], H);
        const [y2, gy2] = gy === undefined && hh && hh < 44 ? snapTo(y, hh, [5, 95], H) : [y1, gy];
        x = x2;
        y = y2;
        gl.x = gx ?? gx2;
        gl.y = gy ?? gy2;
      }
      setGuide(gl.x !== undefined || gl.y !== undefined ? gl : null);
      return put(q, () => ({ x, y }));
    }
    const grow = (f: number) => put(q, (l) => {
      if (l.type === 'text' && l0.type === 'text') return { size: Math.min(60, Math.max(1.6, l0.size * f)), ...(l0.wrap ? { wrap: Math.min(300, Math.max(8, l0.wrap * f)) } : {}) };
      const w0 = (l0 as ImgL).w;
      return { w: Math.min(2200, Math.max(3, w0 * f)), ...(l.type === 'img' ? { fit: undefined } : {}) };
    });
    const turn = (deg: number) => {
      let r = l0.rot + deg;
      r = ((((r + 180) % 360) + 360) % 360) - 180;
      for (const t of [-180, -90, -45, 0, 45, 90, 180]) if (Math.abs(r - t) < 3) r = t;
      return Math.round(r * 10) / 10;
    };
    if (q.mode === 'scale') return grow(Math.hypot(pt.x - q.cx, pt.y - q.cy) / q.d0);
    if (q.mode === 'rot') return put(q, () => ({ rot: turn(((Math.atan2(pt.y - q.cy, pt.x - q.cx) - q.a0) * 180) / Math.PI) }));
    if (q.mode === 'wrap') {
      const r = (-l0.rot * Math.PI) / 180;
      const half = Math.abs((pt.x - q.cx) * Math.cos(r) - (pt.y - q.cy) * Math.sin(r));
      return put(q, () => ({ wrap: Math.min(300, Math.max(8, ((half * 2) / W) * 100)) }));
    }
    // Un panel se estira a lo ancho o a lo alto por separado.
    if ((q.mode === 'pw' || q.mode === 'ph') && l0.type === 'shape') {
      const r = (-l0.rot * Math.PI) / 180;
      const [ux, uy] = [pt.x - q.cx, pt.y - q.cy];
      const w0 = (l0.w * W) / 100;
      if (q.mode === 'pw') {
        const w = Math.max(W * 0.06, Math.abs(ux * Math.cos(r) - uy * Math.sin(r)) * 2);
        return put(q, () => ({ w: (w / W) * 100, r: (w0 * l0.r) / w }));
      }
      return put(q, () => ({ r: Math.max(W * 0.04, Math.abs(ux * Math.sin(r) + uy * Math.cos(r)) * 2) / w0 }));
    }
    if (q.mode === 'pinch' && b) {
      grow(Math.hypot(a.x - b.x, a.y - b.y) / q.d0);
      const deg = ((Math.atan2(b.y - a.y, b.x - a.x) - q.a0) * 180) / Math.PI;
      if (Math.abs(((deg + 540) % 360) - 180) > 6 || l0.rot !== 0) put(q, () => ({ rot: turn(deg) }));
    }
  }
  const put = (q: G, fn: (l: Layer) => object) =>
    p.change((d) => ({ ...d, slides: d.slides.map((s, j) => (j === q.j ? { ...s, layers: s.layers.map((l) => (q.twins.includes(l.id) ? ({ ...l, ...fn(l) } as Layer) : l)) } : s)) }));

  function end(e: RPE<HTMLDivElement>) {
    if (!ptrs.current.delete(e.pointerId)) return;
    const q = g.current;
    if (ptrs.current.size) {
      if (q?.mode === 'pinch' || q?.mode === 'zoom') g.current = null;
      return;
    }
    g.current = null;
    setGuide(null);
    setLive(false);
    if (!q) return;
    if (!q.moved) {
      if (q.mode === 'move' || q.mode === 'pan') p.onSelect(q.id || null, q.id ? q.j : Math.min(n - 1, Math.max(0, Math.floor(at(e).x / W))));
      return;
    }
    if (q.mode === 'pan') {
      const i = Math.min(n - 1, Math.max(0, Math.floor((box.w / 2 - panRef.current.x) / cssW)));
      if (i !== docRef.current.cur) p.onCur(i);
      else if (p.zoom <= 1) setPan(home(i));
      return;
    }
    if (q.mode === 'move') {
      // Si quedó en otra diapositiva, pasa a vivir ahí (mismo lugar, mismo orden).
      const d = docRef.current;
      const l = d.slides[q.j]?.layers.find((x) => x.id === q.id);
      if (!l) return;
      const to = Math.min(n - 1, Math.max(0, q.j + Math.floor(l.x / 100)));
      if (to !== q.j && (l.type === 'text' || l.w <= 110)) {
        p.change((d0) => {
          const f = fixOrder(d0);
          const go = f.slides[q.j].layers.filter((x) => q.twins.includes(x.id)).map((x) => ({ ...x, x: x.x - (to - q.j) * 100 }) as Layer);
          return { ...f, cur: to, slides: f.slides.map((s, j) => (j === q.j ? { ...s, layers: s.layers.filter((x) => !q.twins.includes(x.id)) } : j === to ? { ...s, layers: [...s.layers, ...go] } : s)) };
        });
      }
    }
  }
  useEffect(() => {
    const el = view.current;
    if (!el) return undefined;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        p.onZoom(Math.min(4, Math.max(0.5, p.zoom * Math.exp(-e.deltaY / 300))));
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || p.zoom > 1) {
        e.preventDefault();
        setPan((o) => ({ x: Math.min(box.w * 0.7, Math.max(box.w * 0.3 - total, o.x - e.deltaX)), y: p.zoom > 1 ? o.y - e.deltaY : o.y }));
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const sel = list.find((q) => q.l.id === selId);
  const sb = sel ? sizeOf(sel.l) : null;
  return (
    <div
      ref={view}
      className={`st-view${p.picking ? ' picking' : ''}`}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => selId && p.onEdit(selId)}
    >
      <div ref={strip} className="st-strip" style={{ transform: `translate(${pan.x}px,${pan.y}px)`, width: total, height: cssH }}>
        {doc.slides.map((s, i) => (
          <canvas key={s.id} ref={(c) => { cvs.current[i] = c; }} style={{ left: i * cssW, width: cssW, height: cssH }} aria-label={`Diapositiva ${i + 1}`} />
        ))}
        {n > 1 && doc.slides.map((s, i) => (
          <i key={s.id} className={`st-cut${i === doc.cur ? ' on' : ''}`} style={{ left: i * cssW, width: cssW }} />
        ))}
        {guide?.x !== undefined && <i className="st-gx" style={{ left: (guide.j + guide.x / 100) * cssW }} />}
        {guide?.y !== undefined && <i className="st-gy" style={{ top: (guide.y / 100) * cssH }} />}
        {sel && sb && !play && (
          <div
            className={`st-sel${sel.l.lock ? ' locked' : ''}${live ? ' live' : ''}`}
            style={{ left: (sel.j + sel.l.x / 100) * cssW, top: (sel.l.y / 100) * cssH, width: sb.w * k, height: sb.h * k, transform: `translate(-50%,-50%) rotate(${sel.l.rot}deg)` }}
          >
            {!sel.l.lock && (
              <>
                {['nw', 'ne', 'sw', 'se'].map((c) => <b key={c} data-h={c} className={`h ${c}`} />)}
                {sel.l.type === 'text' && <b data-h="wrap" className="h wide" />}
                {sel.l.type === 'shape' && sel.l.panel && <><b data-h="pw" className="h wide" /><b data-h="ph" className="h tall" /></>}
                <b data-h="rot" className="h rot">⟳</b>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// «Demo en pantalla» (skill dc-demo-pantalla): su toma queda desenfocada de fondo, el iPhone sube con la grabación,
// un título por paso y zoom al botón que se toca. Igual en la vista previa y en el video final.
import { segLen, speedOf, type Seg } from './segments';
import type { Kind } from './motion';
import { fontOf, keyScore, type SubStyle } from './substyle';

type Box = { x: number; y: number; w: number; h: number };
/** Botón que se toca: lugar dentro de la grabación (0 a 1) y segundo del video final. */
export type Tap = { x: number; y: number; at: number };
export type DemoAt = { /** Segundos desde que subió el iPhone. */ since: number; run: number; taps: Tap[] };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out3 = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const soft = (x: number) => { const p = clamp(x); return p * p * (3 - 2 * p); };

/** Cada tramo seguido de grabaciones de pantalla: cuándo empieza y termina en el video final, y sus toques. */
export function demoRuns(items: { segs: Seg[]; kind: Kind }[]): { from: number; to: number; taps: Tap[] }[] {
  const runs: { from: number; to: number; taps: Tap[] }[] = [];
  let at = 0;
  let open = false;
  for (const it of items)
    for (const s of it.segs) {
      if (!s.keep) continue;
      const len = segLen(s);
      if (it.kind === 'screen') {
        if (!open) runs.push({ from: at, to: at, taps: [] });
        open = true;
        const r = runs[runs.length - 1];
        r.to = at + len;
        for (const p of s.taps ?? []) if (p.at >= s.start && p.at < s.end) r.taps.push({ x: p.x, y: p.y, at: at + (p.at - s.start) / speedOf(s) });
      } else open = false;
      at += len;
    }
  return runs;
}
export function demoAt(items: { segs: Seg[]; kind: Kind }[], now: number): DemoAt | null {
  const runs = demoRuns(items);
  const run = runs.findIndex((r) => now >= r.from - 0.001 && now < r.to + 0.001);
  return run < 0 ? null : { since: now - runs[run].from, run, taps: runs[run].taps };
}

/** El zoom entra antes del toque, espera a que se vea el cambio y vuelve. */
export const ZOOM = { before: 0.6, move: 0.45, stay: 1.3 };
function zoomAt(taps: Tap[], now: number): { k: number; x: number; y: number } {
  let sum = 0;
  let max = 0;
  let x = 0;
  let y = 0;
  for (const p of taps) {
    const t = now - p.at;
    const w = Math.min(soft((t + ZOOM.before) / ZOOM.move), 1 - soft((t - ZOOM.stay) / ZOOM.move));
    if (w <= 0) continue;
    sum += w;
    x += p.x * w;
    y += p.y * w;
    max = Math.max(max, w);
  }
  return sum ? { k: max, x: x / sum, y: y / sum } : { k: 0, x: 0.5, y: 0.5 };
}

/** Dónde queda la pantalla (sin el marco). Nada que se toque cae bajo los 1536 px ni a la derecha de los 950 px. */
export function phoneBox(W: number, H: number, src: { w: number; h: number }, d: DemoAt, now: number): Box {
  const ar = src.w / src.h;
  const tall = H / W > 1.5;
  const w0 = ar > 1 ? W * 0.9 : ar > 0.62 ? W * 0.82 : Math.min(W * 0.65, tall ? W : H * 0.5);
  const h0 = w0 / ar;
  const top = ar > 1 ? Math.max(H * 0.28, (H - h0) / 2) : H * 0.262;
  const z = zoomAt(d.taps, now);
  const s = 1 + 0.46 * z.k;
  const w = w0 * s;
  const h = h0 * s;
  // Con zoom, el botón queda cerca del centro y siempre por encima del caption.
  const x = (W - w) / 2 - (z.x - 0.5) * w * 0.62 * z.k;
  const y = top + (H * 0.53 - z.y * h - top) * z.k + (1 - out3((d.since - 0.12) / 0.45)) * H * 0.8;
  return { x, y, w, h };
}
/** Punto de la grabación que ella tocó en el cuadro. Null si tocó fuera del iPhone. */
export function tapFrom(b: Box, x: number, y: number): { x: number; y: number } | null {
  const p = { x: (x - b.x) / b.w, y: (y - b.y) / b.h };
  return p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 ? null : { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
}

const dims = (s: CanvasImageSource) => {
  const v = s as HTMLVideoElement;
  const c = s as HTMLCanvasElement;
  return v.videoWidth ? { w: v.videoWidth, h: v.videoHeight } : { w: c.width || 1, h: c.height || 1 };
};
const make = (c: HTMLCanvasElement | null, w: number, h: number) => {
  const o = c ?? document.createElement('canvas');
  if (o.width !== Math.round(w) || o.height !== Math.round(h)) {
    o.width = Math.round(w);
    o.height = Math.round(h);
  }
  return o;
};
function round(g: CanvasRenderingContext2D, b: Box, r: number) {
  g.beginPath();
  g.moveTo(b.x + r, b.y);
  g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
  g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
  g.arcTo(b.x, b.y + b.h, b.x, b.y, r);
  g.arcTo(b.x, b.y, b.x + b.w, b.y, r);
  g.closePath();
}
function fill(g: CanvasRenderingContext2D, src: CanvasImageSource, W: number, H: number) {
  const { w, h } = dims(src);
  const k = Math.max(W / w, H / h);
  g.drawImage(src, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
}

export type DemoMem = { last: HTMLCanvasElement | null; lastAt: number; back: HTMLCanvasElement | null; backOf: string; layer: HTMLCanvasElement | null };
export const newDemoMem = (): DemoMem => ({ last: null, lastAt: -9, back: null, backOf: '', layer: null });

/** Guarda cómo se ve su toma: de ahí sale el fondo cuando llega la pantalla. */
export function rememberTake(m: DemoMem, g: CanvasRenderingContext2D, W: number, H: number, now: number) {
  m.last = make(m.last, W / 3, H / 3);
  m.last.getContext('2d')!.drawImage(g.canvas, 0, 0, m.last.width, m.last.height);
  m.lastAt = now;
}
/** Desenfoque a pasos (achicar y agrandar de a poco): Safari no tiene `filter` en canvas. */
function blurTo(m: DemoMem, src: CanvasImageSource, W: number, H: number) {
  const steps = [40, 20, 40, 80, 160, 320];
  let from: CanvasImageSource = src;
  for (const w of steps) {
    const c = make(null, w, (w * H) / W);
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    if (from === src) fill(g, src, c.width, c.height);
    else g.drawImage(from, 0, 0, c.width, c.height);
    from = c;
  }
  m.back = from as HTMLCanvasElement;
}

export function drawDemo(g: CanvasRenderingContext2D, src: CanvasImageSource, o: { W: number; H: number; now: number; demo: DemoAt; mem: DemoMem; still?: CanvasImageSource | null; bg: [string, string] }) {
  const { W, H, now, demo, mem } = o;
  const S = Math.min(W, H);
  // Su toma, si acaba de pasar; si el video se abrió aquí, la foto de su toma más cercana.
  const start = now - demo.since;
  const near = mem.last && mem.lastAt <= start + 0.05 && mem.lastAt > start - 0.5 ? mem.last : null;
  const take = near ?? o.still ?? null;
  const key = `${demo.run}:${near ? 'toma' : take ? 'foto' : 'color'}:${W}`;
  if (take && mem.backOf !== key && !(mem.back && !near && mem.backOf.startsWith(`${demo.run}:toma`))) {
    blurTo(mem, take, W, H);
    mem.backOf = key;
  }
  if (take && mem.back) {
    g.imageSmoothingQuality = 'high';
    if (demo.since < 0.3 && near) g.drawImage(near, 0, 0, W, H);
    g.save();
    g.globalAlpha = near ? clamp(demo.since / 0.28) : 1;
    g.drawImage(mem.back, 0, 0, W, H);
    g.globalAlpha *= 0.14;
    g.fillStyle = '#120c08';
    g.fillRect(0, 0, W, H);
    g.restore();
  } else {
    const v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, o.bg[0]);
    v.addColorStop(1, o.bg[1]);
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  }

  const d = dims(src);
  const b = phoneBox(W, H, d, demo, now);
  if (b.y >= H) return;
  const phone = d.w / d.h <= 0.62;
  const edge = b.w * (phone ? 0.026 : 0.014);
  const r = b.w * (phone ? 0.125 : 0.03);
  const layer = (mem.layer = make(mem.layer, W, H));
  const l = layer.getContext('2d')!;
  l.clearRect(0, 0, W, H);
  l.imageSmoothingQuality = 'high';
  const frame = { x: b.x - edge, y: b.y - edge, w: b.w + edge * 2, h: b.h + edge * 2 };
  // Sombra hecha con capas suaves: `shadowBlur` a este tamaño frena el teléfono.
  l.fillStyle = 'rgba(10,6,4,.038)';
  for (let i = 10; i > 0; i--) {
    const q = S * 0.006 * i;
    round(l, { x: frame.x - q, y: frame.y - q + S * 0.014, w: frame.w + q * 2, h: frame.h + q * 2 }, r + edge + q);
    l.fill();
  }
  round(l, frame, r + edge);
  l.fillStyle = '#0c0b0d';
  l.fill();
  round(l, { x: frame.x + 1, y: frame.y + 1, w: frame.w - 2, h: frame.h - 2 }, r + edge - 1);
  l.strokeStyle = 'rgba(255,255,255,.2)';
  l.lineWidth = Math.max(1, S * 0.0022);
  l.stroke();
  l.save();
  round(l, b, r);
  l.clip();
  l.drawImage(src, b.x, b.y, b.w, b.h);
  // El toque: un círculo suave que se abre justo donde ella tocó.
  for (const p of demo.taps) {
    const t = now - p.at;
    if (t < -0.16 || t > 0.42) continue;
    const e = out3((t + 0.16) / 0.58);
    l.beginPath();
    l.arc(b.x + p.x * b.w, b.y + p.y * b.h, S * (0.022 + 0.05 * e), 0, Math.PI * 2);
    l.fillStyle = `rgba(90,90,100,${(0.34 * (1 - e)).toFixed(3)})`;
    l.fill();
    l.strokeStyle = `rgba(255,255,255,${(0.9 * (1 - e)).toFixed(3)})`;
    l.lineWidth = S * 0.005;
    l.stroke();
  }
  l.restore();
  // El lugar del título queda libre: con el zoom, el iPhone se desvanece antes de llegar a él.
  const free = H * 0.252;
  if (frame.y < free) {
    l.save();
    l.globalCompositeOperation = 'destination-out';
    const v = l.createLinearGradient(0, free - H * 0.012, 0, free + H * 0.045);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = v;
    l.fillRect(0, 0, W, free + H * 0.045);
    l.restore();
  }
  g.drawImage(layer, 0, 0);
}

// --- Títulos: palabras chicas en cursiva y la importante enorme, con sombra sólida ---

const tidy = (s: string) => s.replace(/^[¿¡"«\s]+|[\s.,;:…"»]+$/g, '');
/** Título sacado de lo que dice: la palabra con más peso y hasta dos que van antes. */
export function autoTitle(text: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const key = words.reduce((b, w, i) => (keyScore(w) >= keyScore(words[b]) ? i : b), 0);
  // Las chicas no cruzan una pausa: «…silencios. Y tomas REPETIDAS».
  let from = key;
  while (from > 0 && key - from < 2 && !/[.,;:!?…]$/.test(words[from - 1])) from--;
  const small = words.slice(from, key).map(tidy).join(' ').toLowerCase();
  return `${small} ${tidy(words[key]).toUpperCase()}`.trim();
}
/** «edita POR MÍ»: lo que va en mayúsculas es lo grande. Sin mayúsculas, la última palabra. */
export function titleParts(title: string): { small: string; big: string } {
  const w = title.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return { small: '', big: '' };
  const up = (x: string) => x === x.toUpperCase() && x !== x.toLowerCase();
  let i = w.length;
  while (i > 0 && (up(w[i - 1]) || (i < w.length && /^\d+$/.test(w[i - 1])))) i--;
  if (i === w.length) i = w.length - 1;
  return { small: w.slice(0, i).join(' '), big: w.slice(i).join(' ').toUpperCase() };
}
/** Los títulos que ya vienen en el guion: «Títulos: toma por TOMA · edita POR MÍ · …». */
export function scriptTitles(body: string | null | undefined): string[] {
  const m = /^T[ií]tulos:\s*(.+)$/im.exec(body ?? '');
  return m ? m[1].split(/\s*·\s*/).map(tidy).filter(Boolean) : [];
}
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Los del guion que tocan a la pantalla: los que no salen de lo que ella dice en cámara. */
export function screenTitles(titles: string[], spoken: string): string[] {
  const plain = (x: string) => ` ${flat(x).split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `;
  const said = plain(spoken);
  return titles.filter((t) => !said.includes(plain(titleParts(t).big)));
}

const probe = typeof document === 'undefined' ? null : document.createElement('canvas');
let shade = { key: '', t: 0, dark: false };
/** ¿El fondo detrás del título es oscuro? Se mide una vez por título, para que no cambie de color a la mitad. */
function isDark(g: CanvasRenderingContext2D, key: string, t: number, b: Box): boolean {
  if (shade.key === key && t >= shade.t) {
    shade.t = t;
    return shade.dark;
  }
  let dark = false;
  if (probe) {
    probe.width = 6;
    probe.height = 2;
    const p = probe.getContext('2d', { willReadFrequently: true })!;
    p.drawImage(g.canvas, b.x, b.y, b.w, b.h, 0, 0, 6, 2);
    const px = p.getImageData(0, 0, 6, 2).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
    dark = sum / 12 < 105;
  }
  shade = { key, t, dark };
  return dark;
}
let italic: Promise<unknown> | null = null;
export function loadTitleFonts() {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  italic ??= Promise.all(['italic 500 40px "Playfair Display"', '800 40px Poppins'].map((f) => document.fonts.load(f).catch(() => [])));
  return italic;
}

/** `t` y `len`: segundos desde que entró el título y cuánto dura. */
let sheet: HTMLCanvasElement | null = null;
export function drawTitle(out: CanvasRenderingContext2D, st: SubStyle, title: string, t: number, len: number, W: number, H: number) {
  const { small, big } = titleParts(title);
  if (!big) return;
  const S = Math.min(W, H);
  const a = Math.min(out3(t / 0.2), clamp((len - t) / 0.18));
  if (a <= 0) return;
  // Al entrar y salir se dibuja aparte: así la sombra no se transparenta a través de la letra.
  const g = a < 1 ? (sheet = make(sheet, W, H)).getContext('2d')! : out;
  if (a < 1) g.clearRect(0, 0, W, H);
  const f = fontOf(st.font);
  const heavy = (n: number) => `${st.font === 'poppins' ? 800 : f.weight} ${n.toFixed(1)}px ${f.css}`;
  const thin = (n: number) => `italic 500 ${n.toFixed(1)}px "Playfair Display", Georgia, serif`;
  const room = W * 0.86;
  let bs = (S * st.size * 3.3) / 100;
  g.save();
  g.font = heavy(bs);
  const bw = g.measureText(big).width;
  if (bw > room) bs *= room / bw;
  let ss = (S * st.size * 1.42) / 100;
  g.font = thin(ss);
  const sw = small ? g.measureText(small).width : 0;
  if (sw > room) ss *= room / sw;
  const cx = (W * st.x) / 100;
  // La palabra grande siempre se apoya en la misma línea, tenga o no palabras chicas encima.
  const base = (H * st.y) / 100 + bs * 0.36 + (small ? ss * 0.42 : 0) + (1 - out3(t / 0.26)) * S * 0.018;
  const top = base - bs * 0.92;
  const dark = isDark(out, title, t, { x: Math.max(0, cx - W * 0.35), y: Math.max(0, top - ss), w: W * 0.7, h: bs + ss });
  const [ink, light] = dark ? [st.hl, st.color] : [st.color, st.hl];
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.font = heavy(bs);
  const off = bs * 0.066;
  if (st.shadow) {
    g.save();
    g.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(255,244,214,.55)';
    g.shadowBlur = S * 0.03;
    g.fillStyle = light;
    g.fillText(big, cx + off, base + off);
    g.restore();
    for (const k of [0.75, 0.5, 0.25]) {
      g.fillStyle = light;
      g.fillText(big, cx + off * k, base + off * k);
    }
  }
  g.fillStyle = ink;
  g.fillText(big, cx, base);
  if (small) {
    g.font = thin(ss);
    if (st.shadow) {
      g.shadowColor = dark ? 'rgba(0,0,0,.6)' : 'rgba(255,244,214,.9)';
      g.shadowBlur = S * 0.016;
    }
    g.fillStyle = ink;
    g.fillText(small, cx, top + bs * 0.08 - ss * 0.12);
  }
  g.restore();
  if (a < 1) {
    out.save();
    out.globalAlpha = a;
    out.drawImage(sheet!, 0, 0);
    out.restore();
  }
}

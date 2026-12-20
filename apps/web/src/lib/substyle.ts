import type { Seg } from './segments';

export type SubStyle = {
  font: 'moderna' | 'editorial' | 'impacto' | 'maquina';
  size: number; // % del lado corto del video
  y: number; // % de la altura (centro del texto)
  color: string;
  hl: string; // color de la palabra activa
  bgMode: 'none' | 'pill' | 'bar';
  bgColor: string;
  bgOp: number; // 0 a 1
  outline: boolean;
  shadow: boolean;
  upper: boolean;
  effect: 'none' | 'pop' | 'karaoke';
};

export type Format = { id: string; label: string; note: string; w: number; h: number };
export const FORMATS: Format[] = [
  { id: 'reels', label: 'Reels / TikTok / Shorts', note: '9:16 · 1080×1920', w: 1080, h: 1920 },
  { id: 'ig45', label: 'Instagram feed', note: '4:5 · 1080×1350', w: 1080, h: 1350 },
  { id: 'cuadrado', label: 'Cuadrado (IG / Facebook)', note: '1:1 · 1080×1080', w: 1080, h: 1080 },
  { id: 'youtube', label: 'YouTube / Facebook', note: '16:9 · 1920×1080', w: 1920, h: 1080 }
];

const FONTS: Record<SubStyle['font'], { css: string; weight: number }> = {
  moderna: { css: '-apple-system, "Helvetica Neue", Arial, sans-serif', weight: 800 },
  editorial: { css: 'Georgia, "Times New Roman", serif', weight: 700 },
  impacto: { css: 'Impact, "Arial Black", sans-serif', weight: 400 },
  maquina: { css: '"Courier New", monospace', weight: 700 }
};
export const FONT_LABELS: Record<SubStyle['font'], string> = { moderna: 'Moderna', editorial: 'Editorial', impacto: 'Impacto', maquina: 'Máquina' };

export const PRESETS: { name: string; style: SubStyle }[] = [
  { name: 'Editorial', style: { font: 'editorial', size: 5.2, y: 76, color: '#ffffff', hl: '#ffffff', bgMode: 'pill', bgColor: '#14110e', bgOp: 0.78, outline: false, shadow: false, upper: false, effect: 'none' } },
  { name: 'Amarillo TikTok', style: { font: 'moderna', size: 6.2, y: 70, color: '#ffe14a', hl: '#ffffff', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: true, shadow: false, upper: false, effect: 'pop' } },
  { name: 'Rosa', style: { font: 'moderna', size: 5.4, y: 76, color: '#ffffff', hl: '#ffffff', bgMode: 'pill', bgColor: '#e6247c', bgOp: 0.92, outline: false, shadow: false, upper: false, effect: 'pop' } },
  { name: 'Karaoke', style: { font: 'impacto', size: 7, y: 68, color: '#ffffff', hl: '#ffe14a', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: true, shadow: false, upper: true, effect: 'karaoke' } },
  { name: 'Minimal', style: { font: 'moderna', size: 4.6, y: 82, color: '#ffffff', hl: '#ffffff', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: false, shadow: true, upper: false, effect: 'none' } }
];
export const DEFAULT_STYLE = PRESETS[0].style;

const KEY = 'dc_sub_style_v1';
export function loadStyle(): SubStyle {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_STYLE, ...(JSON.parse(raw) as Partial<SubStyle>) };
  } catch {
    /* sin almacenamiento: se usa el estilo por defecto */
  }
  return DEFAULT_STYLE;
}
export function saveStyle(s: SubStyle) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignorar */
  }
}

function rgba(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

type Word = { t: string; x: number; w: number; i: number };
type Line = { words: Word[]; width: number };

/** Dibuja el subtítulo de un segmento sobre el canvas, con el estilo elegido. */
export function drawCaption(g: CanvasRenderingContext2D, st: SubStyle, seg: Seg, t: number, W: number, H: number) {
  const base = Math.min(W, H);
  const fs = Math.round((base * st.size) / 100);
  const f = FONTS[st.font];
  g.font = `${f.weight} ${fs}px ${f.css}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const text = st.upper ? seg.text.toUpperCase() : seg.text;
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const space = g.measureText(' ').width;
  const maxW = W * 0.86;
  const lines: Line[] = [];
  let cur: Line = { words: [], width: 0 };
  words.forEach((w, i) => {
    const ww = g.measureText(w).width;
    const add = cur.words.length ? space : 0;
    if (cur.words.length && cur.width + add + ww > maxW) {
      lines.push(cur);
      cur = { words: [], width: 0 };
    }
    const x = cur.words.length ? cur.width + space : 0;
    cur.words.push({ t: w, x, w: ww, i });
    cur.width = x + ww;
  });
  lines.push(cur);

  const lh = fs * 1.32;
  const cy = (H * st.y) / 100;
  const top = cy - (lines.length * lh) / 2;
  const dur = Math.max(0.2, seg.end - seg.start);
  const progress = Math.min(1, Math.max(0, (t - seg.start) / dur));
  const active = Math.min(words.length - 1, Math.floor(progress * words.length));

  g.save();
  if (st.effect === 'pop') {
    const k = Math.min(1, Math.max(0, (t - seg.start) / 0.18));
    const sc = 0.72 + 0.28 * (1 - Math.pow(1 - k, 3));
    g.translate(W / 2, cy);
    g.scale(sc, sc);
    g.translate(-W / 2, -cy);
  }
  lines.forEach((ln, li) => {
    const y = top + (li + 0.5) * lh;
    const x0 = (W - ln.width) / 2;
    if (st.bgMode !== 'none' && st.bgOp > 0) {
      g.fillStyle = rgba(st.bgColor, st.bgOp);
      if (st.bgMode === 'pill') {
        const pad = fs * 0.42;
        g.beginPath();
        g.roundRect(x0 - pad, y - lh / 2 + fs * 0.06, ln.width + pad * 2, lh - fs * 0.12, fs * 0.38);
        g.fill();
      } else g.fillRect(0, y - lh / 2, W, lh);
    }
    ln.words.forEach((w) => {
      const x = x0 + w.x;
      g.lineJoin = 'round';
      if (st.outline) {
        g.lineWidth = fs * 0.2;
        g.strokeStyle = '#000';
        g.strokeText(w.t, x, y);
      }
      if (st.shadow && st.bgMode === 'none') {
        g.shadowColor = 'rgba(0,0,0,0.65)';
        g.shadowBlur = fs * 0.22;
        g.shadowOffsetY = fs * 0.06;
      }
      g.fillStyle = st.effect === 'karaoke' && w.i <= active ? st.hl : st.color;
      g.fillText(w.t, x, y);
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      g.shadowOffsetY = 0;
    });
  });
  g.restore();
}

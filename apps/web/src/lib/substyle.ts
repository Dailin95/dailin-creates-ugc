import type { Seg } from './segments';
import { autoTitle, drawTitle, loadTitleFonts } from './demo';

import { SALE } from './edicion';
export type FontKey = 'feed' | 'moderna' | 'editorial' | 'impacto' | 'maquina' | 'anton' | 'bebas' | 'oswald' | 'montserrat' | 'poppins' | 'playfair' | 'abril' | 'archivo' | 'pacifico' | 'dancing' | 'caveat' | 'marker' | 'bangers' | 'lobster' | 'fraunces' | 'dmsans' | 'spartan' | 'syne' | 'opensans' | 'roboto' | 'playfairt' | 'lato' | 'garamond' | 'inter' | 'barlow' | 'instrument' | 'dynapuff' | 'patrick' | 'intertight' | 'intertexto' | 'dmserif' | 'dmserifr';

export type SubStyle = {
  font: string; // clave de FONTS o 'custom:<id>' para una letra que subiste
  size: number; // % del lado corto del video
  x: number; // % del ancho (centro del texto)
  layer: 'front' | 'behind'; // delante o detrás de la persona
  y: number; // % de la altura (centro del texto)
  color: string;
  hl: string; // color de la palabra activa
  bgMode: 'none' | 'pill' | 'bar' | 'box';
  bgColor: string;
  bgOp: number; // 0 a 1
  outline: boolean;
  shadow: boolean;
  upper: boolean;
  effect: 'none' | 'pop' | 'karaoke' | 'fade' | 'type' | 'marker' | 'destacar' | 'rise' | 'blur' | 'scramble' | 'shine' | 'wave' | 'underline' | 'pila' | 'cine' | 'demo';
};

export type Format = { id: string; label: string; note: string; w: number; h: number };
export const FORMATS: Format[] = [
  { id: 'reels', label: 'Reels / TikTok / Shorts', note: '9:16 · 1080×1920', w: 1080, h: 1920 },
  { id: 'ig45', label: 'Instagram feed', note: '4:5 · 1080×1350', w: 1080, h: 1350 },
  { id: 'cuadrado', label: 'Cuadrado (IG / Facebook)', note: '1:1 · 1080×1080', w: 1080, h: 1080 },
  { id: 'youtube', label: 'YouTube / Facebook', note: '16:9 · 1920×1080', w: 1920, h: 1080 }
];

export const CUSTOM_FONTS: Record<string, { css: string; weight: number; label: string }> = {};

export function fontOf(key: string): { css: string; weight: number } {
  return (FONTS as Record<string, { css: string; weight: number }>)[key] ?? CUSTOM_FONTS[key] ?? FONTS.moderna;
}

/** Registra una letra subida (ttf, otf, woff) para usarla en canvas. */
export async function registerCustomFont(id: string, label: string, blob: Blob): Promise<void> {
  const key = `custom:${id}`;
  if (CUSTOM_FONTS[key]) return;
  const buf = await blob.arrayBuffer();
  const face = new FontFace(`dcfont${id}`, buf);
  await face.load();
  document.fonts.add(face);
  CUSTOM_FONTS[key] = { css: `dcfont${id}, sans-serif`, weight: 400, label };
}

export const FONTS: Record<FontKey, { css: string; weight: number }> = {
  moderna: { css: '-apple-system, "Helvetica Neue", Arial, sans-serif', weight: 800 },
  editorial: { css: 'Georgia, "Times New Roman", serif', weight: 700 },
  impacto: { css: 'Impact, "Arial Black", sans-serif', weight: 400 },
  maquina: { css: '"Courier New", monospace', weight: 700 },
  anton: { css: 'Anton, Impact, sans-serif', weight: 400 },
  bebas: { css: '"Bebas Neue", Impact, sans-serif', weight: 400 },
  oswald: { css: 'Oswald, "Arial Narrow", sans-serif', weight: 700 },
  montserrat: { css: 'Montserrat, "Helvetica Neue", sans-serif', weight: 800 },
  poppins: { css: 'Poppins, "Helvetica Neue", sans-serif', weight: 700 },
  playfair: { css: '"Playfair Display", Georgia, serif', weight: 700 },
  abril: { css: '"Abril Fatface", Georgia, serif', weight: 400 },
  archivo: { css: '"Archivo Black", "Arial Black", sans-serif', weight: 400 },
  pacifico: { css: 'Pacifico, cursive', weight: 400 },
  dancing: { css: '"Dancing Script", cursive', weight: 700 },
  caveat: { css: 'Caveat, cursive', weight: 700 },
  marker: { css: '"Permanent Marker", cursive', weight: 400 },
  bangers: { css: 'Bangers, Impact, sans-serif', weight: 400 },
  lobster: { css: 'Lobster, cursive', weight: 400 },
  fraunces: { css: 'Fraunces, Georgia, serif', weight: 500 },
  dmsans: { css: '"DM Sans", "Helvetica Neue", sans-serif', weight: 700 },
  spartan: { css: '"League Spartan", "Helvetica Neue", sans-serif', weight: 700 },
  syne: { css: 'Syne, "Arial Black", sans-serif', weight: 800 },
  opensans: { css: '"Open Sans", "Helvetica Neue", sans-serif', weight: 400 },
  roboto: { css: 'Roboto, "Helvetica Neue", sans-serif', weight: 400 },
  playfairt: { css: '"Playfair Display", Georgia, serif', weight: 400 },
  lato: { css: 'Lato, "Helvetica Neue", sans-serif', weight: 400 },
  garamond: { css: '"EB Garamond", "Times New Roman", serif', weight: 400 },
  inter: { css: 'Inter, "Helvetica Neue", sans-serif', weight: 400 },
  barlow: { css: '"Barlow Condensed", "Arial Narrow", Impact, sans-serif', weight: 900 },
  // Solo se carga la cursiva, así que siempre sale en cursiva.
  instrument: { css: '"Instrument Serif", Georgia, serif', weight: 400 },
  dynapuff: { css: 'DynaPuff, "Arial Rounded MT Bold", cursive', weight: 700 },
  patrick: { css: '"Patrick Hand", "Comic Sans MS", cursive', weight: 400 },
  intertight: { css: '"Inter Tight", "Helvetica Neue", sans-serif', weight: 700 },
  // Solo se carga la cursiva, como en Instrument Serif.
  dmserif: { css: '"DM Serif Display", "Playfair Display", Georgia, serif', weight: 400 },
  // La misma letra, derecha. Lleva otro nombre para no quitarle la cursiva a la de arriba.
  // Source Serif 4, solo cursiva: la letra de «Feed concept».
  feed: { css: '"Serif Feed", "DM Serif Display", Georgia, serif', weight: 500 },
  dmserifr: { css: '"DM Serif Recta", Georgia, serif', weight: 400 },
  intertexto: { css: '"Inter Tight", "Helvetica Neue", sans-serif', weight: 500 }
};
/** Las letras ordenadas por para qué sirven. */
export const FONT_GROUPS: { label: string; keys: FontKey[] }[] = [
  { label: 'Para títulos', keys: [...(SALE ? [] : ['feed' as const]), 'dmserifr', 'dmserif', 'intertight', 'barlow', 'instrument', 'montserrat', 'bebas', 'oswald', 'spartan', 'syne', 'poppins', 'fraunces', 'playfair', 'anton', 'archivo', 'abril', 'moderna', 'impacto', 'bangers', 'editorial', 'dynapuff'] },
  { label: 'Para textos', keys: ['intertexto', 'opensans', 'roboto', 'playfairt', 'lato', 'garamond', 'inter', 'dmsans', 'maquina'] },
  { label: 'A mano', keys: ['patrick', 'caveat', 'dancing', 'pacifico', 'marker', 'lobster'] }
];
/** Título + texto que combinan bien. */
export const FONT_PAIRS: { label: string; title: FontKey; body: FontKey }[] = [
  ...(SALE ? [] : [{ label: 'Feed concept', title: 'feed' as const, body: 'intertexto' as const }]),
  { label: 'Limpio', title: 'dmserifr', body: 'intertexto' },
  { label: 'Food truck', title: 'barlow', body: 'dmsans' },
  { label: 'Recortes', title: 'dynapuff', body: 'patrick' },
  { label: 'Educativo', title: 'montserrat', body: 'opensans' },
  { label: 'Impactante', title: 'bebas', body: 'inter' },
  { label: 'Elegante', title: 'oswald', body: 'playfairt' }
];

/** Pide al navegador las letras de Google para que el canvas no dibuje con una de respaldo. */
export function preloadFonts(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return Promise.all(
    (Object.values(FONTS) as { css: string; weight: number }[]).map((f) => document.fonts.load(`${f.weight} 40px ${f.css}`).catch(() => []))
  );
}
if (typeof document !== 'undefined') void preloadFonts();
if (typeof document !== 'undefined') void Promise.resolve().then(loadTitleFonts);
export const FONT_LABELS: Record<FontKey, string> = {
  intertight: 'Inter Tight (marcador)', dmserif: 'DM Serif (cursiva fuerte)', feed: 'Serif cursiva (tu título)', dmserifr: 'DM Serif (derecha)', intertexto: 'Inter Tight (texto)', dynapuff: 'DynaPuff (gordita)', patrick: 'Patrick (letra de cuaderno)', barlow: 'Barlow (truck)', instrument: 'Instrument (cursiva fina)',
  moderna: 'Moderna', editorial: 'Editorial', impacto: 'Impacto', maquina: 'Máquina', anton: 'Anton (fuerte)', bebas: 'Bebas (alta y fina)', oswald: 'Oswald', montserrat: 'Montserrat', poppins: 'Poppins', playfair: 'Playfair (elegante)', abril: 'Abril (revista)', archivo: 'Archivo Black', pacifico: 'Pacifico (cursiva)', dancing: 'Dancing (manuscrita)', caveat: 'Caveat (a mano)', marker: 'Marcador', bangers: 'Bangers (cómic)', lobster: 'Lobster', fraunces: 'Fraunces (mi marca)', dmsans: 'DM Sans (mi marca)', spartan: 'League Spartan', syne: 'Syne', opensans: 'Open Sans', roboto: 'Roboto', playfairt: 'Playfair (texto)', lato: 'Lato', garamond: 'Garamond', inter: 'Inter'
};

type PresetBase = Omit<SubStyle, 'x' | 'layer'>;
const RAW_PRESETS: { name: string; style: PresetBase }[] = [
  { name: 'Editorial', style: { font: 'editorial', size: 5.2, y: 76, color: '#ffffff', hl: '#ffffff', bgMode: 'pill', bgColor: '#14110e', bgOp: 0.78, outline: false, shadow: false, upper: false, effect: 'none' } },
  { name: 'Amarillo TikTok', style: { font: 'moderna', size: 6.2, y: 70, color: '#ffe14a', hl: '#ffffff', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: true, shadow: false, upper: false, effect: 'pop' } },
  { name: 'Rosa', style: { font: 'moderna', size: 5.4, y: 76, color: '#ffffff', hl: '#ffffff', bgMode: 'pill', bgColor: '#e6247c', bgOp: 0.92, outline: false, shadow: false, upper: false, effect: 'pop' } },
  { name: 'Karaoke', style: { font: 'impacto', size: 7, y: 68, color: '#ffffff', hl: '#ffe14a', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: true, shadow: false, upper: true, effect: 'karaoke' } },
  { name: 'Minimal', style: { font: 'moderna', size: 4.6, y: 82, color: '#ffffff', hl: '#ffffff', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: false, shadow: true, upper: false, effect: 'none' } },
  { name: 'Creadora', style: { font: 'poppins', size: 5.4, y: 21, color: '#ffffff', hl: '#C9F2B4', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: false, shadow: true, upper: false, effect: 'pila' } },
  { name: 'Cine', style: { font: 'intertight', size: 5.2, y: 68, color: '#ffffff', hl: '#FFC2DA', bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: false, shadow: true, upper: false, effect: 'cine' } }
];
export const PRESETS: { name: string; style: SubStyle }[] = RAW_PRESETS.map((p) => ({ name: p.name, style: { ...p.style, x: 50, layer: 'front' as const } }));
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

/** De la mitad para abajo Instagram pone sus botones desde los 950 px: en vertical los renglones terminan antes. */
function capWidth(st: SubStyle, W: number, H: number, usual: number): number {
  const x = st.x / 100;
  if (H / W < 1.5 || st.y < 48 || x > 0.6) return W * usual;
  return W * Math.min(usual, 2 * (950 / 1080 - x) - (st.size / 100) * 0.9);
}

/** Dibuja el subtítulo de un segmento sobre el canvas, con el estilo elegido. */
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+';
const easeOut3 = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
/** Los números cuentan desde cero al aparecer (Headline with a counter). */
function countUp(word: string, since: number): string {
  const m = /^(\D*?)(\d+(?:[.,]\d+)?)(\D*)$/.exec(word);
  if (!m || since >= 0.6) return word;
  const n = Number(m[2].replace(',', '.'));
  if (!Number.isFinite(n) || n < 2) return word;
  const v = n * easeOut3(since / 0.6);
  const dec = (m[2].split(/[.,]/)[1] ?? '').length;
  return `${m[1]}${dec ? v.toFixed(dec) : Math.round(v)}${m[3]}`;
}

export function drawCaption(g: CanvasRenderingContext2D, st: SubStyle, seg: Seg, t: number, W: number, H: number, hold = HOLD) {
  if (st.effect === 'demo') return drawTitle(g, st, seg.title ?? autoTitle(seg.text), t - seg.start, seg.end - seg.start, W, H);
  if (st.effect === 'pila') return drawStack(g, st, seg, t, W, H, hold);
  if (st.effect === 'cine') return drawCine(g, st, seg, t, W, H, hold);
  if (st.effect === 'destacar') return drawKeyCaption(g, st, seg, t, W, H, hold);
  const base = Math.min(W, H);
  const fs = Math.round((base * st.size) / 100);
  const f = fontOf(st.font);
  g.font = `${f.weight} ${fs}px ${f.css}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const text = st.upper ? seg.text.toUpperCase() : seg.text;
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const space = g.measureText(' ').width;
  const maxW = capWidth(st, W, H, 0.86);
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
  // Renglones parejos: que no quede una palabra sola abajo.
  if (lines.length > 1) {
    const fit = (max: number): Line[] | null => {
      const out: Line[] = [{ words: [], width: 0 }];
      for (const w of lines.flatMap((l) => l.words)) {
        let l = out[out.length - 1];
        if (l.words.length && l.width + space + w.w > max) out.push((l = { words: [], width: 0 }));
        const x = l.words.length ? l.width + space : 0;
        l.words.push({ ...w, x });
        l.width = x + w.w;
      }
      return out.length === lines.length ? out : null;
    };
    for (let max = Math.max(...lines.map((l) => l.width)); max > 0; max -= fs * 0.25) {
      const next = fit(max);
      if (!next) break;
      lines.splice(0, lines.length, ...next);
    }
  }

  const lh = fs * 1.32;
  const cy = (H * st.y) / 100;
  const cx = (W * st.x) / 100;
  const top = cy - (lines.length * lh) / 2;
  const dur = Math.max(0.2, seg.end - seg.start);
  const progress = Math.min(1, Math.max(0, (t - seg.start) / dur));
  const active = Math.min(words.length - 1, Math.floor(progress * words.length));
  const fadeK = st.effect === 'fade' ? Math.min(1, Math.max(0, (t - seg.start) / 0.3)) : 1;

  const wordAt = (i: number) => seg.start + Math.min(i * 0.07, dur * 0.5);
  const enters = st.effect === 'rise' || st.effect === 'blur' || st.effect === 'scramble';
  g.save();
  g.globalAlpha = fadeK;
  // Sin caja, una sombra ancha y suave detrás separa el texto de una imagen cargada.
  if (enters && st.shadow && st.bgMode === 'none' && st.layer === 'front') {
    const h = lines.length * lh + fs * 6;
    const a = 0.42 * easeOut3((t - seg.start) / 0.35) * Math.min(1, Math.max(0, (seg.end - t) / 0.2));
    const s = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    [[0, 0], [0.2, 0.3], [0.38, 0.88], [0.5, 1], [0.62, 0.88], [0.8, 0.3], [1, 0]].forEach(([p, k]) => s.addColorStop(p, `rgba(0,0,0,${(a * k).toFixed(3)})`));
    g.fillStyle = s;
    g.fillRect(0, cy - h / 2, W, h);
  }
  if (st.effect === 'pop') {
    const k = Math.min(1, Math.max(0, (t - seg.start) / 0.18));
    const sc = 0.72 + 0.28 * (1 - Math.pow(1 - k, 3));
    g.translate(cx, cy);
    g.scale(sc, sc);
    g.translate(-cx, -cy);
  }
  lines.forEach((ln, li) => {
    const y = top + (li + 0.5) * lh;
    const x0 = cx - ln.width / 2;
    if (st.bgMode !== 'none' && st.bgOp > 0) {
      // La caja entra con su primera palabra: nunca se ve vacía.
      g.fillStyle = rgba(st.bgColor, st.bgOp * (enters ? easeOut3((t - wordAt(ln.words[0].i)) / 0.25) : 1));
      if (st.bgMode === 'pill') {
        const pad = fs * 0.42;
        g.beginPath();
        g.roundRect(x0 - pad, y - lh / 2 + fs * 0.06, ln.width + pad * 2, lh - fs * 0.12, fs * 0.38);
        g.fill();
      } else if (st.bgMode === 'box') {
        const pad = fs * 0.3;
        g.fillRect(x0 - pad, y - lh / 2 + fs * 0.06, ln.width + pad * 2, lh - fs * 0.12);
      } else g.fillRect(0, y - lh / 2, W, lh);
    }
    // Brillo que cruza la línea (Text shine sweep).
    let shine: CanvasGradient | null = null;
    if (st.effect === 'shine') {
      const p = (((t - seg.start) * 0.9) % 1.4) - 0.2;
      shine = g.createLinearGradient(x0, 0, x0 + Math.max(1, ln.width), 0);
      const c = (v: number) => Math.min(1, Math.max(0, v));
      shine.addColorStop(0, st.color);
      shine.addColorStop(c(p - 0.12), st.color);
      shine.addColorStop(c(p), '#ffffff');
      shine.addColorStop(c(p + 0.12), st.color);
      shine.addColorStop(1, st.color);
    }
    ln.words.forEach((w) => {
      if (st.effect === 'type' && w.i > active) return;
      // Entrada palabra por palabra (Split chars rise, Blur in, Scramble decode).
      const lt = t - wordAt(w.i);
      if (enters && lt < 0) return;
      let txt = countUp(w.t, t - seg.start);
      let dy = 0;
      g.save();
      if (st.effect === 'rise') {
        const e = easeOut3(lt / 0.35);
        dy = (1 - e) * fs * 0.6;
        g.globalAlpha *= e;
      } else if (st.effect === 'blur') {
        const e = easeOut3(lt / 0.4);
        g.globalAlpha *= e;
        if ('filter' in g) g.filter = `blur(${((1 - e) * fs * 0.22).toFixed(1)}px)`;
      } else if (st.effect === 'scramble' && lt < 0.45) {
        const done = Math.floor((txt.length * lt) / 0.45);
        const f = Math.floor(t * 24);
        txt = [...txt].map((ch, k) => (k < done || /\s/.test(ch) ? ch : GLYPHS[(f * 7 + k * 13 + w.i * 5) % GLYPHS.length])).join('');
      } else if (st.effect === 'wave') {
        dy = Math.sin(t * 5 + w.i * 0.8) * fs * 0.09;
      }
      const x = x0 + w.x;
      g.lineJoin = 'round';
      const marked = st.effect === 'marker' && w.i === active;
      if (marked) {
        g.fillStyle = st.hl;
        g.beginPath();
        g.roundRect(x - fs * 0.16, y - lh / 2 + fs * 0.1, w.w + fs * 0.32, lh - fs * 0.2, fs * 0.22);
        g.fill();
      }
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
      g.fillStyle = marked ? '#111111' : st.effect === 'karaoke' && w.i <= active ? st.hl : shine ?? st.color;
      g.fillText(txt, x, y + dy);
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      g.shadowOffsetY = 0;
      // Subrayado que se dibuja bajo la palabra que suena (Underline draw).
      if (st.effect === 'underline' && w.i <= active) {
        const wd = dur / words.length;
        const u = w.i < active ? 1 : easeOut3((t - seg.start - w.i * wd) / Math.min(0.3, wd));
        g.strokeStyle = st.hl === st.color ? '#FF3E8A' : st.hl;
        g.lineWidth = fs * 0.12;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, y + fs * 0.62);
        g.lineTo(x + w.w * u, y + fs * 0.62);
        g.stroke();
      }
      g.restore();
    });
  });
  g.restore();
}

// ── «Destacar palabras clave» ─────────────────────────────────────────────
// Pocas palabras a la vez (como en TikTok), la palabra que suena crece, y la palabra clave de cada
// grupo sale más grande, en el color de acento, con marcador y rebote.
const STOP = new Set('a al algo ante así como con cual cuando de del desde donde el ella ellas ellos en era es esa ese eso esta este esto estoy fue ha hay la las le les lo los me mi mis muy no nos o para pero por que qué se si sí sin sobre son su sus también te ti tu tus un una uno unos y ya yo the a an and or but of to in on for with is are was i you it this that my your so just'.split(' '));
const STRONG = new Set('nunca siempre gratis nadie todo nada secreto secretos error errores real verdad mejor peor primera primer solo único única increíble rápido fácil dinero marcas cero miles cambió cambio paso pasos truco trucos nuevo nueva never always free secret mistake best worst first only easy fast money real truth'.split(' '));
const bare = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]/g, '');

export function keyScore(w: string): number {
  const b = bare(w);
  if (!b || STOP.has(b)) return 0;
  if (/\d/.test(b)) return 4;
  if (STRONG.has(b)) return 3;
  if (/^[A-ZÁÉÍÓÚÑ]{3,}$/.test(w.replace(/[^\p{L}]/gu, ''))) return 3;
  return b.length >= 7 ? 2 : b.length >= 5 ? 1 : 0;
}

/** Grupos de hasta 3 palabras; se corta antes en comas y puntos. */
export function wordGroups(words: string[]): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  words.forEach((w, i) => {
    cur.push(i);
    if (cur.length >= 3 || /[.,;:!?…]$/.test(w)) {
      out.push(cur);
      cur = [];
    }
  });
  if (cur.length) out.push(cur);
  return out;
}

/** Ritmo de los subtítulos: segundos mínimos que se queda en pantalla cada grupo de palabras. */
export const HOLD = 1.6;
export const PACES: { hold: number; label: string }[] = [
  { hold: 2.3, label: 'Muy tranquilo' },
  { hold: HOLD, label: 'Tranquilo' },
  { hold: 1, label: 'Normal' },
  { hold: 0.4, label: 'Rápido' }
];

/** Une los grupos que pasarían volando hasta que cada uno dure `hold` segundos (máximo 7 palabras juntas). */
export function pacedGroups(words: string[], at: number[], end: number, hold: number): number[][] {
  const gs = wordGroups(words);
  const len = (i: number) => (i + 1 < gs.length ? at[gs[i + 1][0]] : end) - at[gs[i][0]];
  const stuck = new Set<number>();
  for (;;) {
    let i = -1;
    for (let k = 0; k < gs.length; k++) if (!stuck.has(gs[k][0]) && len(k) < hold && (i < 0 || len(k) < len(i))) i = k;
    if (i < 0) return gs;
    const fits = [i - 1, i + 1].filter((j) => j >= 0 && j < gs.length && gs[i].length + gs[j].length <= 7).sort((a, b) => len(a) - len(b));
    if (!fits.length) {
      stuck.add(gs[i][0]);
      continue;
    }
    const a = Math.min(i, fits[0]);
    gs.splice(a, 2, [...gs[a], ...gs[a + 1]]);
  }
}

function drawKeyCaption(g: CanvasRenderingContext2D, st: SubStyle, seg: Seg, t: number, W: number, H: number, hold: number) {
  const words = seg.text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  // Tiempo de cada palabra según su largo (las largas duran más al decirlas).
  const weight = words.map((w) => w.length + 2);
  const sum = weight.reduce((a, b) => a + b, 0);
  const dur = Math.max(0.2, seg.end - seg.start);
  const at: number[] = [];
  let acc = 0;
  for (const w of weight) {
    at.push(seg.start + (dur * acc) / sum);
    acc += w;
  }
  let active = 0;
  while (active < words.length - 1 && t >= at[active + 1]) active++;
  const groups = pacedGroups(words, at, seg.start + dur, hold);
  const grp = groups.find((gr) => gr.includes(active)) ?? groups[0];
  // Una palabra clave por grupo (la de más peso), si tiene peso.
  const best = grp.reduce((b, i) => (keyScore(words[i]) > keyScore(words[b]) ? i : b), grp[0]);
  const key = keyScore(words[best]) >= 2 ? best : -1;

  // Con más palabras juntas, la letra baja un poco para que no tape la imagen.
  const base = (Math.min(W, H) * Math.max(st.size, 7.2) * (grp.length > 5 ? 0.84 : grp.length > 3 ? 0.92 : 1)) / 100;
  const f = fontOf(st.font);
  const font = (n: number) => `${f.weight} ${Math.round(n)}px ${f.css}`;
  const items = grp.map((i) => {
    const txt = i === key || st.upper ? words[i].toUpperCase() : words[i];
    const size = i === key ? base * 1.42 : base;
    g.font = font(size);
    return { i, txt, size, w: g.measureText(txt).width };
  });
  const space = base * 0.32;
  const maxW = capWidth(st, W, H, 0.84);
  const lines: { list: typeof items; width: number; h: number }[] = [];
  let cur = { list: [] as typeof items, width: 0, h: 0 };
  for (const it of items) {
    const add = cur.list.length ? space : 0;
    if (cur.list.length && cur.width + add + it.w > maxW) {
      lines.push(cur);
      cur = { list: [], width: 0, h: 0 };
    }
    cur.width += (cur.list.length ? space : 0) + it.w;
    cur.h = Math.max(cur.h, it.size * 1.18);
    cur.list.push(it);
  }
  lines.push(cur);

  const total = lines.reduce((a, l) => a + l.h, 0);
  const cx = (W * st.x) / 100;
  let y = (H * st.y) / 100 - total / 2;
  const enter = easeBack(Math.min(1, (t - at[grp[0]]) / 0.16));
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const ln of lines) {
    const cy = y + ln.h / 2;
    let x = cx - ln.width / 2;
    for (const it of ln.list) {
      const said = t >= at[it.i];
      const isKey = it.i === key;
      const since = t - at[it.i];
      // La palabra clave rebota al sonar; la palabra activa crece un poco.
      let k = 0.82 + 0.18 * enter;
      if (isKey) k *= said ? 1 + 0.22 * Math.max(0, 1 - since / 0.22) * Math.sin(Math.min(1, since / 0.22) * Math.PI) + (since < 0 ? -0.08 : 0) : 0.9;
      else if (it.i === active) k *= 1.08;
      const wx = x + it.w / 2;
      g.save();
      g.translate(wx, cy);
      if (isKey) g.rotate((-2.5 * Math.PI) / 180);
      g.scale(k, k);
      g.font = font(it.size);
      if (isKey && said) {
        g.fillStyle = st.hl && st.hl.toLowerCase() !== '#ffffff' ? st.hl : '#FFE14A';
        g.beginPath();
        g.roundRect(-it.w / 2 - it.size * 0.14, -it.size * 0.52, it.w + it.size * 0.28, it.size * 1.04, it.size * 0.18);
        g.fill();
      }
      g.globalAlpha = said || it.i <= active ? 1 : 0.55;
      g.lineWidth = it.size * 0.16;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      if (!(isKey && said)) g.strokeText(it.txt, -it.w / 2, 0);
      g.shadowColor = 'rgba(0,0,0,0.45)';
      g.shadowBlur = it.size * 0.18;
      g.shadowOffsetY = it.size * 0.05;
      g.fillStyle = isKey && said ? '#111111' : it.i === active ? (st.color.toLowerCase() === '#ffffff' ? '#FFFFFF' : st.color) : st.color;
      g.fillText(it.txt, -it.w / 2, 0);
      g.restore();
      x += it.w + space;
    }
    y += ln.h;
  }
  g.restore();
}

/** «Creadora»: palabras chicas arriba y la palabra importante enorme debajo, que entra letra por letra desde borroso. */
function drawStack(g: CanvasRenderingContext2D, st: SubStyle, seg: Seg, t: number, W: number, H: number, hold: number) {
  const words = seg.text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const dur = Math.max(0.2, seg.end - seg.start);
  const sum = words.reduce((a, w) => a + w.length + 2, 0);
  let acc = 0;
  const at = words.map((w) => {
    const x = seg.start + (dur * acc) / sum;
    acc += w.length + 2;
    return x;
  });
  const groups = pacedGroups(words, at, seg.start + dur, hold);
  let gi = 0;
  while (gi < groups.length - 1 && t >= at[groups[gi + 1][0]]) gi++;
  const grp = groups[gi];
  const key = grp.reduce((b, i) => (keyScore(words[i]) >= keyScore(words[b]) ? i : b), grp[0]);
  const tidy = (i: number) => words[i].replace(/[.,;:]+$/, '');
  const rows: { ids: number[]; big: boolean }[] = [
    { ids: grp.filter((i) => i < key), big: false },
    { ids: [key], big: true },
    { ids: grp.filter((i) => i > key), big: false }
  ].filter((r) => r.ids.length);
  const S = Math.min(W, H);
  const f = fontOf(st.font);
  const accent = gi % 2 === 1;
  const face = (n: number, big: boolean) => `${big && accent ? 'italic ' : ''}${f.weight} ${Math.round(n)}px ${f.css}`;
  const lay = rows.map((r) => {
    const txt = r.ids.map(tidy).join(' ');
    let fs = (S * st.size * (r.big ? 2.5 : 1)) / 100;
    g.font = face(fs, r.big);
    const w = g.measureText(txt).width;
    if (w > W * 0.86) fs *= (W * 0.86) / w;
    return { ...r, txt, fs };
  });
  const total = lay.reduce((a, r) => a + r.fs * (r.big ? 1.02 : 1.3), 0);
  let y = (H * st.y) / 100 - total / 2;
  const cx = (W * st.x) / 100;
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  if (st.shadow) {
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = S * 0.02;
    g.shadowOffsetY = S * 0.004;
  }
  for (const r of lay) {
    const h = r.fs * (r.big ? 1.02 : 1.3);
    g.font = face(r.fs, r.big);
    const spacing = r.big ? -r.fs * 0.03 : 0;
    const letters = [...r.txt];
    const full = g.measureText(r.txt).width + spacing * (letters.length - 1);
    let x = cx - full / 2;
    // Cada letra entra cuando toca su palabra.
    let word = 0;
    let inWord = 0;
    letters.forEach((ch, k) => {
      const w = g.measureText(letters.slice(0, k + 1).join('')).width - g.measureText(letters.slice(0, k).join('')).width;
      const e = easeOut3((t - at[r.ids[Math.min(word, r.ids.length - 1)]] - inWord * 0.022) / 0.24);
      if (e > 0) {
        g.save();
        g.globalAlpha = e;
        g.fillStyle = r.big && accent ? st.hl : st.color;
        if (e < 1) {
          // Desenfoque hecho con copias suaves: funciona igual en iPhone.
          const d = (1 - e) * r.fs * 0.09;
          g.globalAlpha = e * 0.35;
          for (const s of [-1, 1]) g.fillText(ch, x + s * d, y + h / 2 + (1 - e) * r.fs * 0.12);
          g.globalAlpha = e;
        }
        g.fillText(ch, x, y + h / 2 + (1 - e) * r.fs * 0.12);
        g.restore();
      }
      x += w + spacing;
      if (ch === ' ') {
        word++;
        inWord = 0;
      } else inWord++;
    });
    y += h;
  }
  g.restore();
}

/** «Cine»: palabras chicas en mayúsculas espaciadas y la importante gigante en cursiva, cada una enfocándose al decirla. */
function drawCine(g: CanvasRenderingContext2D, st: SubStyle, seg: Seg, t: number, W: number, H: number, hold: number) {
  const words = seg.text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const dur = Math.max(0.2, seg.end - seg.start);
  const sum = words.reduce((a, w) => a + w.length + 2, 0);
  let acc = 0;
  const at = words.map((w) => {
    const x = seg.start + (dur * acc) / sum;
    acc += w.length + 2;
    return x;
  });
  const groups = pacedGroups(words, at, seg.start + dur, hold);
  let gi = 0;
  while (gi < groups.length - 1 && t >= at[groups[gi + 1][0]] - 0.05) gi++;
  const grp = groups[gi];
  const end = gi < groups.length - 1 ? at[groups[gi + 1][0]] - 0.05 : seg.start + dur;
  const best = grp.reduce((b, i) => (keyScore(words[i]) >= keyScore(words[b]) ? i : b), grp[0]);
  // Sin una palabra con peso no se agranda ninguna: así las grandes se notan.
  const key = keyScore(words[best]) >= 1 ? best : -1;
  const tidy = (w: string) => w.replace(/[.,;:…]+$/, '');
  const S = Math.min(W, H);
  const f = fontOf(st.font);
  const it = fontOf('instrument');
  const maxW = capWidth(st, W, H, 0.86);
  const small = (S * st.size * (key < 0 ? 1.15 : 0.82)) / 100;
  const track = small * 0.09;
  const wide = (s: string) => g.measureText(s).width + track * Math.max(0, [...s].length - 1);
  type Row = { ids: number[]; big: boolean; fs: number; w: number };
  const rows: Row[] = [];
  const say = (i: number) => (i === key ? tidy(words[i]) : tidy(words[i]).toUpperCase());
  const face = (r: { big: boolean; fs: number }) => (r.big ? `${it.weight} ${Math.round(r.fs)}px ${it.css}` : `${f.weight} ${Math.round(r.fs)}px ${f.css}`);
  const gap = small * 0.42;
  const lay = (ids: number[]) => {
    g.font = face({ big: false, fs: small });
    let row: Row | null = null;
    for (const i of ids) {
      const w = wide(say(i));
      if (!row || row.w + gap + w > maxW) rows.push((row = { ids: [i], big: false, fs: small, w }));
      else { row.ids.push(i); row.w += gap + w; }
    }
  };
  lay(grp.filter((i) => key < 0 || i < key));
  if (key >= 0) {
    let fs = (S * st.size * 3.7) / 100;
    g.font = face({ big: true, fs });
    const w = g.measureText(say(key)).width;
    if (w > maxW) fs *= maxW / w;
    rows.push({ ids: [key], big: true, fs, w: Math.min(w, maxW) });
    lay(grp.filter((i) => i > key));
  }
  const tall = (r: Row) => r.fs * (r.big ? 0.98 : 1.42);
  const total = rows.reduce((a, r) => a + tall(r), 0);
  // El caption de Instagram empieza en el 80 %: el bloque nunca llega ahí.
  const cy = H / W > 1.5 ? Math.min((H * st.y) / 100, H * 0.785 - total / 2) : (H * st.y) / 100;
  const cx = (W * st.x) / 100;
  const out = Math.min(1, Math.max(0, (end - t) / 0.2));
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  if (st.shadow && st.layer === 'front') {
    const h = total + S * 0.34;
    const a = 0.5 * easeOut3((t - seg.start) / 0.3) * (gi === groups.length - 1 ? out : 1);
    const v = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    [[0, 0], [0.25, 0.6], [0.5, 1], [0.75, 0.6], [1, 0]].forEach(([p, k]) => v.addColorStop(p, `rgba(0,0,0,${(a * k).toFixed(3)})`));
    g.fillStyle = v;
    g.fillRect(0, cy - h / 2, W, h);
  }
  let y = cy - total / 2;
  for (const r of rows) {
    const mid = y + tall(r) / 2;
    let x = cx - r.w / 2;
    g.font = face(r);
    for (const i of r.ids) {
      const txt = say(i);
      const w = r.big ? r.w : wide(txt);
      const e = easeOut3((t - at[i] + 0.05) / 0.16) * out;
      if (e > 0) {
        g.fillStyle = r.big ? st.hl : st.color;
        const put = (dx: number, dy: number, k: number) => {
          g.globalAlpha = k;
          if (r.big) return g.fillText(txt, x + dx, mid + dy);
          let q = x + dx;
          for (const ch of txt) { g.fillText(ch, q, mid + dy); q += g.measureText(ch).width + track; }
        };
        // Desenfoque hecho con copias suaves: Safari no tiene `filter` en canvas.
        if (e < 1) {
          const d = (1 - e) * r.fs * (r.big ? 0.07 : 0.16);
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(dx * d, dy * d, e * 0.24);
        }
        if (st.shadow) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = S * 0.018; }
        put(0, 0, e * e);
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
      }
      x += w + gap;
    }
    y += tall(r);
  }
  g.restore();
}

function easeBack(x: number) {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
}

/**
 * Gráficos animados para tus videos: los efectos de la Motion Library de BrewedOps que ya usas en el portafolio y en el Centro,
 * con tu texto, tus letras y tus colores. Código propio en canvas: dependen solo del segundo, así que la vista previa
 * y el video exportado salen iguales. Se dibujan centrados en (0,0) y ocupan `w` de ancho.
 */
import type { Brand } from './design';
import { fontOf } from './substyle';

export type Gfx = 'pasos' | 'red' | 'tablero' | 'menu' | 'feed' | 'boton' | 'orbita' | 'cinta';
export const GFX: { id: Gfx; label: string; hint: string; text: string; help: string; secs: number; w: number }[] = [
  { id: 'pasos', label: 'Pasos que se completan', hint: 'Tutoriales y procesos', text: 'Idea\nGuion\nGrabar\nPublicar', help: 'Un paso por línea, hasta 5.', secs: 5, w: 74 },
  { id: 'red', label: 'Red que se conecta', hint: 'Todo sale de una idea', text: '1 video\nReel\nHistorias\nCarrusel\nPost', help: 'La primera línea va en el centro. Las demás, alrededor (hasta 6).', secs: 5, w: 84 },
  { id: 'tablero', label: 'Tarjeta que avanza', hint: 'De pendiente a hecho', text: 'Mi video\nPor hacer\nHaciendo\nHecho', help: 'La primera línea es la tarjeta. Las otras tres, las columnas.', secs: 5, w: 88 },
  { id: 'menu', label: 'Lista con pestaña', hint: '«3 errores», «5 apps»', text: 'Mis favoritos\nPrimero\nSegundo\nTercero', help: 'La primera línea es el título. Las demás, los puntos (hasta 5).', secs: 5, w: 70 },
  { id: 'feed', label: 'Teléfono con tu post', hint: 'Jala, carga y aparece', text: 'Mi perfil\nVideo nuevo', help: 'Título de la app y nombre del post. Ponle tu foto abajo.', secs: 5, w: 52 },
  { id: 'boton', label: 'Botón que se toca', hint: 'Para el cierre', text: 'Link en mi bio', help: 'El texto del botón.', secs: 3, w: 62 },
  { id: 'orbita', label: 'Íconos en órbita', hint: 'Presentar un tema', text: 'UGC', help: 'La primera línea va en el centro. Si escribes más (palabras cortas o emojis), giran en lugar de los íconos.', secs: 5, w: 88 },
  { id: 'cinta', label: 'Cinta de palabras', hint: 'Temas o marcas de tu video', text: 'Skincare\nTech\nLifestyle', help: 'Una palabra por línea.', secs: 5, w: 100 }
];
export const gfxOf = (k?: Gfx) => GFX.find((x) => x.id === k) ?? GFX[0];
export type GfxImg = { src: CanvasImageSource; w: number; h: number } | null;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const io = (x: number) => { const p = clamp(x); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
const out = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x: number) => { const p = clamp(x); return p === 0 ? 0 : 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2); };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
const mix = (a: string, b: string, t: number) => { const [x, y] = [rgb(a), rgb(b)]; return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
const isDark = (h: string) => { const [r, g, b] = rgb(h); return r * 0.3 + g * 0.59 + b * 0.11 < 140; };
const on = (h: string) => (isDark(h) ? '#FFFFFF' : '#17131C');

type G = CanvasRenderingContext2D;
type Pal = { ink: string; accent: string; onA: string; title: string; body: string; W: number };
/** Letra que cabe: baja de tamaño hasta entrar en `max`. */
function type(g: G, font: string, size: number, text: string, max: number): number {
  const f = fontOf(font);
  g.font = `${f.weight} ${size}px ${f.css}`;
  const w = g.measureText(text).width;
  const s = w > max ? (size * max) / w : size;
  if (s !== size) g.font = `${f.weight} ${s}px ${f.css}`;
  return s;
}
function put(g: G, font: string, size: number, text: string, x: number, y: number, max: number, color: string, align: CanvasTextAlign = 'center') {
  type(g, font, size, text, max);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(text, x, y + size * 0.03);
}
function box(g: G, x: number, y: number, w: number, h: number, r: number, color: string, shadow = 0) {
  g.save();
  if (shadow) {
    const m = g.getTransform();
    const k = Math.hypot(m.a, m.b) || 1;
    g.shadowColor = 'rgba(0,0,0,.32)';
    g.shadowBlur = shadow * k;
    g.shadowOffsetY = shadow * 0.35 * k;
  }
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  g.restore();
}
function disc(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  g.fill();
}
/** Palomita que se dibuja sola. */
function check(g: G, x: number, y: number, s: number, p: number, color: string, lw: number) {
  if (p <= 0) return;
  const pts = [[-0.5, 0.02], [-0.12, 0.4], [0.52, -0.38]].map(([a, b]) => [x + a * s, y + b * s]);
  const [p1, p2] = [clamp(p / 0.4), clamp((p - 0.4) / 0.6)];
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  g.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * p1, pts[0][1] + (pts[1][1] - pts[0][1]) * p1);
  if (p2 > 0) g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * p2, pts[1][1] + (pts[2][1] - pts[1][1]) * p2);
  g.stroke();
}
function cover(g: G, im: NonNullable<GfxImg>, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / im.w, h / im.h);
  const [cw, ch] = [w / k, h / k];
  g.imageSmoothingQuality = 'high';
  g.drawImage(im.src, (im.w - cw) / 2, (im.h - ch) / 2, cw, ch, x, y, w, h);
}

/** Pasos: cada uno se marca solo y la línea baja hasta el siguiente. */
function pasos(g: G, l: string[], t: number, dur: number, c: Pal) {
  const s = l.slice(0, 5);
  const u = c.W / 100;
  const row = 21 * u;
  const h = s.length * row + 13 * u;
  box(g, -50 * u, -h / 2, 100 * u, h, 8 * u, '#FFFFFF', 5 * u);
  const each = Math.min(1.1, Math.max(0.35, (dur - 1.4) / s.length));
  const y = (i: number) => -h / 2 + 6.5 * u + row * (i + 0.5);
  const at = (i: number) => 0.5 + i * each;
  s.forEach((x, i) => {
    if (i < s.length - 1) {
      g.lineWidth = 1.8 * u;
      g.lineCap = 'butt';
      const line = (p: number, col: string) => { g.strokeStyle = col; g.beginPath(); g.moveTo(-36 * u, y(i)); g.lineTo(-36 * u, y(i) + row * p); g.stroke(); };
      line(1, '#E6E3EA');
      line(io((t - at(i) - 0.15) / Math.max(0.2, each - 0.15)), c.accent);
    }
    const p = clamp((t - at(i)) / 0.4);
    const now = t >= at(i - 1) + 0.2 && p <= 0;
    disc(g, -36 * u, y(i), 6.6 * u, '#FFFFFF');
    g.lineWidth = 1.6 * u;
    g.strokeStyle = now ? c.accent : '#D9D5DF';
    g.beginPath();
    g.arc(-36 * u, y(i), 5.8 * u, 0, Math.PI * 2);
    g.stroke();
    if (p > 0) {
      disc(g, -36 * u, y(i), 6.6 * u * back(p), c.accent);
      check(g, -36 * u, y(i), 6 * u, clamp((t - at(i) - 0.12) / 0.3), c.onA, 1.7 * u);
    }
    put(g, c.title, 9.4 * u, x, -24 * u, y(i), 68 * u, p > 0 || now ? c.ink : '#77717F', 'left');
  });
}

/** Red: las líneas salen del centro y la información viaja a cada punto. */
function red(g: G, l: string[], t: number, c: Pal) {
  const u = c.W / 100;
  const n = l.slice(1, 7);
  const spot = n.map((_, i) => {
    const a = -Math.PI / 2 + ((i + (n.length % 2 ? 0 : 0.5)) * Math.PI * 2) / Math.max(1, n.length);
    return [Math.cos(a) * 35 * u, Math.sin(a) * 39 * u];
  });
  const mid = spot.map(([x, y], i) => [x / 2 + (i % 2 ? 5 : -5) * u, y / 2 + (i % 2 ? -4 : 4) * u]);
  const q = (i: number, e: number) => [2 * (1 - e) * e * mid[i][0] + e * e * spot[i][0], 2 * (1 - e) * e * mid[i][1] + e * e * spot[i][1]];
  g.lineCap = 'round';
  spot.forEach((_, i) => {
    const p = io((t - 0.35 - i * 0.18) / 0.6);
    if (p <= 0) return;
    const path = () => { g.beginPath(); g.moveTo(0, 0); for (let k = 1; k <= 16; k++) { const [x, y] = q(i, (k / 16) * p); g.lineTo(x, y); } g.stroke(); };
    g.strokeStyle = 'rgba(0,0,0,.28)';
    g.lineWidth = 2.6 * u;
    path();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 1.5 * u;
    path();
  });
  const start = 0.35 + n.length * 0.18 + 0.7;
  spot.forEach((_, i) => {
    const k = ((t - start - i * 0.42) % (n.length * 0.42 + 0.6)) / 0.85;
    if (t < start + i * 0.42 || k < 0 || k > 1) return;
    const [x, y] = q(i, io(k));
    disc(g, x, y, 2.6 * u, '#FFFFFF');
    disc(g, x, y, 1.8 * u, c.accent);
  });
  n.forEach((x, i) => {
    const p = back((t - 0.75 - i * 0.18) / 0.4);
    if (p <= 0) return;
    g.save();
    g.translate(spot[i][0], spot[i][1]);
    g.scale(p, p);
    const s = type(g, c.title, 6.6 * u, x, 28 * u);
    const w = Math.max(17 * u, g.measureText(x).width + 8 * u);
    box(g, -w / 2, -6.6 * u, w, 13.2 * u, 6.6 * u, '#FFFFFF', 3 * u);
    put(g, c.title, s, x, 0, 0, 30 * u, c.ink);
    g.restore();
  });
  const h = back(t / 0.45) * (1 + 0.025 * Math.sin(t * 5));
  g.save();
  g.scale(h, h);
  disc(g, 0, 0, 18.5 * u, '#FFFFFF');
  disc(g, 0, 0, 16.5 * u, c.accent);
  put(g, c.title, 9.5 * u, l[0] ?? '', 0, 0, 27 * u, c.onA);
  g.restore();
}

/** Tablero: tu tarjeta pasa de columna en columna y termina hecha. */
function tablero(g: G, l: string[], t: number, dur: number, c: Pal) {
  const u = c.W / 100;
  const cols = [l[1] ?? 'Por hacer', l[2] ?? 'Haciendo', l[3] ?? 'Hecho'];
  const h = 74 * u;
  box(g, -50 * u, -h / 2, 100 * u, h, 7 * u, '#FFFFFF', 5 * u);
  const x = (i: number) => (-47 + i * 31.7) * u;
  cols.forEach((n, i) => {
    box(g, x(i), -h / 2 + 3 * u, 30.6 * u, h - 6 * u, 5 * u, mix('#F3F0F6', c.accent, i === 2 ? 0.16 : 0));
    put(g, c.title, 5.2 * u, n, x(i) + 15.3 * u, -h / 2 + 9.6 * u, 27 * u, c.ink);
  });
  const ghost = (i: number, k: number) => {
    const y = -h / 2 + (39 + k * 14.5) * u;
    box(g, x(i) + 2.2 * u, y, 26.2 * u, 12 * u, 3 * u, '#FFFFFF');
    box(g, x(i) + 5 * u, y + 3 * u, 17 * u, 2.2 * u, 1.1 * u, '#DAD6E0');
    box(g, x(i) + 5 * u, y + 7 * u, 11 * u, 2.2 * u, 1.1 * u, '#ECE9F0');
  };
  ghost(0, 0);
  ghost(0, 1);
  ghost(1, 0);
  const step = Math.max(0.9, (dur - 1.2) / 2.4);
  const [a, b] = [io((t - 0.7) / 0.7), io((t - 0.7 - step) / 0.7)];
  const lift = Math.max(Math.sin(Math.PI * a), Math.sin(Math.PI * b));
  const pos = a + b;
  g.save();
  g.translate(x(0) + 15.3 * u + pos * 31.7 * u, -h / 2 + 26 * u - lift * 4 * u);
  g.rotate(lift * 0.07);
  g.scale(1 + lift * 0.06, 1 + lift * 0.06);
  box(g, -14 * u, -10.5 * u, 28 * u, 21 * u, 4 * u, c.accent, (1.5 + lift * 4) * u);
  const done = clamp((t - 1.3 - step) / 0.35);
  put(g, c.title, 7 * u, l[0] ?? 'Mi video', 0, done > 0 ? -3.6 * u * out(done) : 0, 24 * u, c.onA);
  check(g, 0, 5 * u, 6.5 * u, done, c.onA, 1.7 * u);
  g.restore();
}

/** Lista con pestaña: la muesca baja y se detiene en cada punto. */
function menu(g: G, l: string[], t: number, dur: number, c: Pal) {
  const u = c.W / 100;
  const s = l.slice(1, 6);
  const row = 17 * u;
  const h = s.length * row + 32 * u;
  const dark = isDark(c.ink) ? c.ink : '#17131C';
  box(g, -50 * u, -h / 2, 100 * u, h, 8 * u, dark, 5 * u);
  put(g, c.title, 9.5 * u, l[0] ?? '', -40 * u, -h / 2 + 13 * u, 80 * u, '#FFFFFF', 'left');
  const each = Math.max(0.5, (dur - 0.7) / Math.max(1, s.length));
  let pos = 0;
  for (let i = 1; i < s.length; i++) pos += io((t - 0.3 - i * each) / 0.42);
  const y0 = -h / 2 + 23 * u;
  const y = y0 + pos * row;
  const r = 4.5 * u;
  const [L, R, th] = [-44 * u, 50 * u, 14.6 * u];
  g.save();
  // Las curvas de afuera unen la pestaña con el borde.
  g.beginPath();
  g.roundRect(-50 * u, -h / 2, 100 * u, h, 8 * u);
  g.clip();
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.moveTo(R, y - r);
  g.arc(R - r, y - r, r, 0, Math.PI / 2);
  g.lineTo(L + th / 2, y);
  g.arc(L + th / 2, y + th / 2, th / 2, -Math.PI / 2, Math.PI / 2, true);
  g.lineTo(R - r, y + th);
  g.arc(R - r, y + th + r, r, -Math.PI / 2, 0);
  g.closePath();
  g.fill();
  g.restore();
  s.forEach((x, i) => {
    const near = clamp(1 - Math.abs(pos - i));
    const cy = y0 + row * i + th / 2;
    disc(g, -36 * u, cy, 4.6 * u, near > 0.5 ? c.accent : 'rgba(255,255,255,.2)');
    put(g, c.body, 5.6 * u, String(i + 1), -36 * u, cy, 8 * u, near > 0.5 ? c.onA : '#FFFFFF');
    put(g, c.title, (7.4 + near * 0.8) * u, x, -27 * u, cy, 70 * u, near > 0.5 ? '#17131C' : 'rgba(255,255,255,.82)', 'left');
  });
}

/** Teléfono: se jala el feed, carga y aparece tu post. Sin números de «me gusta»: no se inventan. */
function feed(g: G, l: string[], t: number, c: Pal, im: GfxImg) {
  const u = c.W / 100;
  const h = 196 * u;
  box(g, -50 * u, -h / 2, 100 * u, h, 15 * u, '#101014', 7 * u);
  g.save();
  g.beginPath();
  g.roundRect(-46 * u, -h / 2 + 4 * u, 92 * u, h - 8 * u, 11.5 * u);
  g.clip();
  g.fillStyle = '#F6F3F8';
  g.fillRect(-50 * u, -h / 2, 100 * u, h);
  const pull = t < 1.15 ? io((t - 0.4) / 0.7) : 1 - out((t - 2) / 0.45);
  const top = -h / 2 + 34 * u;
  const enter = out((t - 2) / 0.6);
  const card = (y: number, mine: boolean) => {
    box(g, -41 * u, y, 82 * u, 96 * u, 8 * u, '#FFFFFF', 1.5 * u);
    g.save();
    g.beginPath();
    g.roundRect(-38 * u, y + 3 * u, 76 * u, 74 * u, 6 * u);
    g.clip();
    if (mine && im) cover(g, im, -38 * u, y + 3 * u, 76 * u, 74 * u);
    else {
      g.fillStyle = mine ? c.accent : '#E4DFEA';
      g.fillRect(-38 * u, y + 3 * u, 76 * u, 74 * u);
      if (mine) { g.fillStyle = c.onA; g.beginPath(); g.moveTo(-7 * u, y + 29 * u); g.lineTo(12 * u, y + 40 * u); g.lineTo(-7 * u, y + 51 * u); g.closePath(); g.fill(); }
    }
    g.restore();
    if (mine) put(g, c.title, 8.4 * u, l[1] ?? 'Video nuevo', -36 * u, y + 87 * u, 56 * u, '#17131C', 'left');
    else box(g, -36 * u, y + 84 * u, 40 * u, 5 * u, 2.5 * u, '#E4DFEA');
    // Corazón
    const p = mine ? back((t - 3) / 0.4) : 0;
    g.save();
    g.translate(31 * u, y + 87 * u);
    g.scale(mine ? 0.85 + 0.35 * p - 0.1 * clamp((t - 3.4) / 0.2) : 0.85, mine ? 0.85 + 0.35 * p - 0.1 * clamp((t - 3.4) / 0.2) : 0.85);
    g.beginPath();
    g.moveTo(0, 5 * u);
    g.bezierCurveTo(-9 * u, -0.5 * u, -5 * u, -8 * u, 0, -2.6 * u);
    g.bezierCurveTo(5 * u, -8 * u, 9 * u, -0.5 * u, 0, 5 * u);
    if (p > 0) { g.fillStyle = c.accent; g.fill(); } else { g.strokeStyle = '#8C8596'; g.lineWidth = 1.3 * u; g.stroke(); }
    g.restore();
  };
  const down = pull * 17 * u;
  card(top + down + enter * 101 * u, false);
  if (enter > 0) { g.globalAlpha *= clamp(enter * 1.4); card(top + down - (1 - enter) * 40 * u, true); g.globalAlpha /= clamp(enter * 1.4); }
  if (enter < 1 && pull > 0.1) {
    const y = top + down / 2 - 2 * u;
    for (let i = 0; i < 3; i++) disc(g, (i - 1) * 6 * u, y - Math.max(0, Math.sin(t * 9 - i * 0.9)) * 3 * u, 1.9 * u, c.accent);
  }
  g.fillStyle = '#FFFFFF';
  g.fillRect(-50 * u, -h / 2, 100 * u, 31 * u);
  put(g, c.title, 10 * u, l[0] ?? 'Mi perfil', -37 * u, -h / 2 + 22 * u, 62 * u, '#17131C', 'left');
  g.restore();
  box(g, -13 * u, -h / 2 + 7 * u, 26 * u, 6 * u, 3 * u, '#101014');
}

/** Botón: el cursor se acerca, el botón lo sigue como imán y se toca. */
function boton(g: G, l: string[], t: number, dur: number, c: Pal) {
  const u = c.W / 100;
  const tap = Math.max(1.1, Math.min(1.7, dur * 0.5));
  const k = out((t - 0.2) / (tap - 0.35));
  const cx = 70 * u + (18 * u - 70 * u) * k;
  const cy = 52 * u + (9 * u - 52 * u) * k;
  const pull = clamp((k - 0.55) / 0.45) * (1 - out((t - tap - 0.5) / 0.5));
  const press = t < tap ? 0 : t < tap + 0.14 ? (t - tap) / 0.14 : 1 - back((t - tap - 0.14) / 0.35);
  const wave = clamp((t - tap - 0.05) / 0.7);
  g.save();
  g.translate(pull * 5 * u, pull * 3 * u);
  g.scale(1 - press * 0.07, 1 - press * 0.07);
  if (wave > 0 && wave < 1) {
    g.strokeStyle = c.accent;
    g.globalAlpha *= 1 - wave;
    g.lineWidth = 2 * u;
    g.beginPath();
    const e = wave * 13 * u;
    g.roundRect(-50 * u - e, -13.5 * u - e, 100 * u + e * 2, 27 * u + e * 2, 13.5 * u + e);
    g.stroke();
    g.globalAlpha /= 1 - wave;
  }
  box(g, -50 * u, -13.5 * u, 100 * u, 27 * u, 13.5 * u, c.accent, 5 * u);
  put(g, c.title, 12 * u, l[0] ?? '', pull * 2.4 * u, pull * 1.4 * u, 82 * u, c.onA);
  g.restore();
  g.save();
  g.globalAlpha *= clamp((t - 0.1) / 0.2) * (1 - clamp((t - tap - 1) / 0.4));
  g.translate(cx, cy);
  g.scale(1 - press * 0.14, 1 - press * 0.14);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 17 * u);
  g.lineTo(4.2 * u, 13.2 * u);
  g.lineTo(7.2 * u, 19.6 * u);
  g.lineTo(10.2 * u, 18.2 * u);
  g.lineTo(7.3 * u, 12 * u);
  g.lineTo(12.6 * u, 11.6 * u);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 2.4 * u;
  g.strokeStyle = '#FFFFFF';
  g.stroke();
  g.fillStyle = '#17131C';
  g.fill();
  g.restore();
}

const ICONS = [
  'M9 18h6M10 22h4M8.5 14.5A6.5 6.5 0 1 1 15.5 14.5C15 15.2 15 15.6 15 16H9c0-.4 0-.8-.5-1.5Z',
  'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h5',
  'M22 2 11 13M22 2 15 22l-4-9-9-4Z',
  'm22 8-6 4 6 4ZM4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
  'M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11z'
];
const ORBIT: [number, number, number, number][] = [[43, 30, 11, 0.05], [43, 30, 11, 0.38], [43, 30, 11, 0.71], [25, 15.5, -7.5, 0.1], [25, 15.5, -7.5, 0.6]];
/** Órbita: lo de atrás pasa por detrás del centro y lo de adelante, por delante. */
function orbita(g: G, l: string[], t: number, c: Pal) {
  const u = c.W / 100;
  const words = l.slice(1, 6);
  const list = ORBIT.slice(0, words.length || 5);
  g.lineWidth = 0.7 * u;
  for (const [rx, ry] of [ORBIT[0], ORBIT[3]]) {
    g.setLineDash([1.2 * u, 2.4 * u]);
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    g.ellipse(0, 0, rx * u, ry * u, 0, 0, Math.PI * 2 * io(t / 0.8));
    g.stroke();
  }
  g.setLineDash([]);
  const chip = (i: number) => {
    const [rx, ry, lap, s] = list[i];
    const a = (s + t / lap) * Math.PI * 2;
    const d = Math.sin(a);
    const p = back((t - 0.25 - i * 0.12) / 0.4) * (1 + 0.2 * d);
    if (p <= 0) return;
    g.save();
    g.translate(Math.cos(a) * rx * u, d * ry * u);
    g.scale(p, p);
    const w = words[i];
    if (w) {
      type(g, c.title, 5 * u, w, 24 * u);
      const bw = Math.max(11 * u, g.measureText(w).width + 5 * u);
      box(g, -bw / 2, -5.5 * u, bw, 11 * u, 3.6 * u, '#FFFFFF', 2.4 * u);
      put(g, c.title, 5 * u, w, 0, 0, 24 * u, c.ink);
    } else {
      box(g, -5.5 * u, -5.5 * u, 11 * u, 11 * u, 3.6 * u, '#FFFFFF', 2.4 * u);
      g.scale(0.27 * u, 0.27 * u);
      g.translate(-12, -12);
      g.strokeStyle = c.accent;
      g.lineWidth = 2.2;
      g.lineCap = g.lineJoin = 'round';
      g.stroke(new Path2D(ICONS[i]));
    }
    g.restore();
  };
  const back2 = (i: number) => Math.sin((list[i][3] + t / list[i][2]) * Math.PI * 2) < 0;
  list.forEach((_, i) => back2(i) && chip(i));
  const w = (t % 2.2) / 2.2;
  g.save();
  g.globalAlpha *= 0.3 * (1 - w);
  disc(g, 0, 0, (11 + 8 * out(w)) * u, c.accent);
  g.restore();
  const k = back(t / 0.45);
  g.save();
  g.scale(k, k);
  disc(g, 0, 0, 12.4 * u, '#FFFFFF');
  disc(g, 0, 0, 11 * u, c.accent);
  put(g, c.title, 7.6 * u, l[0] ?? '', 0, 0, 18.5 * u, c.onA);
  g.restore();
  list.forEach((_, i) => !back2(i) && chip(i));
}

/** Cinta: tus palabras pasan sin cortes. Con el estilo Food truck lleva cuadritos. */
function cinta(g: G, l: string[], t: number, c: Pal, truck: boolean) {
  const u = c.W / 100;
  const words = l.length ? l : ['Tu tema'];
  g.save();
  g.rotate(-0.045);
  const h = 15 * u;
  const L = 56 * u;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.3)';
  g.shadowBlur = 4 * u;
  g.fillStyle = c.accent;
  g.fillRect(-L, -h / 2, L * 2, h);
  g.restore();
  g.beginPath();
  g.rect(-L, -h / 2 - 5 * u, L * 2, h + 10 * u);
  g.clip();
  if (truck) for (const y of [-h / 2 - 4 * u, h / 2]) for (let r = 0; r < 2; r++) for (let i = 0; i < 58; i++) { g.fillStyle = (i + r) % 2 ? c.accent : '#FDF0E0'; g.fillRect(-L + i * 2 * u, y + r * 2 * u, 2.05 * u, 2.05 * u); }
  const f = fontOf(c.title);
  g.font = `${f.weight} ${9 * u}px ${f.css}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = c.onA;
  const gap = 11 * u;
  const ws = words.map((x) => g.measureText(x).width + gap);
  const loop = ws.reduce((a, b) => a + b, 0);
  let x = -L - ((t * 17 * u) % loop);
  for (let i = 0; x < L; i++) {
    const k = i % words.length;
    g.fillText(words[k], x, 0.4 * u);
    const sx = x + ws[k] - gap / 2;
    g.beginPath();
    const r = 2.4 * u;
    g.moveTo(sx, -r);
    g.quadraticCurveTo(sx, 0, sx + r, 0);
    g.quadraticCurveTo(sx, 0, sx, r);
    g.quadraticCurveTo(sx, 0, sx - r, 0);
    g.quadraticCurveTo(sx, 0, sx, -r);
    g.fill();
    x += ws[k];
  }
  g.restore();
}

/** Dibuja el gráfico `kind` centrado en (0,0), a los `t` segundos de haber salido. */
export function drawGfx(g: CanvasRenderingContext2D, kind: Gfx, text: string, t: number, dur: number, W: number, b: Brand, color?: string, font?: string, im: GfxImg = null) {
  const lines = text.split('\n').map((x) => x.trim()).filter(Boolean);
  const accent = color ?? b.accent;
  const c: Pal = { ink: isDark(b.ink) ? b.ink : '#17131C', accent, onA: on(accent), title: font ?? b.titleFont, body: b.bodyFont, W };
  const up = b.upper && !font ? lines.map((x) => x.toUpperCase()) : lines;
  g.save();
  if (kind === 'pasos') pasos(g, up, t, dur, c);
  else if (kind === 'red') red(g, up, t, c);
  else if (kind === 'tablero') tablero(g, up, t, dur, c);
  else if (kind === 'menu') menu(g, up, t, dur, c);
  else if (kind === 'feed') feed(g, up, t, c, im);
  else if (kind === 'boton') boton(g, up, t, dur, c);
  else if (kind === 'orbita') orbita(g, up, t, c);
  else cinta(g, up, t, c, b.look === 'truck');
  g.restore();
}

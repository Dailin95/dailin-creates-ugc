// Fondos dibujados para cada tema. Se dibujan una vez, a lo ancho empatan consigo mismos y se tiñen con los colores del post.
import type { Texture } from './topics';

const [W, H] = [540, 675];
const TAU = Math.PI * 2;
const rnd = (x: number, y: number, s = 1) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const ease = (t: number) => t * t * (3 - 2 * t);
/** Ruido suave que a lo ancho empata. */
const noise = (x: number, y: number, n: number, s: number) => {
  const [fx, fy] = [(x / W) * n, (y / W) * n];
  const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
  const [u, v] = [ease(fx - ix), ease(fy - iy)];
  const at = (a: number, b: number) => rnd(((a % n) + n) % n, b, s);
  return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
};
function canvas(w = W, h = H): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('sin lienzo');
  return [c, g];
}
/** Punto por punto: positivo aclara, negativo oscurece. Se calcula a la mitad y se agranda suave. */
function relief(g: CanvasRenderingContext2D, fn: (x: number, y: number) => number, k = 2) {
  const [c, q] = canvas(Math.round(W / k), Math.round(H / k));
  const px = q.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const v = fn(x * k, y * k);
    const o = (y * c.width + x) * 4;
    px.data[o] = px.data[o + 1] = px.data[o + 2] = v > 0 ? 255 : 20;
    px.data[o + 3] = Math.min(150, Math.abs(v) * 255);
  }
  q.putImageData(px, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, W, H);
}
/** Dibuja cada cosa también del otro lado del borde, para que el carrusel siga sin cortes. */
function scatter(g: CanvasRenderingContext2D, n: number, seed: number, draw: (i: number) => void, gap = 46) {
  const put: [number, number][] = [];
  for (let i = 0, tries = 0; put.length < n && tries < n * 30; tries++) {
    const [x, y] = [rnd(tries, 1, seed) * W, rnd(tries, 2, seed) * H];
    if (put.some(([a, b]) => Math.hypot(Math.min(Math.abs(a - x), W - Math.abs(a - x)), b - y) < gap)) continue;
    put.push([x, y]);
    for (const k of [-W, 0, W]) {
      g.save();
      g.translate(x + k, y);
      g.rotate(rnd(i, 3, seed) * TAU);
      draw(i);
      g.restore();
    }
    i++;
  }
}
const DRAW: Record<Exclude<Texture, 'cuadros'>, (g: CanvasRenderingContext2D, dark: boolean) => void> = {
  // Luces de estudio desenfocadas.
  luces: (g) => scatter(g, 24, 3, (i) => {
    const r = 16 + rnd(i, 4) * 58;
    const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
    const a = 0.2 + rnd(i, 5) * 0.34;
    q.addColorStop(0, `rgba(255,255,255,${a * 0.75})`);
    q.addColorStop(0.86, `rgba(255,255,255,${a})`);
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
  }, 34),
  // Resplandores suaves y puntos finos, como una pantalla.
  malla: (g) => {
    for (const [x, y, z, a] of [[80, 90, 230, 0.75], [430, 330, 260, 0.6], [150, 590, 240, 0.7]] as const) for (const k of [-W, 0, W]) {
      const q = g.createRadialGradient(x + k, y, 0, x + k, y, z);
      q.addColorStop(0, `rgba(0,0,0,${a})`);
      q.addColorStop(0.5, `rgba(0,0,0,${a * 0.42})`);
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = 'rgba(0,0,0,.6)';
    for (let y = 13.5; y < H; y += 27) for (let x = 13.5; x < W; x += 27) { g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
  },
  // Líneas finas de billete.
  billete: (g) => {
    g.lineWidth = 1.1;
    g.strokeStyle = '#000';
    g.globalAlpha = 0.42;
    for (let b = 0; b < 3; b++) for (let i = 0; i < 20; i++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 6) {
        const y = (b + 0.5) * (H / 3) + Math.sin((x / W) * TAU * 2 + i * 0.16 + b * 2) * (26 + i * 3.6) * Math.cos((x / W) * TAU + b);
        g[x ? 'lineTo' : 'moveTo'](x, y + (i - 10) * 3.2);
      }
      g.stroke();
    }
  },
  marmol: (g) => relief(g, (x, y) => {
    const w = noise(x, y, 4, 1) * 1.6 + noise(x, y, 9, 2) * 0.7;
    const vein = (n: number, s: number, thin: number) => Math.max(0, 1 - Math.abs(noise(x + w * 60, y + w * 90, n, s) - 0.5) * thin);
    return (noise(x, y, 3, 7) - 0.42) * 0.42 - vein(3, 11, 34) ** 2 * 0.3 - vein(6, 13, 46) ** 2 * 0.15;
  }),
  seda: (g) => relief(g, (x, y) => {
    const u = (x / W) * TAU;
    const v = y / H;
    const f = Math.sin(u + v * 7 + Math.sin(u * 2 + v * 4) * 1.1 + Math.sin(v * 9 + u) * 0.5);
    return f > 0 ? f ** 3 * 0.45 : -((-f) ** 2) * 0.1;
  }, 3),
  // Rayas en diagonal.
  pista: (g) => {
    g.fillStyle = '#000';
    const s = W / 5;
    for (let i = -8; i < 7; i++) {
      g.globalAlpha = 0.26;
      g.beginPath();
      g.moveTo(i * s, H);
      g.lineTo(i * s + H, 0);
      g.lineTo(i * s + H + s * 0.42, 0);
      g.lineTo(i * s + s * 0.42, H);
      g.fill();
      g.globalAlpha = 0.5;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(i * s + s * 0.62, H);
      g.lineTo(i * s + H + s * 0.62, 0);
      g.stroke();
    }
  },
  // Olas en escamas.
  olas: (g) => {
    const r = W / 12;
    g.lineWidth = 1.7;
    g.globalAlpha = 0.5;
    for (let j = -1; j * r * 0.5 < H + r; j++) for (let i = -1; i <= 7; i++) for (const k of [1, 0.7, 0.4]) {
      g.beginPath();
      g.arc(i * r * 2 + (j % 2 ? r : 0), j * r * 0.5 + r * 0.5, r * k, Math.PI + 0.52 * (k === 1 ? 1 : 0), TAU - 0.52 * (k === 1 ? 1 : 0));
      g.stroke();
    }
  },
  vichy: (g) => {
    const s = W / 12;
    g.globalAlpha = 0.3;
    for (let x = 0; x < W; x += s * 2) g.fillRect(x, 0, s, H);
    for (let y = 0; y < H; y += s * 2) g.fillRect(0, y, W, s);
  },
  // Sol que entra por la ventana, con la sombra de una planta.
  ventana: (g, dark) => {
    const k = 9;
    const [c, q] = canvas(W / k, H / k);
    q.scale(1 / k, 1 / k);
    const panes = () => {
      q.save();
      q.transform(1, -0.28, 0.12, 1, 10, 110);
      for (let i = 0; i < 2; i++) for (let y = 0; y < 3; y++) q.fillRect(70 + i * 186, 20 + y * 196, 166, 176);
      q.restore();
    };
    // De día se dibuja la sombra; sobre un color oscuro, la luz.
    q.fillStyle = `rgba(0,0,0,${dark ? 0.34 : 0.72})`;
    if (dark) panes();
    else {
      q.fillRect(0, 0, W, H);
      q.globalCompositeOperation = 'destination-out';
      q.fillStyle = '#000';
      panes();
      q.globalCompositeOperation = 'source-over';
      q.fillStyle = 'rgba(0,0,0,.6)';
    }
    if (dark) q.globalCompositeOperation = 'destination-out';
    for (const [x, y, a, n] of [[430, 640, -1.95, 9], [330, 700, -1.5, 8]] as const) for (let i = 0; i < n; i++) for (const z of [-1, 1]) {
      const d = 60 + i * 44;
      q.save();
      q.translate(x + Math.cos(a - i * 0.03) * d, y + Math.sin(a - i * 0.03) * d);
      q.rotate(a + z * 0.85);
      q.beginPath();
      q.ellipse(40, 0, 42 - i * 1.5, 13, 0, 0, TAU);
      q.fill();
      q.restore();
    }
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, W, H);
  },
  lino: (g) => relief(g, (x, y) => (rnd(x, 0, 2) - 0.5) * 0.13 + (rnd(0, y, 3) - 0.5) * 0.13 + (rnd(x, y, 4) - 0.5) * 0.06 + (noise(x, y, 4, 6) - 0.5) * 0.18, 1.5),
  petalos: (g) => scatter(g, 26, 8, (i) => {
    g.globalAlpha = 0.3 + rnd(i, 6) * 0.35;
    const s = 9 + rnd(i, 7) * 11;
    if (i % 3) {
      g.beginPath();
      g.moveTo(0, -s);
      g.bezierCurveTo(s * 1.1, -s * 0.7, s * 0.8, s * 0.8, 0, s);
      g.bezierCurveTo(-s * 0.8, s * 0.8, -s * 1.1, -s * 0.7, 0, -s);
      g.fill();
    } else for (let k = 0; k < 5; k++) {
      g.rotate(TAU / 5);
      g.beginPath();
      g.ellipse(0, -s * 0.85, s * 0.46, s * 0.72, 0, 0, TAU);
      g.fill();
    }
  }, 78),
  corazones: (g) => {
    const s = W / 9;
    for (let j = 0; j * s * 0.75 < H; j++) for (let i = 0; i < 9; i += 1) {
      if ((i + j) % 3) continue;
      const q = 7 + rnd(i, j, 5) * 6;
      g.globalAlpha = 0.34 + rnd(i, j, 6) * 0.3;
      g.save();
      g.translate((i + 0.5) * s, (j + 0.5) * s * 0.75);
      g.rotate((rnd(i, j, 7) - 0.5) * 0.7);
      g.beginPath();
      g.moveTo(0, q);
      g.bezierCurveTo(-q * 1.7, -q * 0.2, -q * 0.9, -q * 1.3, 0, -q * 0.45);
      g.bezierCurveTo(q * 0.9, -q * 1.3, q * 1.7, -q * 0.2, 0, q);
      g.fill();
      g.restore();
    }
  },
  nieve: (g) => {
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineCap = 'round';
    scatter(g, 70, 4, (i) => {
      g.globalAlpha = 0.35 + rnd(i, 8) * 0.5;
      const r = 1.6 + rnd(i, 9) * 4.6;
      if (i % 6) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); return; }
      g.lineWidth = 1.7;
      const s = 11 + rnd(i, 10) * 10;
      for (let k = 0; k < 6; k++) {
        g.rotate(TAU / 6);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -s);
        g.moveTo(-s * 0.26, -s * 0.86);
        g.lineTo(0, -s * 0.6);
        g.lineTo(s * 0.26, -s * 0.86);
        g.stroke();
      }
    }, 32);
  },
  hojas: (g) => scatter(g, 20, 12, (i) => {
    const s = 17 + rnd(i, 7) * 15;
    g.globalAlpha = 0.32 + rnd(i, 6) * 0.3;
    g.beginPath();
    g.moveTo(0, -s);
    g.quadraticCurveTo(s * 0.8, -s * 0.1, 0, s * 0.8);
    g.quadraticCurveTo(-s * 0.8, -s * 0.1, 0, -s);
    g.fill();
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -s * 0.5);
    g.lineTo(0, s * 1.25);
    g.stroke();
  }, 84)
};
/** Estos son luz y sombra; los demás son dibujos que toman el segundo color del post. */
const LIGHT = new Set<Texture>(['marmol', 'seda', 'lino']);
const lum = (hex: string) => { const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** El mismo tono, más vivo y más oscuro, para que el dibujo se note sin verse gris. */
function deeper(hex: string): string {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255];
  const top = Math.max(...c);
  if (top - Math.min(...c) < 10) return '#D9B8AE';
  return `rgb(${c.map((v) => Math.round(Math.max(60, top * 0.93 - (top - v) * 2.4))).join(',')})`;
}
const made = new Map<string, HTMLCanvasElement>();
export const isTexture = (p: string | undefined): p is Exclude<Texture, 'cuadros'> => Boolean(p && p in DRAW);
export function texture(kind: Exclude<Texture, 'cuadros'>, color: string, color2: string): HTMLCanvasElement | null {
  const gap = Math.abs(lum(color) - lum(color2));
  // Si los dos colores se parecen, el dibujo no se vería: usa uno más claro o más oscuro.
  const tint = LIGHT.has(kind) ? '' : gap > 0.08 && gap < 0.62 ? color2 : lum(color) > 0.5 ? deeper(color2) : '#FFFFFF';
  const dark = lum(color) < 0.4;
  const key = kind + tint + (kind === 'ventana' && dark ? 'n' : '');
  const had = made.get(key);
  if (had) return had;
  try {
    const [c, g] = canvas();
    g.save();
    DRAW[kind](g, dark);
    g.restore();
    if (tint) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = tint;
      g.fillRect(0, 0, W, H);
    }
    // Cada uno pesa 1,4 MB de memoria: con los últimos ocho alcanza.
    if (made.size >= 8) made.delete([...made.keys()][0]);
    made.set(key, c);
    return c;
  } catch {
    return null;
  }
}

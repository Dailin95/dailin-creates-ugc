// Sala de edición en vivo: dibuja lo que «Editar por mí» está mirando, para verlo (y grabarlo) mientras pasa.
import type { Look } from './bestshots';

export const LW = 540;
export const LH = 960;

function cover(g: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number) {
  const v = src as HTMLVideoElement;
  const c = src as HTMLCanvasElement & HTMLImageElement;
  const sw = v.videoWidth || c.naturalWidth || c.width || 1;
  const sh = v.videoHeight || c.naturalHeight || c.height || 1;
  const s = Math.max(w / sw, h / sh);
  g.drawImage(src, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s);
}

function pill(g: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg = '#fff', size = 22) {
  g.font = `700 ${size}px system-ui, -apple-system, sans-serif`;
  const w = g.measureText(text).width + size * 1.2;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(x, y, w, size * 1.8, size * 0.9);
  g.fill();
  g.fillStyle = fg;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(text, x + size * 0.6, y + size * 0.9);
  return w;
}

const pct = (v: number) => `${Math.round(v * 100)}`;

/** Un cuadro mientras se analiza una toma sin voz: barras de nitidez, luz y estabilidad y la curva del puntaje. */
export function drawScan(g: CanvasRenderingContext2D, frame: CanvasImageSource, name: string, look: Look, all: Look[], dur: number, pick?: { from: number; to: number } | null, out?: string) {
  g.fillStyle = '#000';
  g.fillRect(0, 0, LW, LH);
  cover(g, frame, LW, LH);
  // Marco de enfoque, como una cámara buscando.
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 4;
  const m = 70;
  const k = 40;
  for (const [x, y, dx, dy] of [[m, 150, 1, 1], [LW - m, 150, -1, 1], [m, 620, 1, -1], [LW - m, 620, -1, -1]] as const) {
    g.beginPath();
    g.moveTo(x, y + dy * k);
    g.lineTo(x, y);
    g.lineTo(x + dx * k, y);
    g.stroke();
  }
  pill(g, `Analizando ${name}`, 24, 28, 'rgba(230,36,124,.92)');
  pill(g, `${look.t.toFixed(1)} s`, 24, 80, 'rgba(0,0,0,.55)', '#fff', 20);
  // Panel de abajo.
  g.fillStyle = 'rgba(10,10,20,.62)';
  g.beginPath();
  g.roundRect(20, 680, LW - 40, 260, 26);
  g.fill();
  const bars: [string, number, string][] = [['Nitidez', look.sharp, '#7CE3FF'], ['Luz', look.light, '#FFE14A'], ['Estable', look.steady, '#9CFFB0']];
  bars.forEach(([label, v, col], i) => {
    const y = 705 + i * 40;
    g.fillStyle = '#fff';
    g.font = '600 20px system-ui, -apple-system, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(label, 40, y + 10);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath();
    g.roundRect(150, y, 300, 20, 10);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(150, y, Math.max(20, 300 * Math.min(1, v)), 20, 10);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(pct(v), 462, y + 10);
  });
  // Curva del puntaje a lo largo de la toma.
  const gx = 40;
  const gw = LW - 80;
  const gy = 925;
  const gh = 70;
  const X = (t: number) => gx + (gw * t) / Math.max(0.1, dur);
  if (pick) {
    g.fillStyle = 'rgba(156,255,176,.35)';
    g.fillRect(X(pick.from), gy - gh, X(pick.to) - X(pick.from), gh);
  }
  g.strokeStyle = '#ff8fc4';
  g.lineWidth = 3;
  g.beginPath();
  all.forEach((p, i) => {
    const x = X(p.t);
    const y = gy - gh * Math.min(1, p.score);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.9)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(look.t), gy - gh);
  g.lineTo(X(look.t), gy);
  g.stroke();
  if (pick) pill(g, `✓ Elegido ${pick.from.toFixed(1)}–${pick.to.toFixed(1)} s`, 24, 600, 'rgba(30,160,90,.95)');
  if (out) pill(g, `✕ Fuera: ${out}`, 24, 600, 'rgba(200,40,60,.95)');
}

/** Toma con voz: su portada y las frases que se quedan. */
export function drawVoice(g: CanvasRenderingContext2D, thumb: HTMLImageElement | null, name: string, phrases: string[]) {
  g.fillStyle = '#111';
  g.fillRect(0, 0, LW, LH);
  if (thumb && thumb.complete && thumb.naturalWidth) cover(g, thumb, LW, LH);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fillRect(0, 0, LW, LH);
  pill(g, `Escuchando ${name}`, 24, 28, 'rgba(230,36,124,.92)');
  pill(g, 'Cortes al sonido · sin muletillas', 24, 80, 'rgba(0,0,0,.55)', '#fff', 20);
  g.font = '700 26px system-ui, -apple-system, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  let y = 200;
  for (const ph of phrases.slice(0, 8)) {
    const text = `✂︎ ${ph}`;
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (g.measureText(t).width > LW - 80 && line) {
        g.fillStyle = '#fff';
        g.fillText(line, 40, y);
        y += 34;
        line = w;
      } else line = t;
    }
    g.fillStyle = '#fff';
    g.fillText(line, 40, y);
    y += 50;
    if (y > LH - 80) break;
  }
}

// Movimiento del Studio sacado de la Biblioteca de Motion (BrewedOps, libre para uso personal y comercial):
// transiciones entre tomas (Page transitions), texturas y fondos (Backgrounds) y el cierre con tu usuario
// (SVG motion: Underline draw + Success check). Código propio en canvas: igual en la vista previa y al exportar.
import type { Shot } from './motion';
import type { Brand } from './design';
import { fontOf } from './substyle';

export type Transition = 'none' | 'fade' | 'circle' | 'curtain' | 'blinds' | 'push' | 'zoom';
export const TRANSITIONS: { id: Transition; label: string }[] = [
  { id: 'none', label: 'Corte directo' },
  { id: 'fade', label: 'Fundido con desenfoque' },
  { id: 'circle', label: 'Círculo que se abre' },
  { id: 'curtain', label: 'Cortina' },
  { id: 'blinds', label: 'Persianas' },
  { id: 'push', label: 'Deslizar' },
  { id: 'zoom', label: 'Zoom hacia adentro' }
];
export type Texture = 'none' | 'grain' | 'bokeh' | 'beams' | 'particles' | 'glow';
export const TEXTURES: { id: Texture; label: string }[] = [
  { id: 'none', label: 'Sin textura' },
  { id: 'grain', label: 'Grano de película' },
  { id: 'bokeh', label: 'Luces desenfocadas' },
  { id: 'beams', label: 'Rayos de luz' },
  { id: 'particles', label: 'Partículas que suben' },
  { id: 'glow', label: 'Resplandor cálido' }
];

/** Duración de cada transición, en segundos. */
const TR = 0.6;
const ease = (x: number) => {
  const p = Math.min(1, Math.max(0, x));
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

/** Lo que se recuerda entre cuadros: el último cuadro limpio y el de la toma anterior. */
export type MotionMem = { last: HTMLCanvasElement | null; prev: HTMLCanvasElement | null; shot: number };
export const newMotionMem = (): MotionMem => ({ last: null, prev: null, shot: -1 });

function fit(c: HTMLCanvasElement | null, w: number, h: number) {
  const out = c ?? document.createElement('canvas');
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }
  return out;
}

/**
 * Llamar justo después de dibujar el cuadro (sin textos). Guarda el cuadro y, al empezar una toma nueva,
 * pone encima la toma anterior saliendo con la transición elegida.
 */
export function transition(g: CanvasRenderingContext2D, mem: MotionMem, shot: Shot | null, all: Transition, W: number, H: number) {
  // La transición de la toma manda sobre la del video.
  const kind = shot?.trans ?? all;
  // Se guarda a media resolución: alcanza para 0,4 s de transición y no pesa en el teléfono.
  const sw = Math.round(W / 2);
  const sh = Math.round(H / 2);
  if (shot && shot.n !== mem.shot) {
    if (mem.last && mem.shot >= 0) {
      mem.prev = fit(mem.prev, sw, sh);
      const pg = mem.prev.getContext('2d')!;
      pg.drawImage(mem.last, 0, 0);
    } else mem.prev = null;
    mem.shot = shot.n;
  }
  const p = shot ? shot.local / TR : 1;
  if (kind !== 'none' && mem.prev && shot && shot.n > 0 && p < 1) {
    const e = ease(p);
    const prev = mem.prev;
    g.save();
    switch (kind) {
      case 'fade': {
        g.globalAlpha = 1 - e;
        const k = 1 + 0.06 * e;
        g.drawImage(prev, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k);
        break;
      }
      case 'circle': {
        const r = Math.hypot(W, H) * 0.55 * e;
        g.beginPath();
        g.rect(0, 0, W, H);
        g.arc(W / 2, H / 2, r, 0, Math.PI * 2, true);
        g.clip('evenodd');
        g.drawImage(prev, 0, 0, W, H);
        break;
      }
      case 'curtain': {
        const x = W * e;
        g.beginPath();
        g.rect(x, 0, W - x, H);
        g.clip();
        g.drawImage(prev, 0, 0, W, H);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(x, 0, Math.max(2, W * 0.012), H);
        break;
      }
      case 'blinds': {
        const n = 7;
        const bh = H / n;
        g.beginPath();
        for (let i = 0; i < n; i++) g.rect(0, i * bh + bh * e, W, bh * (1 - e));
        g.clip();
        g.drawImage(prev, 0, 0, W, H);
        break;
      }
      case 'push': {
        // La toma anterior sale por la izquierda y la nueva entra desde la derecha.
        const cur = fit(null, sw, sh);
        cur.getContext('2d')!.drawImage(g.canvas, 0, 0, sw, sh);
        g.drawImage(prev, -W * e, 0, W, H);
        g.drawImage(cur, W * (1 - e), 0, W, H);
        break;
      }
      case 'zoom': {
        g.globalAlpha = 1 - e;
        const k = 1 + 0.6 * e;
        g.drawImage(prev, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k);
        break;
      }
    }
    g.restore();
  }
  // El cuadro de ahora queda guardado para la próxima toma.
  mem.last = fit(mem.last, sw, sh);
  mem.last.getContext('2d')!.drawImage(g.canvas, 0, 0, sw, sh);
}

// Ruido de grano: un mosaico pequeño que se mueve en cada cuadro.
let noise: HTMLCanvasElement | null = null;
function noiseTile() {
  if (noise) return noise;
  noise = document.createElement('canvas');
  noise.width = noise.height = 192;
  const ng = noise.getContext('2d')!;
  const img = ng.createImageData(192, 192);
  let seed = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed % 256;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ng.putImageData(img, 0, 0);
  return noise;
}
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Textura encima del cuadro y debajo de los textos. `now` es el tiempo del montaje. */
export function texture(g: CanvasRenderingContext2D, kind: Texture, now: number, W: number, H: number, brand: Brand) {
  if (kind === 'none') return;
  const S = Math.min(W, H);
  g.save();
  if (kind === 'grain') {
    const tile = noiseTile();
    const f = Math.floor(now * 24);
    g.globalAlpha = 0.07;
    g.globalCompositeOperation = 'overlay';
    const ox = -Math.floor(rnd(f) * 192);
    const oy = -Math.floor(rnd(f + 9) * 192);
    const scale = Math.max(1, S / 540);
    for (let y = oy; y < H; y += 192 * scale) for (let x = ox; x < W; x += 192 * scale) g.drawImage(tile, x, y, 192 * scale, 192 * scale);
  } else if (kind === 'bokeh') {
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 9; i++) {
      const r = S * (0.05 + 0.07 * rnd(i));
      const x = W * rnd(i + 20) + Math.sin(now * 0.4 + i) * S * 0.04;
      const y = H * rnd(i + 40) - ((now * S * 0.02 * (0.5 + rnd(i))) % (H * 0.2));
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const col = i % 2 ? '255,236,200' : '255,190,220';
      gr.addColorStop(0, `rgba(${col},.22)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === 'beams') {
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i++) {
      const x = W * (0.15 + 0.35 * i) + Math.sin(now * 0.5 + i * 2) * W * 0.08;
      g.save();
      g.translate(x, -H * 0.05);
      g.rotate(0.35);
      const gr = g.createLinearGradient(-S * 0.08, 0, S * 0.08, 0);
      gr.addColorStop(0, 'rgba(255,240,210,0)');
      gr.addColorStop(0.5, `rgba(255,240,210,${0.1 + 0.05 * Math.sin(now * 1.3 + i)})`);
      gr.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = gr;
      g.fillRect(-S * 0.08, 0, S * 0.16, H * 1.4);
      g.restore();
    }
  } else if (kind === 'particles') {
    g.fillStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 40; i++) {
      const speed = 0.03 + 0.05 * rnd(i + 3);
      const y = H - (((now * speed + rnd(i)) % 1) * H * 1.1);
      const x = W * rnd(i + 70) + Math.sin(now + i) * S * 0.015;
      const r = S * (0.002 + 0.004 * rnd(i + 5));
      g.globalAlpha = 0.25 + 0.5 * rnd(i + 8);
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'glow') {
    const gr = g.createRadialGradient(W * 0.5, H * 0.35, S * 0.1, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
    gr.addColorStop(0, `${brand.star}22`);
    gr.addColorStop(0.6, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  g.restore();
}

/** Segundos del cierre con tu usuario al final del video. */
export const OUTRO = 2.6;

/** Cierre: tu usuario aparece, se subraya solo y sale un check (Underline draw + Success check). */
export function outro(g: CanvasRenderingContext2D, left: number, W: number, H: number, brand: Brand) {
  if (left > OUTRO) return;
  const S = Math.min(W, H);
  const p = (OUTRO - left) / OUTRO;
  const a = Math.min(1, p / 0.2);
  g.save();
  g.globalAlpha = a * 0.55;
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.globalAlpha = a;
  const handle = brand.handle || '@dailincreatesugc';
  const fs = S * 0.07;
  g.font = `800 ${fs}px ${fontOf(brand.titleFont).css}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const y = H * 0.46 + (1 - ease(p / 0.3)) * S * 0.04;
  g.fillStyle = '#fff';
  g.fillText(handle, W / 2, y, W * 0.86);
  const tw = Math.min(W * 0.86, g.measureText(handle).width);
  const u = ease((p - 0.25) / 0.35);
  g.strokeStyle = brand.accent;
  g.lineWidth = S * 0.012;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= 20 * u; i++) {
    const x = W / 2 - tw / 2 + (tw * i) / 20;
    const yy = y + fs * 0.72 + Math.sin(i * 0.9) * S * 0.004;
    if (i === 0) g.moveTo(x, yy);
    else g.lineTo(x, yy);
  }
  g.stroke();
  g.font = `600 ${S * 0.04}px ${fontOf(brand.bodyFont).css}`;
  g.globalAlpha = a * ease((p - 0.35) / 0.3);
  g.fillText('Sígueme para más', W / 2, y - fs * 1.15);
  const c = ease((p - 0.55) / 0.3);
  if (c > 0) {
    const cx = W / 2;
    const cy = y + fs * 2.1;
    const r = S * 0.055;
    g.globalAlpha = a;
    g.fillStyle = brand.accent;
    g.beginPath();
    g.arc(cx, cy, r * Math.min(1, c * 1.3), 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = S * 0.012;
    g.beginPath();
    const pts: [number, number][] = [
      [cx - r * 0.45, cy],
      [cx - r * 0.1, cy + r * 0.35],
      [cx + r * 0.5, cy - r * 0.35]
    ];
    g.moveTo(...pts[0]);
    if (c > 0.3) g.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * Math.min(1, (c - 0.3) / 0.3), pts[0][1] + (pts[1][1] - pts[0][1]) * Math.min(1, (c - 0.3) / 0.3));
    if (c > 0.6) g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * ((c - 0.6) / 0.4), pts[1][1] + (pts[2][1] - pts[1][1]) * ((c - 0.6) / 0.4));
    g.stroke();
  }
  g.restore();
}

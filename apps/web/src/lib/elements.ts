/** Elementos encima del video: pantallas (foto o video), tarjetas de texto y stickers, cada uno con su entrada y su salida. */
import { getFile, putFile } from './mediastore';
import { ensureDrive, getClip, putClip } from './clipcache';
import { ensureProjectFolder, uploadFile } from './drive';
import { fontOf } from './substyle';
import type { Brand } from './design';

/** `file` = copia en este dispositivo; `drive` = copia en tu Drive. Nada de esto va a Supabase. */
export type MediaRef = { file?: string; drive?: string; mime: string; name: string };
export type El = {
  id: string;
  kind: 'screen' | 'card' | 'sticker';
  name: string;
  /** Segundos del video final. */
  from: number;
  to: number;
  /** Centro y ancho, en % del cuadro. */
  x: number;
  y: number;
  w: number;
  media?: MediaRef;
  text?: string;
  color?: string;
  anim: 'pop' | 'up' | 'fade' | 'none';
  /** Sonido suave al aparecer. */
  pop: boolean;
};
export type Loaded = { blob: Blob; url: string; img?: HTMLImageElement; video?: HTMLVideoElement; w: number; h: number };

export async function stash(file: Blob, name: string, mime = file.type): Promise<MediaRef> {
  const f = await putFile('el', name, file);
  return { file: f.id, mime, name };
}
/** Copia a tu Drive en segundo plano: así se abre en otro dispositivo. Devuelve el id o null si Drive no está conectado. */
export async function toDrive(blob: Blob, ref: MediaRef, project: string): Promise<string | null> {
  try {
    await ensureDrive(false);
    const up = await uploadFile(new File([blob], ref.name, { type: ref.mime }), `elemento_${ref.name}`, await ensureProjectFolder(project || 'Elementos'), () => undefined);
    void putClip(up.id, blob);
    return up.id;
  } catch {
    return null;
  }
}
export async function fetchMedia(m: MediaRef): Promise<Blob> {
  const f = m.file ? await getFile(m.file).catch(() => undefined) : undefined;
  if (f) return f.blob;
  if (m.drive) return getClip(m.drive, m.mime, false);
  throw new Error(`«${m.name}» solo está en el dispositivo donde lo subiste.`);
}
export async function loadMedia(m: MediaRef): Promise<Loaded> {
  const blob = await fetchMedia(m);
  const url = URL.createObjectURL(blob);
  if (m.mime.startsWith('video/')) {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    await new Promise<void>((res) => {
      const t = setTimeout(res, 8000);
      v.onloadeddata = () => {
        clearTimeout(t);
        res();
      };
      v.onerror = () => {
        clearTimeout(t);
        res();
      };
      v.load();
    });
    if (!v.videoWidth) throw new Error(`No pude abrir «${m.name}».`);
    return { blob, url, video: v, w: v.videoWidth, h: v.videoHeight };
  }
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {
    throw new Error(`No pude abrir «${m.name}».`);
  });
  return { blob, url, img, w: img.naturalWidth, h: img.naturalHeight };
}

export const activeAt = (e: El, now: number) => now >= e.from && now < e.to;
/** Segundo del video de encima que toca en `now` (se queda en el último cuadro si se acaba). */
export const innerTime = (e: El, l: Loaded, now: number) => Math.min(Math.max(0, now - e.from), Math.max(0, (l.video?.duration || 0) - 0.06));

const back = (x: number) => {
  const p = Math.min(1, Math.max(0, x));
  return 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);
};
const out3 = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export function drawEl(g: CanvasRenderingContext2D, e: El, src: CanvasImageSource | null, size: { w: number; h: number } | null, now: number, W: number, H: number, brand: Brand) {
  if (!activeAt(e, now)) return;
  const inn = (now - e.from) / 0.32;
  const leave = Math.min(1, (e.to - now) / 0.18);
  const S = Math.min(W, H);
  const bw = (W * e.w) / 100;
  g.save();
  g.globalAlpha = Math.min(1, e.anim === 'none' ? 1 : inn * 1.6) * leave;
  g.translate((W * e.x) / 100, (H * e.y) / 100 + (e.anim === 'up' ? (1 - out3(inn)) * H * 0.08 : 0));
  const k = e.anim === 'pop' ? 0.7 + 0.3 * back(inn) : 1;
  g.scale(k, k);
  if (e.kind === 'card') {
    const text = (e.text ?? '').trim();
    if (text) {
      const f = fontOf(brand.titleFont);
      const lines = text.split('\n').slice(0, 5);
      let fs = S * 0.06;
      g.font = `${f.weight} ${fs}px ${f.css}`;
      const wide = Math.max(...lines.map((l) => g.measureText(l).width), 1);
      fs *= Math.min(2.4, (bw - fs * 1.4) / wide);
      g.font = `${f.weight} ${fs}px ${f.css}`;
      const h = fs * 1.22 * lines.length + fs * 0.9;
      g.shadowColor = 'rgba(0,0,0,.3)';
      g.shadowBlur = S * 0.03;
      g.shadowOffsetY = S * 0.01;
      g.fillStyle = e.color ?? '#FFF1A8';
      g.beginPath();
      g.roundRect(-bw / 2, -h / 2, bw, h, Math.min(h / 2, S * 0.045));
      g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = dark(e.color ?? '#FFF1A8') ? '#fff' : '#17131c';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.22));
    }
  } else if (src && size) {
    const bh = (bw * size.h) / size.w;
    if (e.kind === 'screen') {
      const r = S * 0.03;
      g.shadowColor = 'rgba(0,0,0,.42)';
      g.shadowBlur = S * 0.045;
      g.shadowOffsetY = S * 0.014;
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(-bw / 2, -bh / 2, bw, bh, r);
      g.fill();
      g.shadowColor = 'transparent';
      g.clip();
    }
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, -bw / 2, -bh / 2, bw, bh);
  }
  g.restore();
}
function dark(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 130;
}

/** «Pop» suave hecho en el dispositivo (sin archivos ni licencias). */
export function popSound(ctx: BaseAudioContext, out: AudioNode, at: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(820, at);
  o.frequency.exponentialRampToValueAtTime(260, at + 0.09);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.2, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + 0.15);
}

/**
 * Recorte de personas en el dispositivo (MediaPipe, sin servidor ni costo).
 * Se carga bajo demanda desde jsDelivr la primera vez que se usa; después queda en caché.
 */
const BUNDLE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Seg = any;
let lib: Promise<any> | null = null;
const segs: Record<string, Promise<Seg>> = {};

function loadLib(): Promise<any> {
  if (!lib) {
    const url = BUNDLE;
    lib = import(/* @vite-ignore */ url).catch((e) => {
      lib = null;
      throw e;
    });
  }
  return lib;
}

async function getSeg(mode: 'IMAGE' | 'VIDEO'): Promise<Seg> {
  if (!segs[mode]) {
    segs[mode] = (async () => {
      const m = await loadLib();
      const fileset = await m.FilesetResolver.forVisionTasks(WASM);
      const make = (delegate: 'GPU' | 'CPU') =>
        m.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL, delegate },
          runningMode: mode,
          outputCategoryMask: false,
          outputConfidenceMasks: true
        });
      try {
        return await make('GPU');
      } catch {
        return await make('CPU');
      }
    })().catch((e) => {
      delete segs[mode];
      throw e;
    });
  }
  return segs[mode];
}

type Mask = { data: Float32Array; width: number; height: number };

function readMask(result: any): Mask | null {
  const list = result?.confidenceMasks as any[] | undefined;
  if (!list || !list.length) return null;
  const m = list[list.length - 1];
  const out: Mask = { data: new Float32Array(m.getAsFloat32Array()), width: m.width, height: m.height };
  try {
    result.close?.();
  } catch {
    /* ignorar */
  }
  return out;
}

/** Algunas versiones del modelo devuelven la persona como 0 y el fondo como 1: se detecta con el centro vs. el borde. */
function orient(mk: Mask): boolean {
  const { data, width: w, height: h } = mk;
  let c = 0;
  let cn = 0;
  let e = 0;
  let en = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const v = data[y * w + x];
      const inC = x > w * 0.3 && x < w * 0.7 && y > h * 0.3 && y < h * 0.7;
      const inE = x < w * 0.12 || x > w * 0.88 || y < h * 0.12;
      if (inC) {
        c += v;
        cn++;
      } else if (inE) {
        e += v;
        en++;
      }
    }
  }
  if (cn && en && c / cn < e / en) {
    for (let i = 0; i < data.length; i++) data[i] = 1 - data[i];
    return true;
  }
  return false;
}

const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, (v - 0.35) / 0.4));
  return t * t * (3 - 2 * t);
};

/** Dibuja la máscara como canal alfa en un canvas del tamaño de la máscara. */
function maskCanvas(mk: Mask, into?: HTMLCanvasElement): HTMLCanvasElement {
  const c = into ?? document.createElement('canvas');
  c.width = mk.width;
  c.height = mk.height;
  const g = c.getContext('2d')!;
  const img = g.createImageData(mk.width, mk.height);
  for (let i = 0; i < mk.data.length; i++) {
    img.data[i * 4 + 3] = Math.round(smooth(mk.data[i]) * 255);
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Quita el fondo de una foto con una persona y devuelve un PNG con transparencia. */
export async function cutoutPerson(src: Blob, maxSide = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(src);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const g = base.getContext('2d')!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const seg = await getSeg('IMAGE');
  const mk = readMask(seg.segment(base));
  if (!mk) throw new Error('No se pudo detectar a la persona.');
  orient(mk);
  const mc = maskCanvas(mk);
  g.globalCompositeOperation = 'destination-in';
  g.imageSmoothingQuality = 'high';
  g.drawImage(mc, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  return new Promise((res, rej) => base.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo guardar la imagen.'))), 'image/png'));
}

/** Quita un fondo liso (blanco, de color) desde los bordes. tol de 4 a 120. */
export async function cutoutFlat(src: Blob, tol: number, maxSide = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(src);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  const bg = [0, 1, 2].map((ch) => corners.reduce((s, p) => s + d[p + ch], 0) / 4);
  const dist = (p: number) => Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]);
  const t = tol * 1.7;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const i = y * w + x;
    if (seen[i]) return;
    if (dist(i * 4) > t) return;
    seen[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length) {
    const i = stack.pop() as number;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  // borra el fondo y suaviza el borde un píxel
  for (let i = 0; i < seen.length; i++) {
    if (seen[i]) d[i * 4 + 3] = 0;
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (seen[i]) continue;
      if (seen[i - 1] || seen[i + 1] || seen[i - w] || seen[i + w]) d[i * 4 + 3] = 150;
    }
  }
  g.putImageData(img, 0, 0);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo guardar la imagen.'))), 'image/png'));
}

/** Recorte de persona cuadro a cuadro sobre un video (para texto detrás de ti). */
export class VideoCutout {
  private seg: Seg = null;
  private mask = document.createElement('canvas');
  private out = document.createElement('canvas');
  private flip: boolean | null = null;
  private last = 0;
  ready = false;
  failed = false;

  async init(): Promise<void> {
    try {
      this.seg = await getSeg('VIDEO');
      this.ready = true;
    } catch {
      this.failed = true;
    }
  }

  /** Devuelve un canvas W×H con solo la persona del cuadro actual, o null si no está lista. */
  frame(v: HTMLVideoElement | HTMLCanvasElement, W: number, H: number, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
    if (!this.ready || !(v instanceof HTMLVideoElement ? v.videoWidth : v.width)) return null;
    let ts = performance.now();
    if (ts <= this.last) ts = this.last + 1;
    this.last = ts;
    let mk: Mask | null = null;
    try {
      mk = readMask(this.seg.segmentForVideo(v, ts));
    } catch {
      return null;
    }
    if (!mk) return null;
    if (this.flip === null) this.flip = orient(mk);
    else if (this.flip) for (let i = 0; i < mk.data.length; i++) mk.data[i] = 1 - mk.data[i];
    maskCanvas(mk, this.mask);
    if (this.out.width !== W || this.out.height !== H) {
      this.out.width = W;
      this.out.height = H;
    }
    const g = this.out.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.drawImage(v, x, y, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(this.mask, x, y, w, h);
    g.globalCompositeOperation = 'source-over';
    return this.out;
  }
}

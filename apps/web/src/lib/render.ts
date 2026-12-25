/**
 * Crea el MP4 cuadro por cuadro en el dispositivo (WebCodecs), sin reproducir el video.
 * No depende de que el iPhone cargue a tiempo cada clip: no quedan pantallazos negros ni se traba.
 */
import { segLen, speedOf, type Seg } from './segments';
import { stretch } from './stretch';
import { popSound } from './elements';
import { extractAdts } from './audiotrack';

export type RenderItem = { blob: Blob; url: string; name: string; segs: Seg[]; /** Se lee entero, con su propia forma (grabación dentro del iPhone). */ whole?: boolean };
export type RenderInput = {
  items: RenderItem[];
  W: number;
  H: number;
  fit: 'cover' | 'contain';
  voice: AudioBuffer | null;
  clipVol: number;
  /** Música de fondo: baja sola en los momentos de `talk`. */
  music?: { buffer: AudioBuffer; vol: number; talk: { from: number; to: number }[] } | null;
  /** Segundos donde suena un «pop» suave (cuando los efectos de sonido están apagados). */
  pops?: number[];
  /** Capa de efectos: recibe la voz sola y la mezcla completa, y devuelve solo los sonidos. La voz no se toca. */
  sfx?: (voice: Float32Array, base: Float32Array[]) => Float32Array;
  /** Crea solo los primeros segundos (la prueba antes del video completo). */
  limit?: number;
  /** Prepara los videos que van encima antes de dibujar el cuadro del segundo `now`. */
  prep?: (now: number) => Promise<void>;
  /** Dibuja subtítulos y titular encima del cuadro ya colocado. */
  overlay: (g: CanvasRenderingContext2D, frame: HTMLCanvasElement, idx: number, t: number, voiceT: number | null) => void;
  /** Coloca el cuadro con efectos (zoom, destello). Si no viene, se dibuja tal cual. */
  place?: (g: CanvasRenderingContext2D, src: CanvasImageSource, idx: number, t: number) => void;
  onProgress: (p: number) => void;
  isCancelled: () => boolean;
  /** Segundo intento con menos carga para el teléfono. */
  light?: boolean;
};

const FPS = 30;
// Cada toma se lee más grande que el video final: así los zooms no la ablandan.
const OVER = 1.25;
const RATE = 48000;

/** Junta el video en pedazos que el navegador puede guardar fuera de la memoria. */
function blobWriter() {
  let file = new Blob([]);
  const stream = new WritableStream<{ type: 'write'; data: Uint8Array<ArrayBuffer>; position: number }>({
    write({ data, position }) {
      const piece = new Blob([data]);
      if (position === file.size) file = new Blob([file, piece]);
      else if (position < file.size) file = new Blob([file.slice(0, position), piece, file.slice(position + data.byteLength)]);
      else file = new Blob([file, new Uint8Array(position - file.size), piece]);
    }
  });
  return { stream, blob: () => new Blob([file], { type: 'video/mp4' }) };
}

/** Los dos lados en uno solo, para medir la voz. */
export function mono(b: AudioBuffer): Float32Array {
  const [l, r] = [b.getChannelData(0), b.getChannelData(b.numberOfChannels - 1)];
  return l.map((x, i) => (x + r[i]) / 2);
}

/** Cuánto baja la música cuando hablas. */
export const DUCK = 0.28;
type Source = { at: (times: number[]) => AsyncGenerator<CanvasImageSource | null, void, unknown>; close: () => void };

/** Tamaño real de la grabación, sin pasar de lo que el iPhone del video necesita. */
function wholeSize(w: number, h: number): [number, number] {
  const k = Math.min(1, 1300 / Math.min(w, h));
  return [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2];
}

/** Si el navegador no puede abrir el video cuadro por cuadro, se avanza un <video> a cada instante. */
async function videoSource(it: RenderItem, W: number, H: number, fit: 'cover' | 'contain'): Promise<Source> {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  const wait = (ev: string, ms: number) =>
    new Promise<boolean>((res) => {
      const end = (ok: boolean) => {
        clearTimeout(timer);
        v.removeEventListener(ev, yes);
        res(ok);
      };
      const yes = () => end(true);
      const timer = setTimeout(() => end(false), ms);
      v.addEventListener(ev, yes);
    });
  const ready = wait('loadeddata', 15000);
  v.src = it.url;
  v.load();
  if (!(await ready) || !v.videoWidth) throw new Error(`No pude abrir el clip ${it.name}. Quítalo del montaje o súbelo de nuevo.`);
  if (it.whole) [W, H] = wholeSize(v.videoWidth, v.videoHeight);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const sc = (fit === 'cover' ? Math.max : Math.min)(W / v.videoWidth, H / v.videoHeight);
  const w = v.videoWidth * sc;
  const h = v.videoHeight * sc;
  return {
    async *at(times) {
      for (const t of times) {
        if (Math.abs(v.currentTime - t) > 0.001) {
          const sought = wait('seeked', 4000);
          v.currentTime = t;
          await sought;
        }
        g.fillStyle = '#0b0b0b';
        g.fillRect(0, 0, W, H);
        g.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
        yield c;
      }
    },
    close() {
      v.removeAttribute('src');
      v.load();
    }
  };
}

/** Las piezas que leen y crean videos. Se piden al abrir Montaje y quedan en memoria, aunque se publique otra versión mientras editas. */
let engine: Promise<typeof import('mediabunny')> | null = null;
let aac: Promise<typeof import('@mediabunny/aac-encoder')> | null = null;
function old(e: unknown): never {
  window.dispatchEvent(new Event('dc:old-version'));
  throw Object.assign(new Error('No se pudo cargar una pieza de tu Centro: hay una versión nueva o se cortó la señal. Tu edición está guardada: toca «Actualizar» y sigue donde la dejaste.'), { cause: e });
}
export function loadEngine() {
  engine ??= import('mediabunny').catch((e) => {
    engine = null;
    return old(e);
  });
  return engine;
}
/** El sonido: algunos iPhone no lo saben crear solos y necesitan esta pieza aparte. */
export async function loadSound(): Promise<void> {
  const mb = await loadEngine();
  if (await mb.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192_000 })) return;
  aac ??= import('@mediabunny/aac-encoder').then((m) => {
    m.registerAacEncoder();
    return m;
  }).catch((e) => {
    aac = null;
    return old(e);
  });
  await aac;
}

export async function openClip(it: RenderItem, W: number, H: number, fit: 'cover' | 'contain'): Promise<Source> {
  const mb = await loadEngine();
  const input = new mb.Input({ source: new mb.BlobSource(it.blob), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (track && (await track.canDecode())) {
      const first = await track.getFirstTimestamp();
      if (it.whole) [W, H] = wholeSize(track.displayWidth, track.displayHeight);
      const sink = new mb.CanvasSink(track, { width: W, height: H, fit, poolSize: 2 });
      return {
        async *at(times) {
          for await (const f of sink.canvasesAtTimestamps(times.map((t) => Math.max(t, first)))) yield f?.canvas ?? null;
        },
        close: () => input.dispose()
      };
    }
  } catch { /* se intenta con el reproductor normal */ }
  input.dispose();
  return videoSource(it, W, H, fit);
}

async function clipAudio(ctx: OfflineAudioContext, blob: Blob): Promise<AudioBuffer | null> {
  const buf = await blob.arrayBuffer();
  const adts = extractAdts(buf);
  for (const b of adts ? [adts, buf] : [buf]) {
    try {
      return await ctx.decodeAudioData(b);
    } catch { /* clip sin sonido o formato que no se puede leer */ }
  }
  return null;
}

const cutsOf = (items: RenderItem[]) => items.flatMap((it, i) => it.segs.filter((s) => s.keep && s.end > s.start).map((s) => ({ i, start: s.start, speed: speedOf(s), len: segLen(s), vol: s.vol ?? 1 })));

/** Los clips (al volumen elegido) y la voz encima, sin música ni efectos. Null si se canceló. */
export async function voiceMix(o: Pick<RenderInput, 'items' | 'voice' | 'clipVol' | 'isCancelled'>, total: number): Promise<AudioBuffer | null> {
  const mix = new OfflineAudioContext(2, Math.max(1, Math.ceil(total * RATE)), RATE);
  const cuts = cutsOf(o.items);
  if (o.clipVol > 0) {
    const gain = mix.createGain();
    gain.gain.value = o.clipVol;
    gain.connect(mix.destination);
    let off = 0;
    // Un clip puede salir en varios lugares del video: su sonido se lee una vez y se suelta al terminar de usarlo.
    const read = new Map<Blob, AudioBuffer | null>();
    for (let i = 0; i < o.items.length; i++) {
      const mine = cuts.filter((c) => c.i === i);
      if (off >= total) break;
      const blob = o.items[i].blob;
      if (mine.some((c) => c.vol > 0) && !read.has(blob)) read.set(blob, await clipAudio(mix, blob));
      const audio = read.get(blob) ?? null;
      if (!o.items.some((x, j) => j > i && x.blob === blob)) read.delete(blob);
      if (o.isCancelled()) return null;
      for (const c of mine) {
        if (audio && c.start < audio.duration && c.vol > 0) {
          const n = mix.createBufferSource();
          // Cada corte entra y sale en centésimas de segundo: sin chasquidos.
          const cut = mix.createGain();
          const soft = Math.min(0.015, c.len / 4);
          cut.gain.setValueAtTime(0, off);
          cut.gain.linearRampToValueAtTime(c.vol, off + soft);
          cut.gain.setValueAtTime(c.vol, Math.max(off + soft, off + c.len - soft));
          cut.gain.linearRampToValueAtTime(0, off + c.len);
          n.connect(cut).connect(gain);
          if (c.speed === 1) {
            n.buffer = audio;
            n.start(off, c.start, c.len);
          } else {
            // Más lento o más rápido sin que la voz cambie de tono.
            n.buffer = stretch(mix, audio, c.start, c.len, c.speed);
            n.start(off, 0, c.len);
          }
        }
        off += c.len;
      }
    }
  }
  if (o.voice) {
    const n = mix.createBufferSource();
    n.buffer = o.voice;
    n.connect(mix.destination);
    n.start();
  }
  return mix.startRendering();
}

/** Devuelve null si se canceló. */
export async function renderMontage(o: RenderInput): Promise<Blob | null> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Este navegador no puede crear el video. Actualiza tu iPhone o iPad e inténtalo otra vez.');
  const mb = await loadEngine();
  const cuts = cutsOf(o.items);
  const clipsDur = cuts.reduce((a, c) => a + c.len, 0);
  if (!cuts.length) throw new Error('No quedó ningún clip para exportar.');
  const total = Math.min(o.limit ?? Infinity, Math.max(clipsDur, o.voice?.duration ?? 0));
  const frames = Math.max(1, Math.round(total * FPS));
  const over = o.light ? 1 : OVER;

  // Alta calidad para que TikTok e Instagram partan de una buena copia. En videos largos baja un poco
  // para que el archivo quepa en la memoria del teléfono (unos 160 MB), nunca a menos de 12 Mbps.
  const want = o.light ? 10e6 : Math.round(Math.min(24e6, Math.max(12e6, (160e6 * 8) / total)));
  let bitrate = 0;
  for (const b of [want, 16e6, 12e6, 8e6]) if (!bitrate && b <= want && (await mb.canEncodeVideo('avc', { width: o.W, height: o.H, bitrate: b, latencyMode: 'quality' }))) bitrate = b;
  if (!bitrate) throw new Error('Este dispositivo no puede crear el video en este tamaño. Elige otro tamaño arriba.');
  await loadSound();

  // Primero la voz tal cual (clips y voz encima); después, música y efectos aparte.
  const dry = await voiceMix(o, total);
  if (!dry) return null;
  const mix = new OfflineAudioContext(2, dry.length, RATE);
  const plain = mix.createBufferSource();
  plain.buffer = dry;
  plain.connect(mix.destination);
  plain.start();
  if (o.music && o.music.vol > 0) {
    const n = mix.createBufferSource();
    const m = mix.createGain();
    n.buffer = o.music.buffer;
    n.loop = true;
    const { vol, talk } = o.music;
    m.gain.setValueAtTime(vol, 0);
    for (const x of talk) {
      m.gain.setTargetAtTime(vol * DUCK, Math.max(0, x.from - 0.12), 0.08);
      m.gain.setTargetAtTime(vol, x.to + 0.1, 0.25);
    }
    const end = mix.createGain();
    end.gain.setValueAtTime(1, Math.max(0, total - 1.2));
    end.gain.linearRampToValueAtTime(0, total);
    n.connect(m).connect(end).connect(mix.destination);
    n.start(0);
  }
  for (const p of o.pops ?? []) if (p < total) popSound(mix, mix.destination, p);
  const sound = await mix.startRendering();
  if (o.sfx) {
    const chans = [0, 1].map((c) => sound.getChannelData(c));
    const layer = o.sfx(mono(dry), chans);
    for (const c of chans) for (let i = 0; i < c.length; i++) c[i] += layer[i];
  }

  const canvas = document.createElement('canvas');
  canvas.width = o.W;
  canvas.height = o.H;
  const g = canvas.getContext('2d')!;
  // Último cuadro limpio (sin textos): se repite si la voz dura más que los clips.
  const hold = document.createElement('canvas');
  hold.width = o.W;
  hold.height = o.H;
  const hg = hold.getContext('2d')!;
  hg.imageSmoothingQuality = 'high';
  hg.fillStyle = '#0b0b0b';
  hg.fillRect(0, 0, o.W, o.H);

  // Los videos largos se escriben por pedazos: tenerlos enteros en memoria tumba el navegador del teléfono.
  const big = (bitrate * total) / 8 > 45e6;
  const mem = new mb.BufferTarget();
  const disk = blobWriter();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: big ? false : 'in-memory' }), target: big ? new mb.StreamTarget(disk.stream, { chunked: true, chunkSize: 4 * 1024 * 1024 }) : mem });
  const video = new mb.CanvasSource(canvas, { codec: 'avc', bitrate, latencyMode: 'quality', keyFrameInterval: 1 });
  const audio = new mb.AudioBufferSource({ codec: 'aac', bitrate: 192_000 });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);

  let n = 0;
  let open: Source | null = null;
  const put = async (src: CanvasImageSource | null, idx: number, t: number) => {
    if (src && o.place) {
      hg.fillStyle = '#0b0b0b';
      hg.fillRect(0, 0, o.W, o.H);
      o.place(hg, src, idx, t);
    } else if (src) hg.drawImage(src, 0, 0, o.W, o.H);
    g.drawImage(hold, 0, 0);
    await o.prep?.(n / FPS);
    o.overlay(g, hold, idx, t, o.voice ? n / FPS : null);
    await video.add(n / FPS, 1 / FPS);
    n++;
    if (n % 5 === 0) o.onProgress(Math.min(0.99, n / frames));
  };
  try {
    await output.start();
    const addSound = audio.add(sound).then(() => audio.close());
    addSound.catch(() => undefined);
    let off = 0;
    let k = 0;
    for (let i = 0; i < o.items.length; i++) {
      const plan: number[] = [];
      for (const c of cuts.filter((x) => x.i === i)) {
        for (; k / FPS < off + c.len - 1e-6 && k < frames; k++) plan.push(c.start + Math.max(0, k / FPS - off) * c.speed);
        off += c.len;
      }
      if (!plan.length) continue;
      open = await openClip(o.items[i], Math.round(o.W * over), Math.round(o.H * over), o.fit);
      let j = 0;
      for (let tries = 0; j < plan.length; tries++) {
        try {
          for await (const f of open.at(plan.slice(j))) {
            if (o.isCancelled()) {
              await output.cancel();
              return null;
            }
            await put(f, i, plan[j++]);
          }
          break;
        } catch (e) {
          // Si el teléfono suelta el lector a la mitad, se sigue desde ese cuadro; la segunda vez, con el reproductor normal.
          if (tries > 1 || o.isCancelled()) throw new Error(`Se cortó en el clip ${o.items[i].name}: ${(e as Error).message}`);
          open.close();
          await new Promise((r) => setTimeout(r, 400));
          open = await (tries ? videoSource : openClip)(o.items[i], Math.round(o.W * over), Math.round(o.H * over), o.fit);
        }
      }
      open.close();
      open = null;
    }
    const last = cuts[cuts.length - 1];
    while (n < frames) {
      if (o.isCancelled()) {
        await output.cancel();
        return null;
      }
      await put(null, last.i, last.start + last.len * last.speed);
    }
    video.close();
    await addSound;
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    open?.close();
  }
  o.onProgress(1);
  if (big) return disk.blob();
  if (!mem.buffer) throw new Error('El video quedó vacío. Inténtalo otra vez.');
  return new Blob([mem.buffer], { type: 'video/mp4' });
}

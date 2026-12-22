/** Convierte una diapositiva animada en MP4, cuadro por cuadro y en el dispositivo. Usa el mismo dibujo que la vista previa. */
import { SIZES, loadDocAll, renderSlideOf, secsOf, stack, visibleOn, type Doc, type ImgCache } from './design';
import { popSound } from './elements';
import { loadEngine, loadSound } from './render';

const FPS = 30;
const RATE = 48000;
export type VideoOpts = { pops: boolean; onProgress: (p: number) => void; isCancelled: () => boolean };

/** Devuelve null si se canceló. */
export async function slideVideo(d: Doc, i: number, cache: ImgCache, o: VideoOpts): Promise<Blob | null> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Este navegador no puede crear el video. Actualiza tu iPhone o iPad e inténtalo otra vez.');
  const mb = await loadEngine();
  await loadSound();
  await loadDocAll(d, cache);
  const { w: W, h: H } = SIZES[d.size];
  let bitrate = 0;
  for (const b of [12e6, 8e6, 5e6]) if (!bitrate && (await mb.canEncodeVideo('avc', { width: W, height: H, bitrate: b, latencyMode: 'quality' }))) bitrate = b;
  if (!bitrate) throw new Error('Este dispositivo no puede crear el video en este tamaño. Prueba con otro tamaño.');
  const dur = secsOf(d.slides[i]);
  const list = visibleOn(d, i, cache.get, stack(d));

  // Siempre lleva pista de sonido, aunque sea en silencio: algunas apps rechazan los videos sin ella.
  const mix = new OfflineAudioContext(2, Math.ceil(dur * RATE), RATE);
  const last: number[] = [];
  if (o.pops) for (const { l } of list) {
    const at = l.fx?.at ?? 0;
    if (!l.fx || at >= dur || last.some((x) => Math.abs(x - at) < 0.05)) continue;
    last.push(at);
    popSound(mix, mix.destination, at);
  }
  const sound = await mix.startRendering();

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const mem = new mb.BufferTarget();
  const out = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: mem });
  const video = new mb.CanvasSource(c, { codec: 'avc', bitrate, latencyMode: 'quality', keyFrameInterval: 1 });
  const audio = new mb.AudioBufferSource({ codec: 'aac', bitrate: 128_000 });
  out.addVideoTrack(video, { frameRate: FPS });
  out.addAudioTrack(audio);
  try {
    await out.start();
    const adding = audio.add(sound).then(() => audio.close());
    adding.catch(() => undefined);
    const frames = Math.round(dur * FPS);
    for (let n = 0; n < frames; n++) {
      if (o.isCancelled()) {
        await out.cancel();
        return null;
      }
      renderSlideOf(g, d, i, cache.get, false, list, { t: n / FPS, dur });
      await video.add(n / FPS, 1 / FPS);
      if (n % 5 === 0) {
        o.onProgress(n / frames);
        // Deja respirar a la pantalla para que el avance se vea.
        await new Promise((r) => setTimeout(r));
      }
    }
    video.close();
    await adding;
    await out.finalize();
  } catch (e) {
    await out.cancel().catch(() => undefined);
    throw e;
  } finally {
    // Safari no suelta la memoria del lienzo hasta que queda en cero.
    c.width = 0;
    c.height = 0;
  }
  if (!mem.buffer) throw new Error('El video quedó vacío. Inténtalo otra vez.');
  o.onProgress(1);
  return new Blob([mem.buffer], { type: 'video/mp4' });
}

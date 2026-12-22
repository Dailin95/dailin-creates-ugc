/** Lee el texto de una imagen en el dispositivo (Tesseract, gratis). El lector pesa unos 6 MB y se baja solo la primera vez que se usa. */
import type { Worker as Tess } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import langUrl from '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz?url';

let ready: Promise<Tess> | null = null;
let idle = 0;
const abs = (u: string) => new URL(u, location.href).href;
async function start(): Promise<Tess> {
  const { createWorker, PSM } = await import('tesseract.js');
  // Tesseract le agrega «/spa.traineddata.gz» a la carpeta: con «?f=» sigue apuntando al archivo publicado con la app.
  const w = await createWorker('spa', 1, { workerPath: abs(workerUrl), corePath: abs(coreUrl), langPath: `${abs(langUrl)}?f=`, workerBlobURL: false, cacheMethod: 'none' });
  await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
  return w;
}
/** Si el lector no responde, se suelta y se avisa: nunca se queda pensando para siempre. */
const inTime = <T,>(p: Promise<T>, ms: number) => {
  let t = 0;
  return Promise.race([p, new Promise<T>((_, bad) => (t = window.setTimeout(() => bad(new Error('El lector de texto no respondió. Prueba otra vez.')), ms)))]).finally(() => window.clearTimeout(t));
};
export type Line = { text: string; conf: number; y: number; h: number };
async function read(c: HTMLCanvasElement): Promise<Line[]> {
  window.clearTimeout(idle);
  ready ??= start();
  try {
    const { data } = await inTime((await inTime(ready, 90000)).recognize(c, {}, { blocks: true, text: false }), 60000);
    return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => {
      const words = l.words.filter((w) => w.confidence >= 55);
      return { text: words.map((w) => w.text).join(' ').trim(), conf: words.reduce((a, w) => a + w.confidence, 0) / Math.max(1, words.length), y: l.bbox.y0 / c.height, h: (l.bbox.y1 - l.bbox.y0) / c.height };
    }).filter((l) => l.text);
  } catch (e) {
    ready = null;
    throw e;
  } finally {
    // Suelta la memoria cuando se deja de usar: el iPhone la necesita para el editor.
    idle = window.setTimeout(() => {
      const w = ready;
      ready = null;
      void w?.then((x) => x.terminate()).catch(() => undefined);
    }, 60000);
  }
}
/** Pinta la imagen; con `white`, deja en negro solo lo blanco (letras blancas sobre una foto, como en TikTok e Instagram). */
function paint(src: CanvasImageSource, sw: number, sh: number, W: number, white: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.round((sh / sw) * W);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, c.width, c.height);
  if (white) {
    const im = g.getImageData(0, 0, c.width, c.height);
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const lo = Math.min(d[i], d[i + 1], d[i + 2]);
      const v = lo > 238 ? 0 : lo < 200 ? 255 : Math.round((255 * (238 - lo)) / 38);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    g.putImageData(im, 0, 0);
  }
  return c;
}
/** Dos lecturas: la imagen tal cual y solo sus letras blancas. */
export async function readImage(src: CanvasImageSource, w: number, h: number): Promise<[Line[], Line[]]> {
  const W = Math.min(1500, Math.max(1080, w));
  const out: [Line[], Line[]] = [[], []];
  for (const k of [0, 1] as const) {
    const c = paint(src, w, h, W, k === 1);
    out[k] = await read(c);
    c.width = c.height = 0;
  }
  return out;
}

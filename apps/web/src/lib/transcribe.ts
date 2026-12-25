import { downloadDriveFile } from './drive';
import { extractAdts } from './audiotrack';

export type Chunk = { start: number; end: number; text: string };
export type Transcript = { language: string; text: string; chunks: Chunk[] };

/** Audio de un video (mp4/mov) a mono 16 kHz, que es lo que pide Whisper. */
async function toMono16k(buf: ArrayBuffer): Promise<Float32Array> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    // Primero solo la pista de audio (liviana); si no se puede separar, se intenta con el archivo completo.
    const adts = extractAdts(buf);
    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(adts ?? buf);
    } catch {
      if (!adts) throw new Error('No pude leer el audio de este video. Prueba subirlo de nuevo en formato MP4 o revisa que tenga sonido.');
      decoded = await ctx.decodeAudioData(buf);
    }
    const length = Math.max(1, Math.ceil(decoded.duration * 16000));
    const off = new OfflineAudioContext(1, length, 16000);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return rendered.getChannelData(0);
  } finally {
    void ctx.close();
  }
}

export async function transcribeDriveClip(
  driveId: string,
  language: 'spanish' | 'english',
  onStatus: (s: string) => void
): Promise<Transcript> {
  onStatus('Descargando el clip de Drive…');
  return transcribeAudio(await downloadDriveFile(driveId), language, onStatus);
}

/** Transcribe un audio o video que ya está en el dispositivo. */
export async function transcribeAudio(raw: ArrayBuffer, language: 'spanish' | 'english', onStatus: (s: string) => void): Promise<Transcript> {
  onStatus('Preparando el audio…');
  const audio = await toMono16k(raw);
  let sum = 0;
  for (let i = 0; i < audio.length; i += 16) sum += audio[i] * audio[i];
  const rms = Math.sqrt(sum / Math.max(1, Math.floor(audio.length / 16)));
  if (rms < 0.002) throw new Error('Este clip casi no tiene audio. Revisa que el video se haya grabado con sonido.');

  return new Promise<Transcript>((resolve, reject) => {
    const worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
    const files = new Map<string, number>();
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; p?: { status?: string; file?: string; progress?: number }; out?: { text?: string; chunks?: { text: string; timestamp: [number, number | null] }[] }; message?: string };
      if (m.type === 'progress' && m.p) {
        if (m.p.status === 'progress' && m.p.file) {
          files.set(m.p.file, m.p.progress ?? 0);
          const vals = [...files.values()];
          const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
          onStatus(`Descargando el modelo de voz (solo la primera vez)… ${Math.round(avg)}%`);
        }
      } else if (m.type === 'working') {
        onStatus('Transcribiendo… puede tardar un poco. Mantén la pantalla abierta.');
      } else if (m.type === 'done' && m.out) {
        worker.terminate();
        const chunks: Chunk[] = (m.out.chunks ?? []).map((c) => ({
          start: c.timestamp[0] ?? 0,
          end: c.timestamp[1] ?? c.timestamp[0] ?? 0,
          text: c.text.trim()
        }));
        resolve({ language, text: (m.out.text ?? '').trim(), chunks });
      } else if (m.type === 'error') {
        worker.terminate();
        reject(new Error(m.message ?? 'Falló la transcripción'));
      }
    };
    worker.onerror = (ev) => {
      worker.terminate();
      reject(new Error(ev.message || 'Falló la transcripción'));
    };
    worker.postMessage({ audio, language }, [audio.buffer]);
  });
}

const p2 = (n: number) => String(n).padStart(2, '0');
function ts(t: number) {
  const ms = Math.round((t % 1) * 1000);
  const s = Math.floor(t);
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)},${String(ms).padStart(3, '0')}`;
}

export function toSrt(t: Transcript): string {
  return t.chunks
    .filter((c) => c.text)
    .map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`)
    .join('\n');
}

/** Oído que se queda abierto para escuchar muchos pedacitos seguidos sin volver a cargar el modelo. */
export function openEar(language: 'spanish' | 'english', onStatus: (s: string) => void) {
  const worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
  return {
    listen: (audio: Float32Array) =>
      new Promise<string>((res, rej) => {
        worker.onmessage = (e: MessageEvent) => {
          const m = e.data as { type: string; p?: { status?: string; progress?: number }; out?: { text?: string }; message?: string };
          if (m.type === 'progress' && m.p?.status === 'progress') onStatus(`Descargando el modelo de voz (solo la primera vez)… ${Math.round(m.p.progress ?? 0)}%`);
          else if (m.type === 'done') res(m.out?.text ?? '');
          else if (m.type === 'error') rej(new Error(m.message ?? 'Falló la transcripción'));
        };
        worker.onerror = (ev) => rej(new Error(ev.message || 'Falló la transcripción'));
        worker.postMessage({ audio, language }, [audio.buffer]);
      }),
    close: () => worker.terminate()
  };
}

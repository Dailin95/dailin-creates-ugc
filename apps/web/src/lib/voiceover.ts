/** Voz encima del montaje: se graba o se sube, y se guarda en este dispositivo por proyecto. */
import { deleteFile, getFile, putFile } from './mediastore';
import type { Transcript } from './transcribe';

export type Voice = { blob: Blob; buffer: AudioBuffer; transcript: Transcript | null };

const vid = (project: string) => `voice:${project}`;
const tkey = (project: string) => `dc-voice-text:${project}`;

export async function decodeVoice(blob: Blob): Promise<AudioBuffer> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(await blob.arrayBuffer());
  } catch {
    throw new Error('No pude leer ese audio. Prueba con una nota de voz (.m4a), .mp3 o .wav.');
  } finally {
    void ctx.close();
  }
}

export async function loadVoice(project: string): Promise<Voice | null> {
  const f = await getFile(vid(project));
  if (!f) return null;
  let transcript: Transcript | null = null;
  try {
    transcript = JSON.parse(localStorage.getItem(tkey(project)) ?? 'null') as Transcript | null;
  } catch { /* sin subtítulos guardados */ }
  return { blob: f.blob, buffer: await decodeVoice(f.blob), transcript };
}

export async function storeVoice(project: string, blob: Blob) {
  try { localStorage.removeItem(tkey(project)); } catch { /* sin almacenamiento */ }
  await putFile('voice', project, blob, vid(project));
}

export function storeVoiceText(project: string, t: Transcript) {
  try { localStorage.setItem(tkey(project), JSON.stringify(t)); } catch { /* sin almacenamiento */ }
}

export async function removeVoice(project: string) {
  try { localStorage.removeItem(tkey(project)); } catch { /* sin almacenamiento */ }
  await deleteFile(vid(project));
}

/** Prepara el micrófono (pide permiso); `begin` empieza a grabar y `stop` devuelve el audio y lo suelta. */
export async function startMic(): Promise<{ begin: () => void; stop: () => Promise<Blob> }> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Este navegador no puede grabar audio. Sube una nota de voz.');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new Error('No tengo permiso para usar el micrófono. Actívalo para esta página o sube una nota de voz.');
  }
  const mr = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((res) => {
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      res(new Blob(chunks, { type: mr.mimeType || 'audio/mp4' }));
    };
  });
  let began = false;
  return {
    begin: () => {
      began = true;
      mr.start();
    },
    stop: () => {
      if (!began) {
        stream.getTracks().forEach((t) => t.stop());
        return Promise.resolve(new Blob([]));
      }
      if (mr.state !== 'inactive') mr.stop();
      return done;
    }
  };
}

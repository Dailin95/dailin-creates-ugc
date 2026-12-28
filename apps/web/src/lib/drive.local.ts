/**
 * Lo mismo que `drive.ts`, pero guardando en este dispositivo. Es el que usa la edición que se vende (ver vite.config.ts):
 * cada compradora graba, ordena y edita sin conectar Google. Los videos no se suben a ningún lado y no pasan a otro dispositivo.
 */
import { supabase } from './supabase';

const DB = 'videos';
export const GOOGLE_CLIENT_ID = '';
export const driveWide = () => false;
export const driveConnected = () => true;
export const silentDrive = async () => true;
export const restoreDrive = async () => true;
export const disconnectDrive = async () => undefined;
export const connectDrive = async () => 'local';
export const widenDrive = async () => undefined;

let conn: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  conn ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('info', { keyPath: 'id' }); r.result.createObjectStore('blobs'); };
    r.onsuccess = () => { r.result.onclose = () => { conn = null; }; ok(r.result); };
    r.onerror = () => { conn = null; no(r.error); };
  });
  return conn;
}
type Info = { id: string; name: string; type: string; size: number; at: number };
async function tx<T>(mode: IDBTransactionMode, fn: (info: IDBObjectStore, blobs: IDBObjectStore) => IDBRequest<T> | void, again = true): Promise<T | undefined> {
  const db = await open();
  let t: IDBTransaction;
  try { t = db.transaction(['info', 'blobs'], mode); } catch (e) {
    // iOS cierra la conexión cuando la app pasa a segundo plano: se abre otra.
    if (!again) throw e;
    conn = null;
    return tx(mode, fn, false);
  }
  return new Promise((ok, no) => {
    const req = fn(t.objectStore('info'), t.objectStore('blobs'));
    t.oncomplete = () => ok(req ? req.result : undefined);
    t.onabort = t.onerror = () => no(t.error ?? new Error('No se pudo guardar en este dispositivo.'));
  });
}
const FAR = 'Este video está en otro dispositivo. Ábrelo donde lo grabaste o lo subiste.';
const blobOf = async (id: string): Promise<Blob> => {
  const b = await tx<Blob>('readonly', (_i, blobs) => blobs.get(id) as IDBRequest<Blob>);
  if (!b) throw new Error(FAR);
  return b;
};
/** Cuánto ocupan los videos en este dispositivo. */
export async function localUse(): Promise<{ count: number; bytes: number }> {
  const all = (await tx<Info[]>('readonly', (i) => i.getAll() as IDBRequest<Info[]>)) ?? [];
  return { count: all.length, bytes: all.reduce((n, x) => n + x.size, 0) };
}

export const ensureProjectFolder = async (project: string) => `proyecto/${project}`;
export const ensureThemeFolder = async (theme?: string, place?: string) => `galeria/${theme ?? ''}/${place ?? ''}`;
export const ensureFinalsFolder = async () => 'listos';

export type Uploaded = { id: string; webViewLink: string; size: string };
export async function uploadFile(file: File, name: string, _parentId: string, onProgress: (p: number) => void): Promise<Uploaded> {
  onProgress(0.1);
  // Le pide al navegador que no borre estos videos cuando le falte espacio.
  await navigator.storage?.persist?.().catch(() => false);
  const e = await navigator.storage?.estimate?.().catch(() => undefined);
  if (e?.quota && file.size > e.quota - (e.usage ?? 0)) throw new Error('No cabe en este dispositivo. Borra videos que ya no uses y prueba otra vez.');
  const id = `local-${crypto.randomUUID()}`;
  // Se copia entero: en iPhone, un archivo elegido puede dejar de leerse después.
  const blob = new Blob([await file.arrayBuffer()], { type: file.type || 'video/mp4' });
  onProgress(0.6);
  await tx('readwrite', (i, b) => { i.put({ id, name, type: blob.type, size: blob.size, at: Date.now() } satisfies Info); b.put(blob, id); });
  onProgress(1);
  return { id, webViewLink: '', size: String(file.size) };
}
export async function trashDriveFile(id: string) {
  await tx('readwrite', (i, b) => { i.delete(id); b.delete(id); });
}
export const downloadDriveBlob = blobOf;
export const downloadDriveFile = async (id: string): Promise<ArrayBuffer> => (await blobOf(id)).arrayBuffer();

export type Picked = { ids: string[]; code: string; project: string; theme?: string };
export const takePicked = (): { ok: Picked } | { error: string } | null => null;
export const pickFromDrive = (_project: string, _theme?: string) => undefined;
export const confirmPick = async (_code: string) => undefined;
export type DriveInfo = {
  id: string; name: string; mimeType: string; size?: string; webViewLink?: string; createdTime?: string; thumbnailLink?: string; parents?: string[];
  videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string }; imageMediaMetadata?: { width?: number; height?: number };
};
export async function driveInfo(id: string): Promise<DriveInfo> {
  const f = await tx<Info>('readonly', (i) => i.get(id) as IDBRequest<Info>);
  if (!f) throw new Error(FAR);
  return { id, name: f.name, mimeType: f.type, size: String(f.size) };
}
export const driveList = async (_q: string): Promise<DriveInfo[]> => [];
export const folderInfo = async (_id: string): Promise<{ name: string; parent?: string } | null> => null;
export const folderName = async (_id?: string): Promise<string | null> => null;
export const driveThumb = async (_link?: string): Promise<string | null> => null;
export const driveRange = async (id: string, start: number, end: number): Promise<Uint8Array> => new Uint8Array(await (await blobOf(id)).slice(start, end).arrayBuffer());
export const driveSize = async (id: string): Promise<number> => (await blobOf(id)).size;
/** Quita del dispositivo lo que ya no está en la cuenta. */
export async function sweepLocal(): Promise<number> {
  const all = (await tx<Info[]>('readonly', (i) => i.getAll() as IDBRequest<Info[]>)) ?? [];
  const { data, error } = await supabase.from('media_assets').select('drive_file_id').not('drive_file_id', 'is', null);
  if (error) return 0;
  const used = new Set((data ?? []).map((x) => x.drive_file_id as string));
  const old = all.filter((x) => !used.has(x.id) && Date.now() - x.at > 7 * 86_400_000);
  for (const x of old) await trashDriveFile(x.id);
  return old.length;
}

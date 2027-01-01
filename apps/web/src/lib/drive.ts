// Conexión directa del navegador con el Google Drive de la cuenta UGC.
// Permiso mínimo (drive.file): la app solo ve lo que ella misma sube. Nunca el resto del Drive.
// El ID de cliente OAuth es público por diseño; no hay ningún secreto aquí.
import { supabase } from './supabase';
import { GONE, NO_PERMISSION } from './drivemsg';

export const GOOGLE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ||
  '723198921859-pv7a4bfed56o73fb5qb4r8s32u6rarhu.apps.googleusercontent.com';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
// Opcional: ver (solo leer) lo que Dailin sube a Drive por su cuenta. Se pide aparte, con un botón que lo explica.
const READ = 'https://www.googleapis.com/auth/drive.readonly';
let wide = false;
/** ¿Dio permiso para revisar todo su Drive de UGC? */
export const driveWide = () => driveConnected() && wide;
const FOLDER = 'application/vnd.google-apps.folder';

type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
type CodeClient = { requestCode: () => void };
type GIS = {
  accounts: {
    oauth2: {
      initCodeClient: (c: {
        client_id: string;
        scope: string;
        login_hint?: string;
        ux_mode: 'popup';
        callback: (r: { code?: string; error?: string }) => void;
        error_callback?: (e: { type: string }) => void;
      }) => CodeClient;
      initTokenClient: (c: {
        client_id: string;
        scope: string;
        callback: (r: { access_token?: string; expires_in?: number; error?: string }) => void;
        error_callback?: (e: { type: string }) => void;
      }) => TokenClient;
    };
  };
};
declare global {
  interface Window {
    google?: GIS;
  }
}

let token: { value: string; exp: number } | null = null;

function loadGis(): Promise<GIS> {
  if (window.google) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error('Google no cargó')));
    s.onerror = () => reject(new Error('No se pudo cargar el acceso de Google. Revisa tu conexión.'));
    document.head.appendChild(s);
  });
}

export function driveConnected() {
  return Boolean(token && token.exp > Date.now() + 30_000);
}

const FN = 'drive-auth';
const KEY = 'dc-drive-linked';
// Ya dio permiso para ver todo su Drive: si hay que reconectar, se pide igual y no se pierde.
const WIDE = 'dc-drive-wide';
let timer: number | undefined;

function remember(access: string, expiresIn: number, scope?: string) {
  if (scope !== undefined) wide = scope.split(' ').includes(READ);
  if (wide) try { localStorage.setItem(WIDE, '1'); } catch { /* sin almacenamiento */ }
  token = { value: access, exp: Date.now() + expiresIn * 1000 };
  if (timer) window.clearTimeout(timer);
  // Se renueva solo unos minutos antes de vencer.
  timer = window.setTimeout(() => void silentDrive(), Math.max(60, expiresIn - 300) * 1000);
}

/** Pide a la función del servidor un token nuevo con el permiso guardado. Sin ventanas. */
export async function silentDrive(): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke(FN, { body: { action: 'refresh' } });
    if (error || !data?.access_token) {
      if (data?.error === 'not_connected' || data?.error === 'invalid_grant') {
        try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
      }
      return false;
    }
    remember(data.access_token as string, (data.expires_in as number) ?? 3600, (data.scope as string) ?? '');
    return true;
  } catch {
    return false;
  }
}

/** Al abrir la app: si Drive ya quedó enlazado antes, lo reconecta solo. También deja listo el script de Google. */
export async function restoreDrive(): Promise<boolean> {
  void loadGis().catch(() => undefined);
  let linked = false;
  try { linked = localStorage.getItem(KEY) === '1'; } catch { /* sin almacenamiento */ }
  if (!linked || driveConnected()) return driveConnected();
  return silentDrive();
}

/** Desconecta y borra el permiso guardado. */
export async function disconnectDrive() {
  token = null;
  wide = false;
  if (timer) window.clearTimeout(timer);
  try { localStorage.removeItem(KEY); localStorage.removeItem(WIDE); } catch { /* sin almacenamiento */ }
  await supabase.functions.invoke(FN, { body: { action: 'disconnect' } });
}

/** Si hay permiso guardado se reconecta sin ventana. Si no, abre Google (debe llamarse desde un toque). */
export async function connectDrive(): Promise<string> {
  if (driveConnected()) return token!.value;
  if (await silentDrive()) return token!.value;
  let all = false;
  try { all = localStorage.getItem(WIDE) === '1'; } catch { /* sin almacenamiento */ }
  return askGoogle(all ? `${SCOPE} ${READ}` : SCOPE);
}
/** Pide el permiso de solo lectura. Debe llamarse desde un toque. */
export async function widenDrive(): Promise<void> {
  await askGoogle(`${SCOPE} ${READ}`);
  if (!wide) throw new Error('Google no dio ese permiso. Toca otra vez y marca la casilla para ver tus archivos de Drive.');
}
async function askGoogle(scope: string): Promise<string> {
  const g = await loadGis();
  const code = await new Promise<string>((resolve, reject) => {
    g.accounts.oauth2
      .initCodeClient({
        client_id: GOOGLE_CLIENT_ID,
        scope,
        login_hint: 'dailincreatesugc1@gmail.com',
        ux_mode: 'popup',
        callback: (r) => (r.code ? resolve(r.code) : reject(new Error(r.error ?? 'Google no dio acceso'))),
        error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'Cerraste la ventana de Google.' : `Google: ${e.type}`))
      })
      .requestCode();
  });
  const { data, error } = await supabase.functions.invoke(FN, { body: { action: 'exchange', code } });
  if (error || !data?.access_token) {
    let reason = data?.error as string | undefined;
    if (!reason && error && 'context' in error) {
      try {
        reason = ((await (error as { context: Response }).context.json()) as { error?: string }).error;
      } catch { /* sin detalle */ }
    }
    if (reason === 'missing_secret') throw new Error('Supabase no encuentra el secreto GOOGLE_CLIENT_SECRET. Revisa que el nombre esté exacto y vuelve a intentar.');
    if (reason === 'invalid_client') throw new Error('Google rechazó el secreto: no corresponde a este ID de cliente.');
    if (reason === 'redirect_uri_mismatch' || reason === 'invalid_request') throw new Error('Google rechazó la conexión. Revisa que creates.thelaunchera.com esté autorizado en el cliente OAuth.');
    if (reason === 'other_account') throw new Error('Elegiste otra cuenta de Google. Usa dailincreatesugc1@gmail.com.');
    throw new Error(`No se pudo enlazar Drive${reason ? ` (${reason})` : ''}. Inténtalo otra vez.`);
  }
  remember(data.access_token as string, (data.expires_in as number) ?? 3600, (data.scope as string) ?? '');
  if (data.permanent) {
    try { localStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento */ }
  }
  return token!.value;
}

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (!driveConnected()) throw new Error('Drive no está conectado. Toca "Conectar Drive".');
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token!.value}`, ...(init.headers ?? {}) } });
  if (!res.ok) {
    if (res.status === 401) token = null;
    throw new Error(`Drive respondió ${res.status}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

async function folderExists(id: string): Promise<boolean> {
  try {
    const f = await api<{ trashed?: boolean }>(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,trashed`);
    return !f.trashed;
  } catch {
    return false;
  }
}

async function createFolder(name: string, parent?: string): Promise<string> {
  const f = await api<{ id: string }>('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) })
  });
  return f.id;
}

export async function ensureProjectFolder(project: string): Promise<string> {
  const rootId = await ensureFolderRoot();
  const matId = await ensureNamed('material', '01 Material', rootId);
  return ensureNamed(`material/${project}`, project, matId);
}

/** Galería por temas: Dailin Creates UGC / 01 Material / Galería / Tema / Lugar (el lugar es opcional). */
export async function ensureThemeFolder(theme?: string, place?: string): Promise<string> {
  const rootId = await ensureFolderRoot();
  const matId = await ensureNamed('material', '01 Material', rootId);
  const gal = await ensureNamed('galeria', 'Galería', matId);
  if (!theme) return gal;
  const t = await ensureNamed(`galeria/${theme}`, theme, gal);
  return place && place !== theme ? ensureNamed(`galeria/${theme}/${place}`, place, t) : t;
}

/** Carpeta de los videos terminados en Montaje: Dailin Creates UGC / 04 Videos listos. */
export async function ensureFinalsFolder(): Promise<string> {
  const rootId = await ensureFolderRoot();
  return ensureNamed('finals', '04 Videos listos', rootId);
}

async function ensureFolderRoot(): Promise<string> {
  return ensureNamed('root', 'Dailin Creates UGC');
}

async function ensureNamed(key: string, name: string, parentId?: string): Promise<string> {
  const { data } = await supabase.from('drive_folders').select('drive_id').eq('key', key).maybeSingle();
  if (data?.drive_id && (await folderExists(data.drive_id as string))) return data.drive_id as string;
  const id = await createFolder(name, parentId);
  const { error } = await supabase.from('drive_folders').upsert({ key, drive_id: id }, { onConflict: 'owner_id,key' });
  if (error) throw new Error(error.message);
  return id;
}

export type Uploaded = { id: string; webViewLink: string; size: string };

/** Subida reanudable con progreso. */
/** Token vigente para subir: si está por vencer (subidas largas), se renueva antes de seguir. */
async function freshToken(): Promise<string> {
  if (!driveConnected() && !(await silentDrive())) throw new Error('Drive se desconectó. Toca «Conectar Drive» y vuelve a intentar.');
  return token!.value;
}

const CHUNK = 8 * 1024 * 1024; // múltiplo de 256 KB, como pide Google
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Put = { status: number; body: string; range: string | null };
function put(session: string, body: Blob | null, range: string, onProgress?: (loaded: number) => void): Promise<Put> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', session);
    xhr.setRequestHeader('Content-Range', range);
    if (onProgress) xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText, range: xhr.getResponseHeader('Range') });
    xhr.onerror = () => reject(new Error('net'));
    xhr.ontimeout = () => reject(new Error('net'));
    xhr.timeout = 120_000;
    xhr.send(body);
  });
}

/**
 * Sube a Drive por partes de 8 MB. Si se corta la señal o el teléfono se duerme un momento,
 * pregunta a Google hasta dónde llegó y sigue desde ahí (hasta 8 reintentos seguidos por parte).
 */
export async function uploadFile(file: File, name: string, parentId: string, onProgress: (p: number) => void): Promise<Uploaded> {
  if (!driveConnected() && !(await silentDrive())) throw new Error('Drive no está conectado.');
  const init = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink,size', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await freshToken()}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': file.type || 'application/octet-stream',
      'X-Upload-Content-Length': String(file.size)
    },
    body: JSON.stringify({ name, parents: [parentId] })
  });
  if (init.status === 403) throw new Error('Drive no aceptó la subida (403): puede que tu Drive esté lleno. Revisa el espacio en drive.google.com/settings/storage.');
  if (!init.ok) throw new Error(`Drive no aceptó la subida (${init.status})`);
  const session = init.headers.get('Location');
  if (!session) throw new Error('Drive no devolvió la sesión de subida');
  const size = file.size;
  if (size === 0) {
    const r = await put(session, null, 'bytes */0');
    if (r.status >= 200 && r.status < 300) return JSON.parse(r.body) as Uploaded;
    throw new Error(`La subida falló (${r.status})`);
  }
  let done = 0;
  let fails = 0;
  /** Pregunta a Google cuántos bytes ya tiene. */
  const ask = async (): Promise<number | Uploaded> => {
    const r = await put(session, null, `bytes */${size}`);
    if (r.status >= 200 && r.status < 300) return JSON.parse(r.body) as Uploaded;
    if (r.status === 308) return r.range ? Number(r.range.split('-')[1]) + 1 : 0;
    if (r.status === 404 || r.status === 410) throw new Error('La subida venció. Toca «Reintentar».');
    throw new Error(`status ${r.status}`);
  };
  while (done < size) {
    const end = Math.min(size, done + CHUNK);
    try {
      const r = await put(session, file.slice(done, end), `bytes ${done}-${end - 1}/${size}`, (l) => onProgress(Math.min(0.999, (done + l) / size)));
      if (r.status >= 200 && r.status < 300) {
        onProgress(1);
        return JSON.parse(r.body) as Uploaded;
      }
      if (r.status === 308) {
        done = r.range ? Number(r.range.split('-')[1]) + 1 : end;
        fails = 0;
        continue;
      }
      if (r.status === 404 || r.status === 410) throw new Error('La subida venció. Toca «Reintentar».');
      if (r.status === 403) throw new Error('Drive no aceptó la subida (403): puede que tu Drive esté lleno.');
      if (r.status < 500 && r.status !== 408 && r.status !== 429) throw new Error(`La subida falló (${r.status})`);
      throw new Error('net');
    } catch (e) {
      if ((e as Error).message !== 'net' && !(e as Error).message.startsWith('status')) throw e;
      if (++fails > 8) throw new Error('Se cortó la conexión varias veces. Toca «Reintentar» con mejor señal.');
      await wait(Math.min(15_000, 1000 * 2 ** (fails - 1)));
      try {
        const at = await ask();
        if (typeof at !== 'number') {
          onProgress(1);
          return at;
        }
        done = at;
      } catch (e2) {
        if ((e2 as Error).message.startsWith('La subida venció')) throw e2;
      }
    }
  }
  const last = await ask();
  if (typeof last !== 'number') return last;
  throw new Error('Drive no confirmó el archivo. Toca «Reintentar».');
}

export async function trashDriveFile(id: string) {
  await api(`https://www.googleapis.com/drive/v3/files/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true })
  });
}

/** Baja el archivo como Blob: el navegador puede dejarlo en disco en vez de cargar 100 MB en memoria. */
export async function downloadDriveBlob(id: string): Promise<Blob> {
  if (!driveConnected()) throw new Error('Drive no está conectado. Toca "Conectar Drive".');
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token!.value}` }
  });
  if (res.status === 404) throw new Error(wide ? GONE : NO_PERMISSION);
  if (!res.ok) throw new Error(`No pude bajar el clip de Drive (${res.status})`);
  return res.blob();
}
export const downloadDriveFile = async (id: string): Promise<ArrayBuffer> => (await downloadDriveBlob(id)).arrayBuffer();

// ── «Traer de Drive» ────────────────────────────────────────────────────────
// Selector de Google por redirección (el que recomiendan para teléfonos): eliges archivos y la app
// recibe permiso solo para esos. No usa ventanas, iframes ni llaves nuevas.
const PICK = 'dc-pick';
const PICK_PATH = '/centro/biblioteca';
export type Picked = { ids: string[]; code: string; project: string; theme?: string };
type PickBack = { ok: Picked } | { error: string } | null;

/** Lee la vuelta de Google una sola vez, antes de que cargue la pantalla, y limpia la dirección. */
let back: PickBack = readBack();
function readBack(): PickBack {
  const q = new URLSearchParams(window.location.search);
  if (!window.location.pathname.endsWith(PICK_PATH) || !q.has('state') || !(q.has('code') || q.has('error'))) return null;
  window.history.replaceState(window.history.state, '', window.location.pathname);
  let saved: { state?: string; project?: string; theme?: string; t?: number } = {};
  try {
    saved = JSON.parse(localStorage.getItem(PICK) ?? '{}') as typeof saved;
    localStorage.removeItem(PICK);
  } catch { /* sin almacenamiento */ }
  if (!saved.state || saved.state !== q.get('state') || Date.now() - (saved.t ?? 0) > 60 * 60_000) return { error: 'La selección venció. Toca «Traer de Drive» otra vez.' };
  if (q.has('error')) return { error: 'No se trajo nada: cancelaste en Google.' };
  const ids = (q.get('picked_file_ids') ?? '').split(',').filter((x) => /^[\w-]{10,}$/.test(x));
  if (!ids.length) return { error: 'No elegiste ningún archivo.' };
  return { ok: { ids, code: q.get('code') ?? '', project: saved.project ?? '', theme: saved.theme } };
}
export function takePicked(): PickBack {
  const b = back;
  back = null;
  return b;
}

/** Abre el selector de Google. La página se va y vuelve a la Biblioteca. */
export function pickFromDrive(project: string, theme?: string) {
  const state = crypto.randomUUID();
  localStorage.setItem(PICK, JSON.stringify({ state, project, theme, t: Date.now() }));
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    scope: SCOPE,
    redirect_uri: `${window.location.origin}${PICK_PATH}`,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    trigger_onepick: 'true',
    allow_multiple: 'true',
    mimetypes: 'video/quicktime,video/mp4,image/jpeg,image/png,image/heif,image/heic,image/webp',
    login_hint: 'dailincreatesugc1@gmail.com',
    state
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}

export async function confirmPick(code: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke(FN, { body: { action: 'pick', code } });
  if (data?.error === 'other_account') throw new Error('Elegiste otra cuenta de Google. Usa dailincreatesugc1@gmail.com.');
  if (error || !data?.access_token) throw new Error('Google no confirmó la selección. Toca «Traer de Drive» otra vez.');
  remember(data.access_token as string, (data.expires_in as number) ?? 3600, (data.scope as string) ?? '');
  if (data.permanent) {
    try { localStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento */ }
  }
}

export type DriveInfo = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  webViewLink?: string;
  createdTime?: string;
  thumbnailLink?: string;
  parents?: string[];
  videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string };
  imageMediaMetadata?: { width?: number; height?: number };
};
export const driveInfo = (id: string) => api<DriveInfo>(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType,size,webViewLink,createdTime,thumbnailLink,parents,videoMediaMetadata(width,height,durationMillis),imageMediaMetadata(width,height)`);

/** Nombre de la carpeta de Drive (para nombrar el proyecto igual). Null si no se puede leer. */
/** Lista archivos de Drive (hasta 1000, los más nuevos primero). Con el permiso normal solo salen los que creó el Centro. */
export async function driveList(q: string): Promise<DriveInfo[]> {
  const out: DriveInfo[] = [];
  let page = '';
  for (let n = 0; n < 5; n++) {
    const p = new URLSearchParams({ q, pageSize: '200', orderBy: 'createdTime desc', fields: 'nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime,thumbnailLink,parents,videoMediaMetadata(width,height,durationMillis))', ...(page ? { pageToken: page } : {}) });
    const r = await api<{ files?: DriveInfo[]; nextPageToken?: string }>(`https://www.googleapis.com/drive/v3/files?${p}`);
    out.push(...(r.files ?? []));
    if (!r.nextPageToken) break;
    page = r.nextPageToken;
  }
  return out;
}
export async function folderInfo(id: string): Promise<{ name: string; parent?: string } | null> {
  try {
    const f = await api<{ name?: string; parents?: string[] }>(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,parents`);
    return { name: f.name?.trim() ?? '', parent: f.parents?.[0] };
  } catch {
    return null;
  }
}
export async function folderName(id?: string): Promise<string | null> {
  if (!id) return null;
  try {
    const f = await api<{ name?: string }>(`https://www.googleapis.com/drive/v3/files/${id}?fields=name`);
    return f.name?.trim() || null;
  } catch {
    return null;
  }
}

/** Miniatura pequeña de Drive. Si Google no la da, el clip queda sin miniatura y funciona igual. */
export async function driveThumb(link?: string): Promise<string | null> {
  if (!link) return null;
  try {
    const res = await fetch(link.replace(/=s\d+$/, '=s240'));
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(typeof r.result === 'string' ? r.result : null);
      r.onerror = () => ok(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Lee solo un pedazo del archivo (para sacar una miniatura sin bajar el video entero). */
export async function driveRange(id: string, start: number, end: number): Promise<Uint8Array> {
  if (!driveConnected()) throw new Error('Drive no está conectado.');
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token!.value}`, Range: `bytes=${start}-${end - 1}` }
  });
  // Si Drive ignora el pedazo mandaría el video completo: mejor no.
  if (res.status !== 206) {
    void res.body?.cancel();
    throw new Error('Drive no mandó el pedazo.');
  }
  return new Uint8Array(await res.arrayBuffer());
}
export const driveSize = async (id: string): Promise<number> => Number((await api<{ size?: string }>(`https://www.googleapis.com/drive/v3/files/${id}?fields=size`)).size ?? 0);

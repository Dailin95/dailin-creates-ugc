// Conexión directa del navegador con el Google Drive de la cuenta UGC.
// Permiso mínimo (drive.file): la app solo ve lo que ella misma sube. Nunca el resto del Drive.
// El ID de cliente OAuth es público por diseño; no hay ningún secreto aquí.
import { supabase } from './supabase';

export const GOOGLE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ||
  '723198921859-pv7a4bfed56o73fb5qb4r8s32u6rarhu.apps.googleusercontent.com';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER = 'application/vnd.google-apps.folder';

type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
type CodeClient = { requestCode: () => void };
type GIS = {
  accounts: {
    oauth2: {
      initCodeClient: (c: {
        client_id: string;
        scope: string;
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
let timer: number | undefined;

function remember(access: string, expiresIn: number) {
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
    remember(data.access_token as string, (data.expires_in as number) ?? 3600);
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
  if (timer) window.clearTimeout(timer);
  try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
  await supabase.functions.invoke(FN, { body: { action: 'disconnect' } });
}

/** Si hay permiso guardado se reconecta sin ventana. Si no, abre Google (debe llamarse desde un toque). */
export async function connectDrive(): Promise<string> {
  if (driveConnected()) return token!.value;
  if (await silentDrive()) return token!.value;
  const g = await loadGis();
  const code = await new Promise<string>((resolve, reject) => {
    g.accounts.oauth2
      .initCodeClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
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
    throw new Error(`No se pudo enlazar Drive${reason ? ` (${reason})` : ''}. Inténtalo otra vez.`);
  }
  remember(data.access_token as string, (data.expires_in as number) ?? 3600);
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
export async function uploadFile(file: File, name: string, parentId: string, onProgress: (p: number) => void): Promise<Uploaded> {
  if (!driveConnected()) throw new Error('Drive no está conectado.');
  const init = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink,size', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token!.value}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': file.type || 'application/octet-stream',
      'X-Upload-Content-Length': String(file.size)
    },
    body: JSON.stringify({ name, parents: [parentId] })
  });
  if (!init.ok) throw new Error(`Drive no aceptó la subida (${init.status})`);
  const session = init.headers.get('Location');
  if (!session) throw new Error('Drive no devolvió la sesión de subida');
  return new Promise<Uploaded>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', session);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText) as Uploaded);
      else reject(new Error(`La subida falló (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Se cortó la conexión durante la subida'));
    xhr.send(file);
  });
}

export async function trashDriveFile(id: string) {
  await api(`https://www.googleapis.com/drive/v3/files/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true })
  });
}

export async function downloadDriveFile(id: string): Promise<ArrayBuffer> {
  if (!driveConnected()) throw new Error('Drive no está conectado. Toca "Conectar Drive".');
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token!.value}` }
  });
  if (!res.ok) throw new Error(`No pude bajar el clip de Drive (${res.status})`);
  return res.arrayBuffer();
}

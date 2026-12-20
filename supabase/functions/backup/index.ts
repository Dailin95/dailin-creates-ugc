// Edge Function "backup": copia de todos los datos del negocio en JSON a Google Drive
// (carpeta "Dailin Creates UGC / 04 Respaldos"). Guarda las últimas 12 copias.
// La llaman el cron semanal (token interno de public.app_tokens) o la dueña desde Ajustes (sesión).
// Usa el token de renovación de public.drive_tokens y el secreto GOOGLE_CLIENT_SECRET (mismos que drive-auth).
import { createClient } from 'npm:@supabase/supabase-js@2';

const CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID') ?? '723198921859-pv7a4bfed56o73fb5qb4r8s32u6rarhu.apps.googleusercontent.com';
const CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '';
const KEEP = 12;
const FOLDER = 'application/vnd.google-apps.folder';
// Nunca se copian llaves ni tokens.
const SKIP = new Set(['drive_tokens', 'push_keys', 'app_tokens', 'push_subscriptions']);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

async function accessToken(owner: string): Promise<string> {
  const { data: row } = await admin.from('drive_tokens').select('refresh_token').eq('owner_id', owner).maybeSingle();
  if (!row) throw new Error('Drive no está conectado');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: row.refresh_token as string, grant_type: 'refresh_token' })
  });
  const d = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!d.access_token) throw new Error(`Google: ${d.error ?? 'sin token'}`);
  return d.access_token;
}

async function drive<T>(tok: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://www.googleapis.com${path}`, { ...init, headers: { Authorization: `Bearer ${tok}`, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Drive ${res.status}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

async function folder(tok: string, owner: string, key: string, name: string, parent?: string): Promise<string> {
  const { data } = await admin.from('drive_folders').select('drive_id').eq('owner_id', owner).eq('key', key).maybeSingle();
  if (data?.drive_id) {
    try {
      const f = await drive<{ trashed?: boolean }>(tok, `/drive/v3/files/${data.drive_id}?fields=id,trashed`);
      if (!f.trashed) return data.drive_id as string;
    } catch { /* se crea de nuevo */ }
  }
  const f = await drive<{ id: string }>(tok, '/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) })
  });
  await admin.from('drive_folders').upsert({ owner_id: owner, key, drive_id: f.id }, { onConflict: 'owner_id,key' });
  return f.id;
}

async function dump() {
  const { data: tables, error } = await admin.rpc('backup_tables');
  if (error) throw new Error(error.message);
  const out: Record<string, unknown[]> = {};
  let rows = 0;
  for (const t of (tables as string[]) ?? []) {
    if (SKIP.has(t)) continue;
    const all: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error: e } = await admin.from(t).select('*').range(from, from + 999);
      if (e) break;
      all.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    out[t] = all;
    rows += all.length;
  }
  return { out, rows };
}

async function run(owner: string) {
  const tok = await accessToken(owner);
  const root = await folder(tok, owner, 'root', 'Dailin Creates UGC');
  const dir = await folder(tok, owner, 'backups', '04 Respaldos', root);
  const { out, rows } = await dump();
  const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  const name = `respaldo_${stamp}.json`;
  const body = JSON.stringify({ app: 'Dailin Creates UGC', created_at: new Date().toISOString(), tables: out });
  const boundary = 'dc' + crypto.randomUUID();
  const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [dir], mimeType: 'application/json' })}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const file = await drive<{ id: string; webViewLink: string }>(tok, '/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart
  });
  // Se quedan solo las últimas copias.
  const list = await drive<{ files: { id: string }[] }>(tok, `/drive/v3/files?q=${encodeURIComponent(`'${dir}' in parents and trashed=false and name contains 'respaldo_'`)}&orderBy=createdTime desc&fields=files(id)&pageSize=100`);
  for (const f of list.files.slice(KEEP)) await drive(tok, `/drive/v3/files/${f.id}`, { method: 'DELETE' }).catch(() => {});
  return { name, link: file.webViewLink, tables: Object.keys(out).length, rows, kb: Math.round(body.length / 1024) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (!CLIENT_SECRET) return json({ error: 'Falta GOOGLE_CLIENT_SECRET' }, 503);
  let b: { token?: string } = {};
  try { b = await req.json(); } catch { /* vacío */ }

  let owners: string[] = [];
  if (b.token) {
    const { data: t } = await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle();
    if (!t?.token || b.token !== t.token) return json({ error: 'No autorizado' }, 401);
    const { data } = await admin.from('drive_tokens').select('owner_id');
    owners = (data ?? []).map((r) => r.owner_id as string);
  } else {
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: u } = await asUser.auth.getUser();
    if (!u.user) return json({ error: 'Sesión vencida' }, 401);
    owners = [u.user.id];
  }

  const results: unknown[] = [];
  for (const o of owners) {
    try {
      const r = await run(o);
      results.push({ ok: true, ...r });
    } catch (e) {
      results.push({ ok: false, error: (e as Error).message });
    }
  }
  const first = results[0] as { ok?: boolean; error?: string } | undefined;
  return json(b.token ? { results } : first?.ok ? first : { error: first?.error ?? 'Sin Drive conectado' }, first && !first.ok && !b.token ? 400 : 200);
});

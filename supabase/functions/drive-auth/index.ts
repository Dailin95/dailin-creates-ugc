// Conexión permanente con Google Drive (cuenta UGC).
// Guarda el token de renovación en public.drive_tokens (solo accesible con service role)
// y entrega tokens de acceso de 1 hora al navegador. El secreto de Google vive solo en
// los Secrets de esta función; nunca llega al navegador.
import { createClient } from 'npm:@supabase/supabase-js@2';

// El ID de cliente es público por diseño (viaja en el navegador). Puede sobrescribirse con el secret GOOGLE_CLIENT_ID.
const CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID') ?? '723198921859-pv7a4bfed56o73fb5qb4r8s32u6rarhu.apps.googleusercontent.com';
// Acepta el nombre estándar o el que Dailin creó en Supabase.
const CLIENT_SECRET = (Deno.env.get('GOOGLE_CLIENT_SECRET') ?? Deno.env.get('DRIVE_SECRET_CLIENT_KEY') ?? '').trim();

// CORS limitado a los orígenes de la app (secret opcional ALLOWED_ORIGINS, separado por comas).
const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://creates.thelaunchera.com,https://dailin95.github.io,http://localhost:5173')
  .split(',').map((x) => x.trim()).filter(Boolean);

const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function google(params: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params })
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data: data as { access_token?: string; expires_in?: number; refresh_token?: string; scope?: string; error?: string; error_description?: string } };
}

/** Identificador de la cuenta de Drive dueña del token. */
async function account(token: string): Promise<string | null> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return ((await res.json()) as { user?: { permissionId?: string } }).user?.permissionId ?? null;
}

const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const { data: u } = await asUser.auth.getUser();
  if (!u.user) return json({ error: 'no_session' }, 401);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let body: { action?: string; code?: string } = {};
  try {
    body = await req.json();
  } catch { /* vacío */ }

  // Los errores esperados van con 200 y {error} para que la app pueda mostrar el motivo.
  if (!CLIENT_SECRET) return json({ error: 'missing_secret' });

  if (body.action === 'exchange') {
    if (!body.code) return json({ error: 'no_code' });
    const r = await google({ code: body.code, grant_type: 'authorization_code', redirect_uri: 'postmessage' });
    if (!r.ok || !r.data.access_token) {
      console.error('exchange', r.data.error, r.data.error_description);
      return json({ error: r.data.error ?? 'exchange_failed', detail: r.data.error_description });
    }
    // Si ya había una cuenta conectada, el permiso nuevo tiene que ser de esa misma cuenta.
    const { data: row } = await admin.from('drive_tokens').select('refresh_token').eq('owner_id', u.user.id).maybeSingle();
    if (row) {
      const cur = await google({ refresh_token: row.refresh_token as string, grant_type: 'refresh_token' });
      if (cur.ok && cur.data.access_token) {
        const [a, b] = await Promise.all([account(cur.data.access_token), account(r.data.access_token)]);
        if (a && b && a !== b) return json({ error: 'other_account' });
      }
    }
    if (r.data.refresh_token) {
      const { error } = await admin.from('drive_tokens').upsert({ owner_id: u.user.id, refresh_token: r.data.refresh_token, updated_at: new Date().toISOString() });
      if (error) return json({ error: 'store_failed' });
    }
    return json({ access_token: r.data.access_token, expires_in: r.data.expires_in ?? 3600, scope: r.data.scope ?? '', permanent: Boolean(row || r.data.refresh_token) });
  }

  // Vuelta de «Traer de Drive»: Google ya dio permiso a los archivos elegidos; aquí se confirma con el código.
  if (body.action === 'pick') {
    if (!body.code) return json({ error: 'no_code' });
    const origin = req.headers.get('Origin') ?? '';
    if (!ALLOWED.includes(origin)) return json({ error: 'origin' }, 403);
    const r = await google({ code: body.code, grant_type: 'authorization_code', redirect_uri: `${origin}/centro/biblioteca` });
    if (!r.ok || !r.data.access_token) {
      console.error('pick', r.data.error, r.data.error_description);
      return json({ error: r.data.error ?? 'exchange_failed' });
    }
    const { data: row } = await admin.from('drive_tokens').select('refresh_token').eq('owner_id', u.user.id).maybeSingle();
    if (row) {
      // Debe ser la misma cuenta de Drive ya conectada: nunca se cambia por otra sin querer.
      const cur = await google({ refresh_token: row.refresh_token as string, grant_type: 'refresh_token' });
      if (cur.ok && cur.data.access_token) {
        const [a, b] = await Promise.all([account(cur.data.access_token), account(r.data.access_token)]);
        if (!a || !b) return json({ error: 'account_check' });
        if (a !== b) return json({ error: 'other_account' });
        // El permiso guardado sigue sirviendo y puede ser más amplio: no se cambia por el de esta selección.
        return json({ access_token: cur.data.access_token, expires_in: cur.data.expires_in ?? 3600, scope: cur.data.scope ?? '', permanent: true });
      }
    }
    if (r.data.refresh_token) {
      const { error } = await admin.from('drive_tokens').upsert({ owner_id: u.user.id, refresh_token: r.data.refresh_token, updated_at: new Date().toISOString() });
      if (error) return json({ error: 'store_failed' });
    }
    return json({ access_token: r.data.access_token, expires_in: r.data.expires_in ?? 3600, scope: r.data.scope ?? '', permanent: Boolean(row || r.data.refresh_token) });
  }

  if (body.action === 'refresh') {
    const { data: row } = await admin.from('drive_tokens').select('refresh_token').eq('owner_id', u.user.id).maybeSingle();
    if (!row) return json({ error: 'not_connected' });
    const r = await google({ refresh_token: row.refresh_token as string, grant_type: 'refresh_token' });
    if (!r.ok || !r.data.access_token) {
      if (r.data.error === 'invalid_grant') await admin.from('drive_tokens').delete().eq('owner_id', u.user.id);
      return json({ error: r.data.error ?? 'refresh_failed' });
    }
    return json({ access_token: r.data.access_token, expires_in: r.data.expires_in ?? 3600, scope: r.data.scope ?? '' });
  }

  if (body.action === 'disconnect') {
    const { data: row } = await admin.from('drive_tokens').select('refresh_token').eq('owner_id', u.user.id).maybeSingle();
    if (row) {
      await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: row.refresh_token as string }) }).catch(() => {});
      await admin.from('drive_tokens').delete().eq('owner_id', u.user.id);
    }
    return json({ ok: true });
  }

  return json({ error: 'unknown_action' }, 400);
};

Deno.serve(async (req) => {
  const res = await handle(req);
  const origin = req.headers.get('Origin') ?? '';
  res.headers.set('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.headers.set('Vary', 'Origin');
  return res;
});

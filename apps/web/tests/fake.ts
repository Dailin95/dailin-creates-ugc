import type { BrowserContext, Page, Route } from '@playwright/test';

const UID = '00000000-0000-0000-0000-000000000001';
export type Cloud = Map<string, { body: Buffer; at: string }>;
export type Tables = Record<string, Record<string, unknown>[]>;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Lo que manda la app al subir un archivo viene en formulario: aquí se saca el archivo. */
function fileIn(r: Route): Buffer {
  const q = r.request();
  const raw = q.postDataBuffer() ?? Buffer.alloc(0);
  const mark = /boundary=(.+)$/.exec(q.headers()['content-type'] ?? '')?.[1];
  if (!mark) return raw;
  const t = raw.toString('latin1');
  const part = t.split(`--${mark}`).find((x) => /name=""/.test(x));
  return part ? Buffer.from(part.slice(part.indexOf('\r\n\r\n') + 4, -2), 'latin1') : raw;
}

/** Un Supabase de mentira en memoria. Dos navegadores con la misma `cloud` son dos dispositivos de la misma cuenta. */
export async function fake(ctx: BrowserContext, tables: Tables = {}, cloud: Cloud = new Map()) {
  const exp = Math.floor(Date.now() / 1000) + 36_000;
  const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'prueba@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated' })}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 36_000, expires_at: exp, user };
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'content-range': '0-0/0' };
  await ctx.route((u) => u.hostname !== '127.0.0.1' && u.hostname !== 'mock.supabase.co', (r) => r.abort());
  await ctx.route('https://mock.supabase.co/**', async (r) => {
    const q = r.request();
    const u = new URL(q.url());
    const path = decodeURIComponent(u.pathname);
    const m = q.method();
    if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: 'ok' });
    if (path.includes('/auth/')) return r.fulfill({ status: 200, headers: H, json: user });
    if (path.includes('/storage/')) {
      if (path.includes('/object/list/')) {
        const { prefix, search = '' } = q.postDataJSON() as { prefix: string; search?: string };
        const dir = `${prefix.replace(/\/$/, '')}/`;
        const rows = [...cloud].filter(([k]) => k.startsWith(dir) && !k.slice(dir.length).includes('/') && k.slice(dir.length).startsWith(search)).map(([k, v]) => ({ id: k, name: k.slice(dir.length), updated_at: v.at, created_at: v.at, metadata: {} }));
        return r.fulfill({ status: 200, headers: H, json: rows });
      }
      const key = path.split('/assets/')[1] ?? '';
      if (m === 'DELETE') {
        for (const k of (q.postDataJSON() as { prefixes?: string[] }).prefixes ?? []) cloud.delete(k);
        return r.fulfill({ status: 200, headers: H, json: [] });
      }
      if (m === 'POST' || m === 'PUT') {
        if (path.includes('/object/sign/')) return r.fulfill({ status: 200, headers: H, json: [] });
        cloud.set(key, { body: fileIn(r), at: new Date().toISOString() });
        return r.fulfill({ status: 200, headers: H, json: { Key: key, Id: '1' } });
      }
      const f = cloud.get(key);
      return f ? r.fulfill({ status: 200, headers: { ...H, 'content-type': key.endsWith('json') ? 'application/json' : 'image/webp' }, body: f.body }) : r.fulfill({ status: 404, headers: H, json: { message: 'no' } });
    }
    let rows = tables[path.split('/').pop() ?? ''] ?? [];
    const id = u.searchParams.get('id');
    if (id?.startsWith('eq.')) rows = rows.filter((x) => x.id === id.slice(3));
    // Avisos de SideShift: solo lo que está sin ver o aceptado allá.
    if (u.searchParams.get('seen') === 'eq.false') rows = rows.filter((x) => x.seen === false);
    if (u.searchParams.get('external_status')) rows = rows.filter((x) => `eq.${x.external_status}` === u.searchParams.get('external_status'));
    // Lo archivado se separa como en la base de datos real.
    const arc = u.searchParams.get('archived_at');
    if (arc === 'is.null') rows = rows.filter((x) => !x.archived_at);
    if (arc === 'not.is.null') rows = rows.filter((x) => x.archived_at);
    if (/vnd\.pgrst\.object/.test(q.headers().accept ?? '')) return rows[0] ? r.fulfill({ status: 200, headers: H, json: rows[0] }) : r.fulfill({ status: 406, headers: H, json: { code: 'PGRST116', details: '0 rows', message: 'x' } });
    return r.fulfill({ status: 200, headers: { ...H, 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` }, json: rows });
  });
  await ctx.addInitScript((s) => { try { localStorage.setItem('sb-mock-auth-token', s); } catch { /* marco cerrado: la vista previa de un correo no guarda nada */ } }, JSON.stringify(session));
  return cloud;
}

/** Errores de la página: si algo se rompe, la prueba dice qué fue. */
export function watch(page: Page): string[] {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  return errs;
}

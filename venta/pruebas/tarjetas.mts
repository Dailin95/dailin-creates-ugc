// Corre el seguimiento de Card Studio con la función «tarjetas» de verdad y Supabase y Resend de mentira en memoria.
// node --experimental-strip-types venta/pruebas/tarjetas.mts
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
type Row = Record<string, any>;
const G = globalThis as any, R = new URL('../../', import.meta.url).pathname, W = '/tmp/fn-tarjetas';
const T: Record<string, Row[]> = {}; G.T = T;
execSync(`rm -rf ${W} && mkdir -p ${W} && cp -r ${R}supabase/functions/_shared ${R}supabase/functions/tarjetas ${W}`);
writeFileSync(`${W}/sb.ts`, `export const createClient = (_u, _k, o) => { const who = o?.global?.headers?.Authorization ?? '';
 const q = (n) => { const f = []; let op = 'sel', p, one = 0, ord = '', lim = 1e9; const a = { select: () => a, insert: (x) => (op = 'ins', p = x, a), update: (x) => (op = 'upd', p = x, a), delete: () => (op = 'del', a),
  eq: (k, v) => (f.push((r) => r[k] === v), a), lt: (k, v) => (f.push((r) => r[k] < v), a), gte: (k, v) => (f.push((r) => r[k] >= v), a), like: () => a, order: (k) => (ord = k, a), limit: (x) => (lim = x, a), maybeSingle: () => (one = 1, a), single: () => (one = 1, a),
  then(x, y) { let out = (T[n] ??= []).filter((r) => f.every((g) => g(r))); if (ord) out = [...out].sort((m, z) => (m[ord] < z[ord] ? 1 : -1)); out = out.slice(0, lim); if (op === 'upd') out.forEach((r) => Object.assign(r, p)); out = structuredClone(out); return Promise.resolve({ data: one ? out[0] ?? null : out, count: out.length, error: null }).then(x, y); } }; return a; };
 return { from: q, auth: { getUser: async () => ({ data: { user: who === 'Bearer dt' ? { id: 'du', email: 'd@d.com' } : null } }) }, storage: { from: () => ({}) } }; };`);
let handler: (r: Request) => Promise<Response>;
const env: Row = { SUPABASE_URL: 'https://b.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's', RESEND_API_KEY: 'r', STRIPE_SECRET_KEY: '' };
G.Deno = { env: { get: (k: string) => env[k], toObject: () => env }, serve: (h: any) => { handler = h; } };
const f = `${W}/tarjetas/index.ts`; writeFileSync(f, readFileSync(f, 'utf8').replace("'npm:@supabase/supabase-js@2'", "'../sb.ts'")); await import(f);
const mails: Row[] = []; let up = true;
G.fetch = async (u: string, o: any) => { if (!String(u).includes('resend')) throw new Error(u); if (!up) return new Response('{}', { status: 500 }); mails.push(JSON.parse(o.body)); return new Response('{"id":1}'); };
let bad = 0; const ok = (n: string, c: unknown, x: unknown = '') => { if (!c) bad++; console.log(c ? '✓' : '✗ MAL', n, c ? '' : JSON.stringify(x)); };
const call = async (b: Row | '', h: Row = {}, q = '') => { const r = await handler(new Request(`https://f/tarjetas${q}`, { method: 'POST', headers: h, body: b ? JSON.stringify(b) : '' })); return { s: r.status, ...((await r.json()) as Row) } as Row; };
const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
const order = (id: string, email: string, d: number, p = {}): Row => ({ id, owner_id: 'du', token: id.repeat(48).slice(0, 48), status: 'paid', title: `Tarjeta ${id}`, lang: 'es', files: [], email, amount_cents: 799, currency: 'USD', is_free: false, news: true, steps: 0, paid_at: ago(d), ...p });
T.app_tokens = [{ name: 'cron', token: 'cr' }];
T.card_shop = [{ owner_id: 'du', price_cents: 799, is_open: true, follow: false, address: 'PO Box 1, Ciudad', look: {}, mails: { 1: { title: 'Mi título' } } }];
T.card_orders = [order('a', 'a@a.com', 4), order('b', 'a@a.com', 9), order('c', 'c@c.com', 4, { lang: 'en' }), order('d', 'd@x.com', 4, { news: false }), order('e', 'e@e.com', 1), order('f', 'f@f.com', 4, { status: 'off' })];
const S = T.card_shop[0], day = () => call({ action: 'daily', token: 'cr' }), by = (id: string) => T.card_orders.find((o) => o.id === id)!;
ok('diario con llave', (await call({ action: 'daily', token: 'x' })).s === 401);
ok('apagado no manda', (await day()).sent === 0);
S.follow = true; S.address = ''; ok('sin dirección no manda', (await day()).sent === 0); S.address = 'PO Box 1, Ciudad';
up = false; ok('si el correo falla, queda para mañana', (await day()).sent === 0 && by('a').steps === 0); up = true;
let r = await day(); ok('uno por persona, aunque tenga dos tarjetas', r.sent === 2 && mails.map((m) => m.to[0]).sort().join() === 'a@a.com,c@c.com', mails.map((m) => m.to));
ok('no se repite', (await day()).sent === 0);
const es = mails.find((m) => m.to[0] === 'a@a.com')!, en = mails.find((m) => m.to[0] === 'c@c.com')!;
ok('en su idioma, con logo, baja y dirección', es.html.includes('Mi título') && en.subject === 'Have you sent your card yet?' && mails.every((m) => m.html.includes('/tarjetas/logo-correo.png') && m.html.includes('/tarjetas/baja/?t=') && m.html.includes('PO Box 1') && m.headers['List-Unsubscribe-Post']));
by('a').paid_at = ago(22); by('b').paid_at = ago(40); by('c').paid_at = ago(22); S.is_open = false; ok('venta cerrada: el segundo espera', (await day()).sent === 0);
S.is_open = true; await call('', {}, `?baja=${by('a').token}`); ok('la baja vale para todas sus tarjetas', !by('a').news && !by('b').news && by('c').news);
r = await day(); ok('segundo correo, solo a quien sigue', r.sent === 1 && mails.at(-1)!.to[0] === 'c@c.com' && mails.at(-1)!.html.includes('/tarjetas/"'), r);
ok('después no hay más', (await day()).sent === 0);
ok('baja con enlace malo', (await call({ action: 'bye', token: 'x' })).s === 404);
const n = mails.length, adm = { Authorization: 'Bearer dt' }; r = await call({ action: 'mail-test', n: 2, lang: 'en' }, adm); ok('prueba a su correo', r.to === 'd@d.com' && mails.length === n + 1 && mails.at(-1)!.subject.startsWith('[Prueba] Who'), r);
ok('prueba solo Dailin', (await call({ action: 'mail-test', n: 1 }, { Authorization: 'Bearer otra' })).s === 401);
console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exit(bad ? 1 : 0);

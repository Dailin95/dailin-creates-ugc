// Corre la función «venta» y la función «cuentas» de verdad, con Supabase, Stripe y Resend de mentira en memoria.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
const R = new URL('../../', import.meta.url).pathname; // node --experimental-strip-types venta/pruebas/venta.mts
type Row = Record<string, any>;
const mk = () => ({ t: {} as Record<string, Row[]>, users: [] as Row[] });
const V = mk(), C = mk(); (globalThis as any).DBS = { v: V, c: C }; (globalThis as any).ENV = {}; (globalThis as any).BG = [];
const client = `export function createClient(u){ const D = u.includes('ctlp') ? DBS.c : DBS.v;
 const q = (n) => { let f=[], op='sel', p, one=0, lim=1e9, head=false; const T=()=> (D.t[n] ??= []);
  const api = { select(_c,o){ if(o?.head) head=true; return api }, insert(x){op='ins';p=x;return api}, upsert(x){op='ups';p=x;return api}, update(x){op='upd';p=x;return api}, delete(){op='del';return api},
   eq(k,v){f.push(r=>r[k]===v);return api}, gte(k,v){f.push(r=>r[k]>=v);return api}, lt(k,v){f.push(r=>r[k]<v);return api}, like(k,v){const re=new RegExp('^'+v.replace(/%/g,'.*')+'$');f.push(r=>re.test(r[k]));return api}, or(){f.push(r=>!r.account_at||!r.emailed_at);return api},
   limit(x){lim=x;return api}, maybeSingle(){one=1;return api}, single(){one=2;return api},
   then(a,b){ let out; const now=new Date().toISOString();
    if(op==='ins'){ if(n==='app_tokens'&&T().some(r=>r.name===p.name)) return Promise.resolve({data:null,error:{message:'dup'}}).then(a,b); const r={id:crypto.randomUUID(),created_at:now,steps:0,account_at:null,emailed_at:null,session_id:null,paid_at:null,status:'pending',is_free:false,news:false,currency:'USD',amount_cents:0,...p}; T().push(r); out=[r]; }
    else if(op==='ups'){ const k=n==='app_tokens'?'name':n==='invites'?'email':'id'; const r=T().find(r=>r[k]===p[k]); if(r) Object.assign(r,p); else T().push({...p}); out=[p]; }
    else { out=T().filter(r=>f.every(x=>x(r))).slice(0,lim); if(op==='upd') out.forEach(r=>Object.assign(r,p)); if(op==='del') D.t[n]=T().filter(r=>!out.includes(r)); }
    out=structuredClone(out); return Promise.resolve({data: head?null: one? out[0]??null: out, count: out.length, error:null}).then(a,b) } }; return api };
 return { from:q, auth:{ getUser: async(t)=>({data:{user:D.users.find(x=>x.tok===t)??null}}), admin:{ createUser: async({email})=>{const u={id:crypto.randomUUID(),email};D.users.push(u);(D.t.members??=[]).push({owner_id:u.id,email,active:true});return{data:{user:u},error:null}}, generateLink: async()=>({data:{properties:{email_otp:'654321'}},error:null}), updateUserById: async(id,x)=>{Object.assign(D.users.find(u=>u.id===id),x);return{data:{},error:null}}, deleteUser: async()=>({data:{},error:null}) } }, storage:{from:()=>({list:async()=>({data:[],error:null})})} } }`;
mkdirSync('/tmp/fn', { recursive: true });
let handler: any; (globalThis as any).Deno = { env: { get: (k: string) => (globalThis as any).ENV[k], toObject: () => (globalThis as any).ENV }, serve: (h: any) => { handler = h; } };
(globalThis as any).EdgeRuntime = { waitUntil: (p: any) => (globalThis as any).BG.push(p) };
writeFileSync('/tmp/fn/sb.ts', client);
execSync(`rm -rf /tmp/fn/_shared && cp -r ${R}supabase/functions/_shared /tmp/fn/_shared`);
const load = async (name: string, dir: string) => { execSync(`rm -rf /tmp/fn/${name} && cp -r ${R}${dir} /tmp/fn/${name}`); const f = `/tmp/fn/${name}/index.ts`; writeFileSync(f, readFileSync(f, 'utf8').replace("'npm:@supabase/supabase-js@2'", "'../sb.ts'")); await import(f); return handler as (r: Request) => Promise<Response>; };
(globalThis as any).ENV = { SUPABASE_URL: 'https://ctlp.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sc' }; const cuentas = await load('cuentas', 'venta/funciones/cuentas');
(globalThis as any).ENV = { SUPABASE_URL: 'https://bapj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sv', STRIPE_SECRET_KEY: ['sk', 'test', 'x1'].join('_'), RESEND_API_KEY: 'r' }; const venta = await load('venta', 'supabase/functions/venta');
const mails: Row[] = [], stripe: Row = {}; let mailOk = true, accOk = true;
(globalThis as any).fetch = async (u: string, o: any = {}) => { u = String(u); const J = (x: any, s = 200) => new Response(JSON.stringify(x), { status: s });
  if (u.includes('/functions/v1/cuentas')) return accOk ? cuentas(new Request(u, o)) : J({ error: 'server' }, 500);
  if (u.includes('resend')) { if (!mailOk) return J({}, 500); mails.push(JSON.parse(o.body)); return J({ id: 1 }); }
  if (u.endsWith('/account')) return J({ id: 'acct_1', charges_enabled: true }); if (u.includes('webhook_endpoints?')) return J({ data: [] }); if (u.endsWith('webhook_endpoints')) return J({ secret: 'wh' });
  if (u.endsWith('checkout/sessions')) { const f = Object.fromEntries(new URLSearchParams(o.body)); const s = { id: 'cs_' + Object.keys(stripe).length, url: 'https://checkout.stripe.com/x', payment_status: 'unpaid', amount_total: +f['line_items[0][price_data][unit_amount]'], currency: 'usd', metadata: { center_order: f['metadata[center_order]'] }, f }; stripe[s.id] = s; return J(s); }
  const m = /sessions\/(\w+)/.exec(u); if (m) return J(stripe[m[1]]); throw new Error(u); };
let bad = 0; const ok = (n: string, c: any, x: any = '') => { if (!c) bad++; console.log(c ? '✓' : '✗ MAL', n, c ? '' : JSON.stringify(x)); };
const call = async (b: any, h: any = {}, q = '') => { const r = await venta(new Request('https://f/venta' + q, { method: 'POST', headers: h, body: typeof b === 'string' ? b : JSON.stringify(b) })); return { s: r.status, ...(await r.json()) } as any; };
const hook = (type: string, object: any, secret = 'wh') => { const b = JSON.stringify({ type, data: { object } }), t = Math.floor(Date.now() / 1000); return call(b, { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${b}`).digest('hex')}` }); };
const D = 'du'; V.users.push({ id: D, tok: 'dt', email: 'd@d.com' }, { id: 'otra', tok: 'ot' }); V.t.center_shop = [{ owner_id: D, price_cents: 2799, is_open: false, follow: false, address: '', look: { logo: 'du/brand/logo.png' }, mails: { 1: { title: 'Mi título propio' } } }]; V.t.app_tokens = [{ name: 'cron', token: 'cr' }];
const buy = (email: string, x = {}) => call({ action: 'checkout', email, name: 'Ana <b>', agree: true, news: true, ...x });
ok('cerrada no vende', (await buy('a@a.com')).error === 'closed'); ok('estado solo Dailin', (await call({ action: 'status' }, { Authorization: 'Bearer ot' })).s === 401);
let r = await call({ action: 'status' }, { Authorization: 'Bearer dt' }); ok('sin llave pública la otra base no obedece', r.accounts === null, r);
C.t.app_tokens = [structuredClone(V.t.app_tokens.find((x) => x.name === 'venta_publica'))!]; r = await call({ action: 'status' }, { Authorization: 'Bearer dt' }); ok('conectado', r.connected && r.hook && r.accounts?.members === 0, r);
ok('llave pública sin parte privada', !('d' in JSON.parse(C.t.app_tokens[0].token)));
ok('firma falsa', (await cuentas(new Request('https://x', { method: 'POST', headers: { 'x-hora': String(Date.now()), 'x-firma': 'A'.repeat(88) }, body: '{"action":"open","email":"z@z.com"}' }))).status === 401); ok('sin firma', (await cuentas(new Request('https://x', { method: 'POST', body: '{"action":"open","email":"z@z.com"}' }))).status === 400);
V.t.center_shop[0].is_open = true; ok('sin aceptar condiciones', (await buy('a@a.com', { agree: false })).error === 'agree'); ok('correo malo', (await buy('aa')).error === 'email');
r = await buy(' A@a.com '); ok('va a Stripe', r.url?.startsWith('https://checkout'), r); const o = V.t.center_orders[0], s = stripe.cs_0; ok('precio $27.99 y pago único', s.f['line_items[0][price_data][unit_amount]'] === '2799' && s.f.mode === 'payment' && s.f.customer_email === 'a@a.com', s.f); ok('nombre limpio', o.name === 'Ana b', o.name);
ok('sin pagar no hay cuenta', (await call({ action: 'view', token: o.token })).pending && C.users.length === 0);
s.payment_status = 'paid'; ok('firma de Stripe mala', (await hook('checkout.session.completed', s, 'no')).s === 400 && o.status === 'pending');
await Promise.all([hook('checkout.session.completed', s), call({ action: 'view', token: o.token }), hook('checkout.session.completed', s)]);
ok('una cuenta y una bienvenida', C.users.length === 1 && mails.length === 1 && mails[0].to[0] === 'a@a.com', [C.users.length, mails.length]); r = await call({ action: 'view', token: o.token }); ok('lista', r.ready && r.mailed && r.email === 'a@a.com', r); ok('no cobra dos veces', (await buy('a@a.com')).error === 'have');
ok('otro cobro de Stripe se ignora', (await hook('checkout.session.completed', { payment_status: 'paid', metadata: { card_order: 'x' } })).received);
const code = async (e: string) => { const x = await call({ action: 'code', email: e }); await Promise.all((globalThis as any).BG.splice(0)); return x; };
const n0 = mails.length; ok('código', (await code('a@a.com')).ok && mails.at(-1)!.text.includes('654321')); const same = await code('nadie@x.com'); ok('correo sin cuenta: misma respuesta, sin correo', same.ok && mails.length === n0 + 1); for (let i = 0; i < 9; i++) await code('a@a.com'); ok('tope de códigos', mails.length === n0 + 5, mails.length - n0);
const day = async (d: number) => { o.paid_at = new Date(Date.now() - d * 864e5).toISOString(); return call({ action: 'daily', token: 'cr' }); };
ok('diario con llave', (await call({ action: 'daily', token: 'x' })).s === 401); ok('sin dirección no hay seguimiento', (await day(3)).sent === 0);
Object.assign(V.t.center_shop[0], { follow: true, address: 'PO Box 1, Ciudad' }); const m0 = mails.length; await day(1); ok('día 1 nada', mails.length === m0); await day(2); await day(2); await day(5); await day(5); await day(10); await day(30); ok('tres correos, uno por vez', mails.length === m0 + 3, mails.length - m0);
ok('baja, dirección y botón de Gmail', mails.slice(m0).every((m) => m.html.includes('/baja/?t=') && m.html.includes('PO Box 1') && m.headers['List-Unsubscribe-Post'])); 
await buy('b@b.com', { news: false }); const o2 = V.t.center_orders.at(-1)!; stripe.cs_1.payment_status = 'paid'; await hook('checkout.session.completed', stripe.cs_1); o2.paid_at = '2020-01-01'; const m1 = mails.length; await call({ action: 'daily', token: 'cr' }); ok('sin inscribirse no recibe seguimiento', mails.length === m1);
await call('', {}, `?baja=${o.token}`); ok('baja', o.news === false);
await buy('c@c.com'); const o3 = V.t.center_orders.at(-1)!; stripe.cs_2.payment_status = 'paid'; accOk = false; await hook('checkout.session.completed', stripe.cs_2); ok('base caída: queda pagada y pendiente', o3.status === 'paid' && !o3.account_at); accOk = true; r = await call({ action: 'daily', token: 'cr' }); ok('se arregla sola', o3.account_at && o3.emailed_at, r);
const adm = { Authorization: 'Bearer dt' }; r = await call({ action: 'email', id: o3.id, email: 'c2@c.com' }, adm); ok('corregir correo', r.ok && C.t.members.some((m) => m.email === 'c2@c.com') && mails.at(-1)!.to[0] === 'c2@c.com', r); r = await call({ action: 'off', id: o3.id }, adm); ok('apagar', C.t.members.find((m) => m.email === 'c2@c.com')!.active === false, r); await call({ action: 'on', id: o3.id }, adm); ok('encender', C.t.members.find((m) => m.email === 'c2@c.com')!.active);
await hook('charge.refunded', { refunded: true, metadata: { center_order: o2.id } }); ok('reembolso cierra el acceso', o2.status === 'refunded' && !C.t.members.find((m) => m.email === 'b@b.com')!.active);
r = await call({ action: 'gift', email: 'g@g.com', name: 'G' }, adm); ok('regalo', r.account && r.mail, r); ok('admin cerrado a otras', (await call({ action: 'gift', email: 'h@h.com' }, { Authorization: 'Bearer ot' })).s === 401); const mp = mails.length; for (const send of [0, 1, 2, 3]) await call({ action: 'preview', send }, adm);
const pv = mails.slice(mp); ok('cuatro pruebas a su correo, con su logo y su texto', pv.length === 4 && pv.every((m) => m.to[0] === 'd@d.com' && m.subject.startsWith('[Prueba]') && m.html.includes('/object/public/portfolio/du/brand/logo.png')) && pv[1].html.includes('Mi título propio'), pv.map((m) => m.subject)); ok('prueba que no existe', (await call({ action: 'preview', send: 9 }, adm)).error === 'action'); ok('prueba solo Dailin', (await call({ action: 'preview', send: 0 }, { Authorization: 'Bearer ot' })).s === 401); writeFileSync('/tmp/mails.html', pv.map((m) => m.html).join(''));
console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exit(0);

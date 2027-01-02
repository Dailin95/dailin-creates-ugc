// Edge Function "venta": vende «Mi Centro» (/mi-centro/), pago único.
// Públicas:
//  shop     → precio y si la venta está abierta
//  checkout → guarda el pedido y devuelve la página de pago de Stripe
//  view     → estado de un pedido por su enlace secreto (página de «listo»)
//  code     → código para entrar o cambiar la contraseña del Centro que compró
//  bye      → baja de los correos de seguimiento (también por POST a ?baja=<token>, el botón de Gmail)
//  webhook  → aviso de Stripe (cabecera stripe-signature)
// Con la sesión de Dailin: status, gift, resend, email (corregir el correo), off, on, preview.
// Con el token interno: daily.
// verify_jwt=false. Las cuentas viven en OTRO proyecto: aquí solo se le pide, con firma, que las abra o las cierre.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { fileAt, type Look, type Mail, type Mails } from '../_shared/promail.ts';
import { cleanEmail, cleanName, EMAIL, money, sessionParams, sha, TOKEN, validSignature } from './core.ts';
import { codeMail, due, saleMail, STEPS } from './correos.ts';
import { KEY, LIVE } from './key.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = createClient(url, service, { auth: { persistSession: false } });
const HOOK = `${url}/functions/v1/venta`;
const ACCOUNTS = 'https://ctlplfezniqkjnveoigc.supabase.co/functions/v1/cuentas';
const VERSION = '2026-05-27.dahlia';
const SITE = 'https://creates.thelaunchera.com';
const FROM = 'Mi Centro <creates@thelaunchera.com>';
const REPLY = 'hello@thelaunchera.com';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-vitrina', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
class Fail extends Error {
  code: string; status: number;
  constructor(code: string, status = 400) { super(code); this.code = code; this.status = status; }
}
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
const now = () => new Date().toISOString();

type Shop = { owner_id: string; price_cents: number; is_open: boolean; follow: boolean; address: string; look: Look; mails: Mails };
type Order = { id: string; owner_id: string; token: string; status: string; email: string; name: string; news: boolean; is_free: boolean; amount_cents: number; currency: string; session_id: string | null; paid_at: string | null; account_at: string | null; emailed_at: string | null; steps: number };
type Session = { id: string; url?: string; payment_status: string; amount_total: number | null; currency: string | null; metadata?: Record<string, string> | null };

/* ——— Cuentas en el otro proyecto. La llave privada nace aquí y nunca sale de esta base. ——— */
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
async function signer(): Promise<CryptoKey> {
  const read = async () => must(await admin.from('app_tokens').select('token').eq('name', 'venta_privada').maybeSingle()) as { token: string } | null;
  let k = await read();
  if (!k) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const [priv, pub] = await Promise.all([crypto.subtle.exportKey('jwk', pair.privateKey), crypto.subtle.exportKey('jwk', pair.publicKey)]);
    const made = await admin.from('app_tokens').insert({ name: 'venta_privada', token: JSON.stringify(priv) });
    if (!made.error) must(await admin.from('app_tokens').upsert({ name: 'venta_publica', token: JSON.stringify({ kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }) }));
    k = await read();
  }
  return crypto.subtle.importKey('jwk', JSON.parse(k!.token), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}
async function accounts<T>(body: Record<string, unknown>): Promise<T> {
  const raw = JSON.stringify(body), ts = String(Date.now());
  const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signer(), new TextEncoder().encode(`${ts}.${raw}`)));
  const res = await fetch(ACCOUNTS, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-hora': ts, 'x-firma': sig }, body: raw, signal: AbortSignal.timeout(20_000) });
  const j = await res.json().catch(() => ({})) as { error?: string };
  if (!res.ok) { console.error('cuentas', res.status, j.error ?? ''); throw new Fail(j.error === 'email' ? 'taken' : 'accounts', 502); }
  return j as T;
}

async function stripe<T>(method: string, path: string, form?: Record<string, string>, idem?: string): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Stripe-Version': VERSION, 'Content-Type': 'application/x-www-form-urlencoded', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { console.error('stripe', res.status, path.split('?')[0], (j as { error?: { code?: string } }).error?.code ?? ''); throw new Fail('stripe', 502); }
  return j as T;
}
async function ensureHook(account: string) {
  const name = `venta_webhook_${account}_${LIVE ? 'live' : 'test'}`;
  if (must(await admin.from('app_tokens').select('token').eq('name', name).maybeSingle())) return;
  const list = await stripe<{ data: { id: string; url: string }[] }>('GET', 'webhook_endpoints?limit=100');
  for (const h of list.data.filter((x) => x.url === HOOK)) await stripe('DELETE', `webhook_endpoints/${h.id}`);
  const made = await stripe<{ secret: string }>('POST', 'webhook_endpoints', { url: HOOK, api_version: VERSION, description: 'Mi Centro: compras', 'enabled_events[0]': 'checkout.session.completed', 'enabled_events[1]': 'charge.refunded' });
  must(await admin.from('app_tokens').upsert({ name, token: made.secret }));
}

async function mail(to: string, m: Mail, extra: Record<string, unknown> = {}): Promise<boolean> {
  const env = Deno.env.toObject();
  const rk = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!rk) return false;
  const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env[rk]}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY, ...m, ...extra }) }).catch(() => null);
  if (!res?.ok) console.error('correo', res?.status ?? 'sin respuesta');
  return Boolean(res?.ok);
}
async function push(owner: string, title: string, body: string) {
  const { data: k } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (!k) return;
  const keys: VapidKeys = { publicKey: k.public_key, privateJwk: k.private_jwk };
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('owner_id', owner);
  await Promise.allSettled((subs ?? []).map((s) => sendPush(s, { title, body, url: `${SITE}/centro/venta`, tag: 'venta' }, keys, 'mailto:creates@thelaunchera.com')));
}

const shop = async () => must(await admin.from('center_shop').select('owner_id,price_cents,is_open,follow,address,look,mails').limit(1).maybeSingle()) as Shop | null;
const file = fileAt(url, SITE);
const write = (n: number, o: Order, s: Shop | null, address = s?.address.trim() ?? '') => saleMail(n, o, { mails: s?.mails ?? {}, look: s?.look ?? {}, address, file });
const byId = async (id: string) => must(await admin.from('center_orders').select('*').eq('id', id).maybeSingle()) as Order | null;
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Abre la cuenta y manda la bienvenida. Se puede repetir: cada paso anota cuándo quedó hecho. */
async function deliver(o: Order): Promise<{ account: boolean; mail: boolean }> {
  let account = Boolean(o.account_at), sent = Boolean(o.emailed_at);
  if (!account) {
    await accounts({ action: 'open', email: o.email });
    must(await admin.from('center_orders').update({ account_at: now() }).eq('id', o.id));
    account = true;
  }
  if (!sent) {
    sent = await mail(o.email, write(0, o, await shop()));
    if (sent) must(await admin.from('center_orders').update({ emailed_at: now() }).eq('id', o.id));
  }
  return { account, mail: sent };
}
/** Marca el pedido pagado una sola vez, aunque avisen a la vez Stripe y la página de «listo». */
async function markPaid(o: Order, s: Session): Promise<void> {
  const row = { status: 'paid', amount_cents: s.amount_total ?? 0, currency: (s.currency ?? 'usd').toUpperCase(), paid_at: now(), ip_hash: null };
  const done = must(await admin.from('center_orders').update(row).eq('id', o.id).eq('status', 'pending').select('*')) as Order[];
  if (!done.length) return;
  const d = await deliver(done[0]).catch((e) => { console.error('entrega', o.id, (e as Error).message); return { account: false, mail: false }; });
  const note = !d.account ? 'Su cuenta no se abrió: toca «Reenviar acceso» en tu Centro.' : !d.mail ? 'El correo no salió: toca «Reenviar acceso».' : 'Ya tiene su acceso.';
  await push(o.owner_id, `Vendiste un Centro: ${money(row.amount_cents, row.currency)}`, note).catch(() => undefined);
}

const ipOf = async (req: Request) => sha(`${(req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()}|${service}`);
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

async function checkout(req: Request, b: Body): Promise<Response> {
  const s = await shop();
  if (!s?.is_open || !KEY) throw new Fail('closed', 403);
  const email = cleanEmail(b.email), name = cleanName(b.name);
  if (!EMAIL.test(email)) throw new Fail('email');
  if (b.agree !== true) throw new Fail('agree');
  const ip_hash = await ipOf(req);
  const [mine, all, had] = await Promise.all([
    admin.from('center_orders').select('id', { count: 'exact', head: true }).eq('ip_hash', ip_hash).gte('created_at', ago(1)),
    admin.from('center_orders').select('id', { count: 'exact', head: true }).eq('status', 'pending').gte('created_at', ago(1)),
    admin.from('center_orders').select('id').eq('email', email).eq('status', 'paid').limit(1)
  ]);
  if ((mine.count ?? 0) >= 8 || (all.count ?? 0) >= 80) throw new Fail('busy', 429);
  if (must(had)?.length) throw new Fail('have', 409);
  const o = must(await admin.from('center_orders').insert({ owner_id: s.owner_id, token: newToken(), email, name, news: b.news === true, amount_cents: s.price_cents, ip_hash }).select('*').single()) as Order;
  const ses = await stripe<Session>('POST', 'checkout/sessions', sessionParams(o, s.price_cents, SITE), `center-${o.id}`);
  must(await admin.from('center_orders').update({ session_id: ses.id }).eq('id', o.id));
  return json({ url: ses.url });
}
async function view(token: unknown): Promise<Response> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new Fail('missing', 404);
  const find = async () => must(await admin.from('center_orders').select('*').eq('token', token).maybeSingle()) as Order | null;
  let o = await find();
  if (o?.status === 'pending' && o.session_id) {
    const ses = await stripe<Session>('GET', `checkout/sessions/${encodeURIComponent(o.session_id)}`);
    if (ses.payment_status === 'paid') { await markPaid(o, ses); o = await find(); }
  }
  if (o?.status === 'pending') return json({ pending: true });
  if (!o || o.status !== 'paid') throw new Fail('missing', 404);
  return json({ email: o.email, name: o.name, ready: Boolean(o.account_at), mailed: Boolean(o.emailed_at) });
}
/** Contesta lo mismo exista o no la cuenta, y tarda lo mismo. */
async function code(req: Request, b: Body): Promise<Response> {
  const email = cleanEmail(b.email);
  if (!EMAIL.test(email)) throw new Fail('email');
  const ip = await ipOf(req), who = await sha(`${email}|${service}`);
  const work = async () => {
    const n = async (col: string, v: string, h: number) => (await admin.from('center_asks').select('id', { count: 'exact', head: true }).eq(col, v).gte('created_at', ago(h))).count ?? 0;
    if (await n('who', who, 1) >= 5 || await n('who', who, 24) >= 10 || await n('ip', ip, 1) >= 15) return;
    must(await admin.from('center_asks').insert({ who, ip }));
    const r = await accounts<{ code?: string }>({ action: 'code', email });
    if (r.code) await mail(email, codeMail(r.code, (await shop())?.look ?? {}, file));
  };
  EdgeRuntime.waitUntil(work().catch((e) => console.error('codigo', (e as Error).message)));
  return json({ ok: true });
}
async function bye(token: unknown): Promise<Response> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new Fail('missing', 404);
  must(await admin.from('center_orders').update({ news: false }).eq('token', token));
  return json({ ok: true });
}

async function webhook(req: Request): Promise<Response> {
  const body = await req.text();
  const rows = must(await admin.from('app_tokens').select('token').like('name', `venta_webhook_%_${LIVE ? 'live' : 'test'}`)) as { token: string }[];
  let ok = false;
  for (const r of rows) if (await validSignature(body, req.headers.get('stripe-signature') ?? '', r.token)) { ok = true; break; }
  if (!ok) return json({ error: 'signature' }, 400);
  const e = JSON.parse(body) as { type: string; data: { object: Session & { refunded?: boolean } } };
  const x = e.data.object, id = x.metadata?.center_order;
  // La misma cuenta de Stripe cobra facturas y tarjetas: lo que no trae `center_order` no es de aquí.
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json({ received: true });
  const o = await byId(id);
  if (o && e.type === 'checkout.session.completed' && x.payment_status === 'paid') await markPaid(o, x);
  if (o && e.type === 'charge.refunded' && x.refunded && o.status === 'paid') {
    // Si no se pudo cerrar, Stripe vuelve a avisar.
    await accounts({ action: 'off', email: o.email });
    must(await admin.from('center_orders').update({ status: 'refunded', news: false }).eq('id', o.id));
  }
  return json({ received: true });
}

async function daily() {
  const s = await shop();
  const out = { fixed: 0, sent: 0, purged: 0 };
  if (!s) return out;
  const paid = must(await admin.from('center_orders').select('*').eq('status', 'paid').or('account_at.is.null,emailed_at.is.null').limit(50)) as Order[];
  for (const o of paid) await deliver(o).then((d) => { if (d.account && d.mail) out.fixed++; }, (e) => console.error('entrega', o.id, (e as Error).message));
  // Sin dirección postal no sale ningún correo promocional: la ley de Estados Unidos la exige.
  if (s.follow && s.address.trim().length >= 10) {
    const list = must(await admin.from('center_orders').select('*').eq('status', 'paid').eq('news', true).lt('steps', STEPS.length - 1).limit(300)) as Order[];
    for (const o of list) {
      const n = due(o, s.mails);
      if (!n || out.sent >= 40) continue;
      // Se aparta antes de enviar: dos turnos a la vez no lo mandan dos veces.
      const mine = must(await admin.from('center_orders').update({ steps: n }).eq('id', o.id).eq('steps', o.steps).eq('news', true).select('id')) as { id: string }[];
      if (!mine.length) continue;
      const bajas = `${HOOK}?baja=${o.token}`;
      if (await mail(o.email, write(n, o, s), { headers: { 'List-Unsubscribe': `<${bajas}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })) out.sent++;
      else must(await admin.from('center_orders').update({ steps: o.steps }).eq('id', o.id));
    }
  }
  const old = must(await admin.from('center_orders').select('*').eq('status', 'pending').lt('created_at', ago(48)).limit(200)) as Order[];
  for (const o of old) {
    try {
      if (o.session_id) {
        const ses = await stripe<Session>('GET', `checkout/sessions/${encodeURIComponent(o.session_id)}`);
        if (ses.payment_status === 'paid') { await markPaid(o, ses); continue; }
      }
      must(await admin.from('center_orders').delete().eq('id', o.id).eq('status', 'pending'));
      out.purged++;
    } catch (e) { console.error('limpiar', o.id, (e as Error).message); }
  }
  must(await admin.from('center_asks').delete().lt('created_at', ago(48)));
  return out;
}

async function mine(req: Request, b: Body): Promise<Response> {
  const { data: u } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
  const s = await shop();
  if (!u.user || !s || s.owner_id !== u.user.id) throw new Fail('session', 401);
  if (b.action === 'status') {
    const acc = await accounts<{ members: number; active: number }>({ action: 'status' }).catch(() => null);
    if (!KEY) return json({ connected: false, accounts: acc });
    const a = await stripe<{ id: string; charges_enabled?: boolean }>('GET', 'account');
    let hook = true;
    try { await ensureHook(a.id); } catch (e) { hook = false; console.error('webhook', (e as Error).message); }
    return json({ connected: true, live: LIVE, charges: a.charges_enabled !== false, hook, accounts: acc });
  }
  if (b.action === 'preview') {
    const o = { id: '00000000-0000', email: 'ejemplo@correo.com', name: cleanName(u.user.user_metadata?.name) || 'Dailin', token: '0'.repeat(48), amount_cents: s.price_cents, currency: 'USD', is_free: false } as Order;
    const n = Number(b.send), to = u.user.email ?? '';
    if (!STEPS[n]) throw new Fail('action');
    const m = write(n, o, s, s.address.trim() || '[Tu dirección postal]');
    if (!(await mail(to, { ...m, subject: `[Prueba] ${m.subject}` }))) throw new Fail('mail', 502);
    return json({ ok: true, to });
  }
  if (b.action === 'gift') {
    const email = cleanEmail(b.email);
    if (!EMAIL.test(email)) throw new Fail('email');
    const o = must(await admin.from('center_orders').insert({ owner_id: s.owner_id, token: newToken(), email, name: cleanName(b.name), status: 'paid', is_free: true, paid_at: now() }).select('*').single()) as Order;
    return json({ ok: true, ...(await deliver(o)) });
  }
  const o = b.id && /^[0-9a-f-]{36}$/i.test(b.id) ? await byId(b.id) : null;
  if (!o || o.owner_id !== s.owner_id) throw new Fail('missing', 404);
  if (b.action === 'resend') {
    if (o.status !== 'paid') throw new Fail('off', 409);
    const d = await deliver({ ...o, emailed_at: null });
    if (!d.mail) throw new Fail('mail', 502);
    return json({ ok: true, to: o.email });
  }
  if (b.action === 'email') {
    const email = cleanEmail(b.email);
    if (!EMAIL.test(email) || o.status !== 'paid') throw new Fail('email');
    if (o.account_at) await accounts({ action: 'rename', email: o.email, to: email });
    must(await admin.from('center_orders').update({ email, emailed_at: null }).eq('id', o.id));
    return json({ ok: true, ...(await deliver({ ...o, email, emailed_at: null })) });
  }
  if (b.action === 'off' || b.action === 'on') {
    const on = b.action === 'on';
    if (o.status !== (on ? 'off' : 'paid')) throw new Fail('off', 409);
    await accounts({ action: on ? 'open' : 'off', email: o.email });
    must(await admin.from('center_orders').update({ status: on ? 'paid' : 'off' }).eq('id', o.id));
    return json({ ok: true });
  }
  throw new Fail('action');
}

type Body = { action?: string; email?: string; name?: string; news?: boolean; agree?: boolean; token?: string; id?: string; send?: number };
Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') throw new Fail('action', 405);
    if (req.headers.has('stripe-signature')) return await webhook(req);
    const baja = new URL(req.url).searchParams.get('baja');
    if (baja) return await bye(baja);
    const raw = await req.text();
    if (raw.length > 4000) throw new Fail('big', 413);
    const b = JSON.parse(raw) as Body;
    if (b.action === 'shop') {
      const s = await shop();
      return json({ open: Boolean(s?.is_open && KEY), price_cents: s?.price_cents ?? null });
    }
    if (b.action === 'checkout') return await checkout(req, b);
    if (b.action === 'view') return await view(b.token);
    if (b.action === 'code') return await code(req, b);
    if (b.action === 'bye') return await bye(b.token);
    if (b.action === 'daily') {
      const t = must(await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle()) as { token: string } | null;
      if (!t?.token || b.token !== t.token) throw new Fail('session', 401);
      return json({ ok: true, ...(await daily()) });
    }
    return await mine(req, b);
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.code }, e.status);
    if (e instanceof SyntaxError) return json({ error: 'action' }, 400);
    console.error('error', (e as Error).message);
    return json({ error: 'server' }, 500);
  }
});

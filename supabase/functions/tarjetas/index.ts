// Edge Function "tarjetas": vende las tarjetas de Card Studio (/tarjetas/).
// Públicas:
//  shop     → precio y si la venta está abierta
//  checkout → revisa y guarda la tarjeta, crea el pago en Stripe y devuelve su página
//  view     → la tarjeta pagada, con enlaces de una hora a sus diseños originales
//  webhook  → aviso de Stripe (cabecera stripe-signature)
//  bye      → baja de los correos de seguimiento (también por POST a ?baja=<token>, el botón de Gmail)
// Con la sesión de Dailin: status, gift (enlace sin cobrar), resend, off, on, erase, mail-test.
// Con el token interno: purge (borra lo que nadie pagó) y daily (el correo de seguimiento que le toca a cada una).
// verify_jwt=false: las clientas no tienen cuenta y Stripe no manda sesión. Los diseños originales son privados.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { fileAt, type Look, type Mails } from '../_shared/promail.ts';
import { cardMail, due, STEPS } from './correos.ts';
import { Bad, cleanCard, EMAIL, filesOf, MAX_BODY, money, sessionParams, sha, titleOf, TOKEN, validSignature, type Card } from './core.ts';
import { KEY, LIVE } from './key.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = createClient(url, service, { auth: { persistSession: false } });
const HOOK = `${url}/functions/v1/tarjetas`;
const VERSION = '2026-05-27.dahlia';
const SITE = 'https://creates.thelaunchera.com';
const FROM = 'Pop & Peel Studio <creates@thelaunchera.com>';
const REPLY = 'hello@thelaunchera.com';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
/** `code` lo traduce la página al idioma de la clienta. */
class Fail extends Error {
  code: string; status: number;
  constructor(code: string, status = 400, m = code) { super(m); this.code = code; this.status = status; }
}
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

type Shop = { owner_id: string; price_cents: number; is_open: boolean; follow: boolean; address: string; look: Look; mails: Mails };
type Order = { id: string; owner_id: string; token: string; status: string; occ: string; title: string; lang: string; files: string[]; email: string | null; amount_cents: number; currency: string; is_free: boolean; session_id: string | null; paid_at: string | null; news: boolean; steps: number };
type Session = { id: string; url?: string; payment_status: string; amount_total: number | null; currency: string | null; metadata?: Record<string, string> | null; customer_details?: { email?: string | null } | null };

async function stripe<T>(method: string, path: string, form?: Record<string, string>, idem?: string): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Stripe-Version': VERSION, 'Content-Type': 'application/x-www-form-urlencoded', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('stripe', res.status, path.split('?')[0], (j as { error?: { code?: string } }).error?.code ?? '');
    throw new Fail('stripe', 502);
  }
  return j as T;
}
async function ensureHook(account: string) {
  const name = `tarjetas_webhook_${account}_${LIVE ? 'live' : 'test'}`;
  if (must(await admin.from('app_tokens').select('token').eq('name', name).maybeSingle())) return;
  const list = await stripe<{ data: { id: string; url: string }[] }>('GET', 'webhook_endpoints?limit=100');
  for (const h of list.data.filter((x) => x.url === HOOK)) await stripe('DELETE', `webhook_endpoints/${h.id}`);
  const made = await stripe<{ secret: string }>('POST', 'webhook_endpoints', { url: HOOK, api_version: VERSION, description: 'Pop & Peel: tarjetas pagadas', 'enabled_events[0]': 'checkout.session.completed' });
  must(await admin.from('app_tokens').upsert({ name, token: made.secret }));
}

const cardPath = (o: { owner_id: string; id: string }) => `${o.owner_id}/pedidos/${o.id}.json`;
const linkOf = (o: { token: string }) => `${SITE}/tarjetas/ver/?t=${o.token}`;
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
async function shop(): Promise<Shop | null> {
  return must(await admin.from('card_shop').select('owner_id,price_cents,is_open,follow,address,look,mails').limit(1).maybeSingle()) as Shop | null;
}
/** ¿Están en tu cuenta todos los diseños que usa esta tarjeta? Sin ellos no se cobra. */
async function hasArt(owner: string, files: string[]): Promise<boolean> {
  const r = must(await admin.storage.from('assets').list(`${owner}/tarjetas`, { limit: 1000 })) ?? [];
  const have = new Set(r.map((x: { name: string }) => x.name));
  return files.every((f) => have.has(f.replace('/', '__')));
}

async function saveCard(owner: string, card: Card, extra: Record<string, unknown>): Promise<Order> {
  const id = crypto.randomUUID();
  const row = { id, owner_id: owner, token: newToken(), occ: card.occ, title: titleOf(card), lang: card.lang, files: filesOf(card), ...extra };
  const up = await admin.storage.from('assets').upload(cardPath(row), new Blob([JSON.stringify(card)], { type: 'application/json' }), { contentType: 'application/json' });
  if (up.error) { console.error('guardar', up.error.message); throw new Fail('save', 502); }
  const r = await admin.from('card_orders').insert(row).select('*').single();
  if (r.error) { await admin.storage.from('assets').remove([cardPath(row)]); throw new Error(r.error.message); }
  return r.data as Order;
}

const file = fileAt(url, SITE);
const write = (n: number, o: Order, s: Shop | null, address = s?.address.trim() ?? '') => cardMail(n, o, { mails: s?.mails ?? {}, look: s?.look ?? {}, address, file });
async function send(to: string, m: { subject: string; html: string; text: string }, extra: Record<string, unknown> = {}): Promise<boolean> {
  const env = Deno.env.toObject();
  const rk = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!rk || !EMAIL.test(to)) return false;
  const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env[rk]}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY, ...m, ...extra }) }).catch(() => null);
  if (!res?.ok) console.error('correo', res?.status ?? 'sin respuesta');
  return Boolean(res?.ok);
}
async function mailCard(o: Order): Promise<boolean> {
  if (!o.email || !(await send(o.email, write(0, o, await shop())))) return false;
  must(await admin.from('card_orders').update({ emailed_at: new Date().toISOString() }).eq('id', o.id));
  return true;
}
/** Se da de baja el correo completo: quien compró tres tarjetas no tiene que hacerlo tres veces. */
async function bye(token: unknown): Promise<Response> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new Fail('missing', 404);
  const o = must(await admin.from('card_orders').select('id,email').eq('token', token).maybeSingle()) as { id: string; email: string | null } | null;
  if (o) {
    must(await admin.from('card_orders').update({ news: false }).eq('id', o.id));
    if (o.email) must(await admin.from('card_orders').update({ news: false }).eq('email', o.email));
  }
  return json({ ok: true });
}
async function daily(): Promise<number> {
  const s = await shop();
  // Sin dirección postal no sale ningún correo promocional: la ley de Estados Unidos la exige.
  if (!s?.follow || s.address.trim().length < 10) return 0;
  const list = must(await admin.from('card_orders').select('*').eq('status', 'paid').eq('news', true).lt('steps', STEPS.length - 1).order('paid_at', { ascending: false }).limit(500)) as Order[];
  const seen = new Set<string>();
  let sent = 0;
  for (const o of list) {
    // Solo cuenta su compra más nueva: varias tarjetas no son varios seguimientos.
    if (!o.email || seen.has(o.email)) continue;
    seen.add(o.email);
    const n = due(o, s.mails, s.is_open);
    if (!n || sent >= 40) continue;
    // Se aparta antes de enviar: dos turnos a la vez no lo mandan dos veces.
    const mine = must(await admin.from('card_orders').update({ steps: n }).eq('id', o.id).eq('steps', o.steps).eq('news', true).select('id')) as { id: string }[];
    if (!mine.length) continue;
    if (await send(o.email, write(n, o, s), { headers: { 'List-Unsubscribe': `<${HOOK}?baja=${o.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })) sent++;
    else must(await admin.from('card_orders').update({ steps: o.steps }).eq('id', o.id));
    await new Promise((ok) => setTimeout(ok, 600));
  }
  return sent;
}
async function push(owner: string, title: string, body: string) {
  const { data: k } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (!k) return;
  const keys: VapidKeys = { publicKey: k.public_key, privateJwk: k.private_jwk };
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('owner_id', owner);
  await Promise.allSettled((subs ?? []).map((s) => sendPush(s, { title, body, url: `${SITE}/centro/tarjetas`, tag: 'card' }, keys, 'mailto:creates@thelaunchera.com')));
}

/** Marca el pedido pagado una sola vez, aunque avisen a la vez Stripe y la página de la clienta. */
async function markPaid(o: Order, s: Session): Promise<void> {
  const row = { status: 'paid', email: (s.customer_details?.email ?? '').trim().toLowerCase() || null, amount_cents: s.amount_total ?? 0, currency: (s.currency ?? 'usd').toUpperCase(), paid_at: new Date().toISOString(), ip_hash: null };
  const done = must(await admin.from('card_orders').update(row).eq('id', o.id).eq('status', 'pending').select('*')) as Order[];
  if (!done.length) return;
  // El pago ya quedó guardado: si el correo falla, la tarjeta igual se ve en pantalla y se reenvía desde el Centro.
  const sent = await mailCard(done[0]).catch(() => false);
  await push(o.owner_id, `Vendiste una tarjeta: ${money(row.amount_cents, row.currency, 'es')}`, `${o.title}${sent ? '' : ' · El correo no salió: reenvíalo desde Card Studio.'}`).catch(() => undefined);
}

async function checkout(req: Request, b: { card?: unknown; news?: unknown }): Promise<Response> {
  const s = await shop();
  if (!s?.is_open || !KEY) throw new Fail('closed', 403);
  const card = cleanCard(b.card);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const ip_hash = await sha(`${ip}|${service}`);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const [mine, all] = await Promise.all([
    admin.from('card_orders').select('id', { count: 'exact', head: true }).eq('ip_hash', ip_hash).gte('created_at', since),
    admin.from('card_orders').select('id', { count: 'exact', head: true }).eq('status', 'pending').gte('created_at', since)
  ]);
  if ((mine.count ?? 0) >= 8 || (all.count ?? 0) >= 80) throw new Fail('busy', 429);
  if (!(await hasArt(s.owner_id, filesOf(card)))) throw new Fail('closed', 403);
  const o = await saveCard(s.owner_id, card, { ip_hash, amount_cents: s.price_cents, news: b.news === true });
  const ses = await stripe<Session>('POST', 'checkout/sessions', sessionParams(o, s.price_cents, SITE), `card-${o.id}`);
  must(await admin.from('card_orders').update({ session_id: ses.id }).eq('id', o.id));
  return json({ url: ses.url });
}

async function view(token: unknown): Promise<Response> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new Fail('missing', 404);
  const find = async () => must(await admin.from('card_orders').select('*').eq('token', token).maybeSingle()) as Order | null;
  let o = await find();
  if (o?.status === 'pending' && o.session_id) {
    // Por si la clienta vuelve antes que el aviso de Stripe.
    const ses = await stripe<Session>('GET', `checkout/sessions/${encodeURIComponent(o.session_id)}`);
    if (ses.payment_status === 'paid') { await markPaid(o, ses); o = await find(); }
  }
  if (o?.status === 'pending') return json({ pending: true });
  if (!o || o.status !== 'paid') throw new Fail('missing', 404);
  const st = admin.storage.from('assets');
  const paths = o.files.map((f) => `${o!.owner_id}/tarjetas/${f.replace('/', '__')}`);
  const [card, art] = await Promise.all([st.createSignedUrl(cardPath(o), 3600), st.createSignedUrls(paths, 3600)]);
  if (card.error || art.error || art.data.some((x) => !x.signedUrl)) { console.error('entregar', o.id); throw new Fail('save', 502); }
  return json({ card: card.data.signedUrl, art: Object.fromEntries(o.files.map((f, i) => [f, art.data[i].signedUrl])), title: o.title, lang: o.lang });
}

async function webhook(req: Request): Promise<Response> {
  const body = await req.text();
  const rows = must(await admin.from('app_tokens').select('token').like('name', `tarjetas_webhook_%_${LIVE ? 'live' : 'test'}`)) as { token: string }[];
  let ok = false;
  for (const r of rows) if (await validSignature(body, req.headers.get('stripe-signature') ?? '', r.token)) { ok = true; break; }
  if (!ok) return json({ error: 'signature' }, 400);
  const e = JSON.parse(body) as { type: string; data: { object: Session } };
  const s = e.data.object;
  const id = s.metadata?.card_order;
  if (e.type === 'checkout.session.completed' && s.payment_status === 'paid' && id && /^[0-9a-f-]{36}$/i.test(id)) {
    const o = must(await admin.from('card_orders').select('*').eq('id', id).maybeSingle()) as Order | null;
    if (o) await markPaid(o, s);
  }
  return json({ received: true });
}

async function purge(): Promise<number> {
  const old = must(await admin.from('card_orders').select('*').eq('status', 'pending').lt('created_at', new Date(Date.now() - 48 * 3600_000).toISOString()).limit(200)) as Order[];
  let n = 0;
  for (const o of old) {
    try {
      if (o.session_id) {
        const s = await stripe<Session>('GET', `checkout/sessions/${encodeURIComponent(o.session_id)}`);
        if (s.payment_status === 'paid') { await markPaid(o, s); continue; }
      }
      must(await admin.storage.from('assets').remove([cardPath(o)]));
      must(await admin.from('card_orders').delete().eq('id', o.id).eq('status', 'pending'));
      n++;
    } catch (e) { console.error('limpiar', o.id, (e as Error).message); }
  }
  return n;
}

async function mine(req: Request, b: { action?: string; id?: string; card?: unknown; n?: unknown; lang?: unknown }): Promise<Response> {
  const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: u } = await sb.auth.getUser();
  const s = await shop();
  if (!u.user || !s || s.owner_id !== u.user.id) throw new Fail('session', 401);
  if (b.action === 'status') {
    if (!KEY) return json({ connected: false });
    const a = await stripe<{ id: string; charges_enabled?: boolean }>('GET', 'account');
    let hook = true;
    try { await ensureHook(a.id); } catch (e) { hook = false; console.error('webhook', (e as Error).message); }
    return json({ connected: true, live: LIVE, charges: a.charges_enabled !== false, hook });
  }
  if (b.action === 'gift') {
    const card = cleanCard(b.card);
    if (!(await hasArt(s.owner_id, filesOf(card)))) throw new Fail('art', 409);
    const o = await saveCard(s.owner_id, card, { status: 'paid', is_free: true, paid_at: new Date().toISOString() });
    return json({ url: linkOf(o) });
  }
  if (b.action === 'mail-test') {
    const n = Number(b.n), to = u.user.email ?? '', lang = b.lang === 'en' ? 'en' : 'es';
    if (!STEPS[n]) throw new Fail('action');
    const m = write(n, { id: '00000000-0000', token: '0'.repeat(48), title: lang === 'en' ? 'Happy birthday Ana' : 'Feliz cumpleaños Ana', lang, amount_cents: s.price_cents, currency: 'USD', is_free: false } as Order, s, s.address.trim() || '[Tu dirección postal]');
    if (!(await send(to, { ...m, subject: `[Prueba] ${m.subject}` }))) throw new Fail('email', 502);
    return json({ ok: true, to });
  }
  const o = b.id ? (must(await admin.from('card_orders').select('*').eq('id', b.id).eq('owner_id', s.owner_id).maybeSingle()) as Order | null) : null;
  if (!o) throw new Fail('missing', 404);
  if (b.action === 'resend') {
    if (o.status !== 'paid' || !o.email) throw new Fail('email', 409);
    if (!(await mailCard(o))) throw new Fail('email', 502);
    return json({ ok: true, to: o.email });
  }
  if (b.action === 'off' || b.action === 'on') {
    must(await admin.from('card_orders').update({ status: b.action === 'on' ? 'paid' : 'off' }).eq('id', o.id).eq('status', b.action === 'on' ? 'off' : 'paid'));
    return json({ ok: true });
  }
  if (b.action === 'erase') {
    if (!['paid', 'off'].includes(o.status)) throw new Fail('missing', 409);
    must(await admin.storage.from('assets').remove([cardPath(o)]));
    // Queda el registro de la venta (fecha y monto), sin la tarjeta ni el correo.
    must(await admin.from('card_orders').update({ status: 'erased', title: '', email: null, files: [], news: false }).eq('id', o.id));
    return json({ ok: true });
  }
  throw new Fail('action', 400);
}

Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') throw new Fail('action', 405);
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) throw new Fail('big', 413);
    if (req.headers.has('stripe-signature')) return await webhook(req);
    const baja = new URL(req.url).searchParams.get('baja');
    if (baja) return await bye(baja);
    const raw = await req.text();
    if (raw.length > MAX_BODY) throw new Fail('big', 413);
    const b = JSON.parse(raw) as { action?: string; card?: unknown; token?: string; id?: string; news?: unknown; n?: unknown; lang?: unknown };
    if (b.action === 'shop') {
      const s = await shop();
      return json({ open: Boolean(s?.is_open && KEY), price_cents: s?.price_cents ?? null, currency: 'USD' });
    }
    if (b.action === 'checkout') return await checkout(req, b);
    if (b.action === 'view') return await view(b.token);
    if (b.action === 'bye') return await bye(b.token);
    if (b.action === 'purge' || b.action === 'daily') {
      const t = must(await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle()) as { token: string } | null;
      if (!t?.token || b.token !== t.token) throw new Fail('session', 401);
      return json(b.action === 'daily' ? { ok: true, sent: await daily() } : { ok: true, purged: await purge() });
    }
    return await mine(req, b);
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.code }, e.status);
    if (e instanceof Bad) return json({ error: e.message }, 400);
    if (e instanceof SyntaxError) return json({ error: 'action' }, 400);
    console.error('error', (e as Error).message);
    return json({ error: 'server' }, 500);
  }
});

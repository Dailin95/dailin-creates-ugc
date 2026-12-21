// Edge Function "pay": cobra facturas de public.documents con links de pago de Stripe.
//  check   → lo mismo que status, con token interno
//  status  → qué cuenta de Stripe está conectada
//  link    → crea (o reutiliza) el link de pago de una factura
//  send    → lo mismo y manda la factura por correo (Resend)
//  cancel  → apaga el link (factura anulada, borrada, en borrador o pagada por otro lado)
//  sync    → pregunta a Stripe cuáles ya se pagaron
//  webhook → aviso de Stripe (cabecera stripe-signature) al recibir un pago
// verify_jwt=false porque Stripe no manda sesión: el webhook se valida con firma y lo demás exige sesión.
// STRIPE_SECRET_KEY vive solo en los secretos de Supabase.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { centsOf, EMAIL, fingerprint, invoiceMail, linkParams, money, problem, validSignature, type Biz, type DocRow } from './core.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
// STRIPE_SECRET_KEY o, si se guardó con otro nombre, la llave secreta que esté en un secreto con «stripe» o que sea de cobro real.
const SECRET = /^(sk|rk)_(live|test)_\w+$/;
const vars = Object.entries(Deno.env.toObject()).map(([n, v]) => [n, v.trim()] as const);
const KEY = [vars.find(([n]) => n === 'STRIPE_SECRET_KEY'), ...vars.filter(([n]) => /stripe/i.test(n)), ...vars.filter(([, v]) => /^(sk|rk)_live_/.test(v))].find((x) => x && SECRET.test(x[1]))?.[1] ?? '';
const LIVE = /^(sk|rk)_live_/.test(KEY);
const HOOK = `${url}/functions/v1/pay`;
const VERSION = '2026-05-27.dahlia';
const FROM = 'Dailin Creates UGC <creates@thelaunchera.com>';
const SITE = 'https://creates.thelaunchera.com';
const EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];

class Fail extends Error {
  code: number;
  constructor(m: string, code = 400) { super(m); this.code = code; }
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

async function stripe<T>(method: string, path: string, form?: Record<string, string>, idem?: string): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Stripe-Version': VERSION, 'Content-Type': 'application/x-www-form-urlencoded', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (j as { error?: { message?: string; code?: string } }).error;
    console.error('stripe', res.status, path.split('?')[0], e?.code ?? '');
    if (res.status === 401) throw new Fail('La llave de Stripe no funciona. Revisa STRIPE_SECRET_KEY en Supabase.', 502);
    if (res.status === 404) throw new Fail('no existe en Stripe', 404);
    throw new Fail(`Stripe: ${e?.message ?? 'no respondió'}`, 502);
  }
  return j as T;
}

type Account = { id: string; charges_enabled?: boolean; business_profile?: { name?: string | null }; settings?: { dashboard?: { display_name?: string | null } } };
type Session = { id: string; payment_status: string; amount_total: number | null; currency: string | null; metadata?: Record<string, string> | null };

/** Registra el aviso de pagos en esta cuenta de Stripe la primera vez y guarda su firma (solo service role). */
async function ensureHook(account: string) {
  const name = `stripe_webhook_${account}_${LIVE ? 'live' : 'test'}`;
  const saved = must(await admin.from('app_tokens').select('token').eq('name', name).maybeSingle());
  if (saved) return;
  const list = await stripe<{ data: { id: string; url: string }[] }>('GET', 'webhook_endpoints?limit=100');
  for (const h of list.data.filter((x) => x.url === HOOK)) await stripe('DELETE', `webhook_endpoints/${h.id}`);
  const made = await stripe<{ secret: string }>('POST', 'webhook_endpoints', { url: HOOK, api_version: VERSION, description: 'Dailin Creates UGC: facturas pagadas', ...Object.fromEntries(EVENTS.map((e, i) => [`enabled_events[${i}]`, e])) });
  must(await admin.from('app_tokens').upsert({ name, token: made.secret }));
}

const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const txOf = (d: DocRow) => ({ kind: 'income', amount: centsOf(d) / 100, currency: d.currency, description: `Factura ${d.number}${d.title ? ' · ' + d.title : ''}`, brand_id: d.brand_id, campaign_id: d.campaign_id, status: 'pending', occurred_on: d.issued_on, category: 'UGC' });

async function push(owner: string, title: string, body: string, link: string) {
  const { data: k } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (!k) return;
  const keys: VapidKeys = { publicKey: k.public_key, privateJwk: k.private_jwk };
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('owner_id', owner);
  await Promise.allSettled((subs ?? []).map((s) => sendPush(s, { title, body, url: link, tag: 'paid' }, keys, 'mailto:creates@thelaunchera.com')));
}

/** Marca la factura pagada una sola vez, con el monto real de Stripe, y deja el ingreso como pagado. */
async function markPaid(id: string, s: Session): Promise<boolean> {
  const d = must(await admin.from('documents').select('*').eq('id', id).eq('kind', 'invoice').maybeSingle()) as DocRow | null;
  if (!d || d.status === 'paid') return false;
  const paid = { amount: (s.amount_total ?? centsOf(d)) / 100, currency: (s.currency ?? d.currency).toUpperCase(), status: 'paid', occurred_on: nyToday() };
  let tx = d.transaction_id;
  let created = false;
  if (tx) must(await admin.from('transactions').update(paid).eq('id', tx).eq('owner_id', d.owner_id));
  else {
    tx = (must(await admin.from('transactions').insert({ ...txOf(d), ...paid, owner_id: d.owner_id }).select('id').single()) as { id: string }).id;
    created = true;
  }
  const claimed = must(await admin.from('documents').update({ status: 'paid', paid_on: paid.occurred_on, transaction_id: tx, updated_at: new Date().toISOString() }).eq('id', id).neq('status', 'paid').select('id')) as { id: string }[];
  if (!claimed.length) {
    if (created) await admin.from('transactions').delete().eq('id', tx);
    return false;
  }
  const c = d.data.client ?? {};
  await push(d.owner_id, `Te pagaron ${money(paid.amount, paid.currency, 'es')}`, `Factura ${d.number}${c.company || c.name ? ` · ${c.company || c.name}` : ''}`, `${SITE}/centro/cobros`).catch(() => undefined);
  return true;
}

async function paidSession(link: string): Promise<Session | undefined> {
  const r = await stripe<{ data: Session[] }>('GET', `checkout/sessions?limit=100&payment_link=${encodeURIComponent(link)}`);
  return r.data.find((s) => s.payment_status === 'paid');
}

/** Apaga el link. Si ya lo habían pagado, registra el pago y devuelve true. */
async function closeLink(d: DocRow): Promise<boolean> {
  if (!d.stripe_link_id) return false;
  try {
    await stripe('POST', `payment_links/${d.stripe_link_id}`, { active: 'false' });
    // Se revisa después de apagarlo para no perder un pago hecho en ese instante.
    const s = await paidSession(d.stripe_link_id);
    if (s) { await markPaid(d.id, s); return true; }
  } catch (e) {
    // Link de otra cuenta de Stripe (se cambió la llave): aquí ya no se puede tocar.
    if (!(e instanceof Fail && e.code === 404)) throw e;
  }
  must(await admin.from('documents').update({ stripe_link_id: null, stripe_link_url: null, stripe_fingerprint: null }).eq('id', d.id));
  return false;
}

async function ensureLink(d: DocRow, account: string): Promise<{ url: string; fp: string } | 'paid'> {
  const fp = await fingerprint(d, `${account}:${LIVE}`);
  if (d.stripe_link_id && d.stripe_link_url && d.stripe_fingerprint === fp) {
    const s = await paidSession(d.stripe_link_id);
    if (s) { await markPaid(d.id, s); return 'paid'; }
    return { url: d.stripe_link_url, fp };
  }
  const old = d.stripe_link_id;
  if (await closeLink(d)) return 'paid';
  const l = await stripe<{ id: string; url: string }>('POST', 'payment_links', linkParams(d), `link-${d.id}-${old ?? crypto.randomUUID()}-${fp.slice(0, 24)}`);
  must(await admin.from('documents').update({ stripe_link_id: l.id, stripe_link_url: l.url, stripe_fingerprint: fp, stripe_live: LIVE }).eq('id', d.id));
  return { url: l.url, fp };
}

/** Link de pago de la factura, listo para mandar. */
async function payLink(d: DocRow): Promise<string | 'paid'> {
  const a = await stripe<Account>('GET', 'account');
  if (LIVE && a.charges_enabled === false) throw new Fail('Stripe todavía no te deja cobrar: termina de activar tu cuenta en Stripe.');
  await ensureHook(a.id).catch((e) => console.error('webhook', (e as Error).message));
  const l = await ensureLink(d, a.id);
  return l === 'paid' ? l : l.url;
}

/** Enviada → ingreso pendiente en Ingresos y gastos. */
async function markSent(sb: SupabaseClient, d: DocRow, extra: Record<string, unknown>) {
  let tx = d.transaction_id;
  if (tx) must(await sb.from('transactions').update(txOf(d)).eq('id', tx).neq('status', 'paid'));
  else tx = (must(await sb.from('transactions').insert({ ...txOf(d), owner_id: d.owner_id }).select('id').single()) as { id: string }).id;
  must(await sb.from('documents').update({ ...extra, status: 'sent', transaction_id: tx, updated_at: new Date().toISOString() }).eq('id', d.id).neq('status', 'paid'));
}

async function webhook(req: Request): Promise<Response> {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature') ?? '';
  const rows = must(await admin.from('app_tokens').select('token').like('name', `stripe_webhook_%_${LIVE ? 'live' : 'test'}`)) as { token: string }[];
  let ok = false;
  for (const r of rows) if (await validSignature(body, sig, r.token)) { ok = true; break; }
  if (!ok) return json({ error: 'Firma inválida' }, 400);
  const e = JSON.parse(body) as { type: string; data: { object: Session } };
  const s = e.data.object;
  const id = s.metadata?.document_id;
  if (EVENTS.includes(e.type) && s.payment_status === 'paid' && id && /^[0-9a-f-]{36}$/i.test(id)) await markPaid(id, s);
  return json({ received: true });
}

async function status() {
  if (!KEY) return { connected: false };
  const a = await stripe<Account>('GET', 'account');
  let hook = true;
  try { await ensureHook(a.id); } catch (e) { hook = false; console.error('webhook', (e as Error).message); }
  return { connected: true, live: LIVE, name: a.settings?.dashboard?.display_name || a.business_profile?.name || a.id, charges: a.charges_enabled !== false, hook };
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  if (req.method !== 'POST') throw new Fail('Método no permitido', 405);
  if (req.headers.has('stripe-signature')) return await webhook(req);

  const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const b = (await req.json().catch(() => ({}))) as { action?: string; id?: string; token?: string };
  // Comprobación interna (token de app_tokens, solo service role): conecta el aviso de pagos sin abrir la app.
  if (b.action === 'check') {
    const t = must(await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle()) as { token: string } | null;
    if (!t?.token || b.token !== t.token) throw new Fail('No autorizado', 401);
    // Solo nombres, nunca valores: ayuda a ver si se guardó la llave pública por error.
    return json({ ...(await status()), names: vars.filter(([n, v]) => /stripe/i.test(n) || /^(sk|rk|pk)_/.test(v)).map(([n, v]) => `${n}:${/^(sk|rk|pk)_(live|test)_/.exec(v)?.[0] ?? 'otro formato'}`) });
  }
  const { data: u } = await sb.auth.getUser();
  if (!u.user) throw new Fail('Sesión vencida', 401);

  if (!KEY) {
    if (b.action === 'status') return json({ connected: false });
    if (b.action === 'sync') return json({ ok: true, paid: 0 });
    if (b.action !== 'cancel' && b.action !== 'send') throw new Fail('Falta conectar Stripe (secreto STRIPE_SECRET_KEY en Supabase)');
  }

  if (b.action === 'sync') {
    const rows = must(await sb.from('documents').select('id,stripe_link_id').eq('kind', 'invoice').not('stripe_link_id', 'is', null).in('status', ['approved', 'sent', 'draft']).eq('stripe_live', LIVE).order('created_at', { ascending: false }).limit(40)) as { id: string; stripe_link_id: string }[];
    let paid = 0;
    for (const r of rows) {
      const s = await paidSession(r.stripe_link_id).catch(() => undefined);
      if (s && (await markPaid(r.id, s))) paid++;
    }
    return json({ ok: true, paid });
  }

  if (b.action === 'status') return json(await status());

  if (!b.id || !['link', 'send', 'cancel'].includes(b.action ?? '')) throw new Fail('Pedido inválido');
  // La lectura pasa por RLS: solo sus propias facturas.
  const d = must(await sb.from('documents').select('*').eq('id', b.id).maybeSingle()) as DocRow | null;
  if (!d) throw new Fail('No se encontró la factura', 404);

  if (b.action === 'cancel') {
    if (!d.stripe_link_id) return json({ ok: true });
    if (!KEY) throw new Fail('No se pudo apagar el link de pago: falta la llave de Stripe');
    return json({ ok: true, paid: await closeLink(d) });
  }

  const p = problem(d);
  if (p) throw new Fail(p);
  const to = (d.data.client?.email ?? '').trim();
  if (b.action === 'send' && !EMAIL.test(to)) throw new Fail('Escribe un correo válido para tu cliente');
  const set = must(await sb.from('settings').select('business').maybeSingle()) as { business?: Biz } | null;
  const biz = set?.business ?? {};
  let link: string | null = null;
  if (KEY) {
    const l = await payLink(d);
    if (l === 'paid') return json({ ok: true, paid: true });
    link = l;
  } else if (!biz.payment?.trim()) throw new Fail('Escribe tus formas de pago (Zelle, PayPal…) o conecta Stripe, para que tu cliente sepa cómo pagarte.');

  if (b.action === 'link') {
    await markSent(sb, d, {});
    return json({ ok: true, url: link });
  }

  const env = Deno.env.toObject();
  const rk = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!rk) throw new Fail('Falta el secreto de Resend en Supabase', 500);
  const logo = biz.logo?.startsWith(`${d.owner_id}/`) ? `${url}/storage/v1/object/public/portfolio/${biz.logo}` : '';
  const mail = invoiceMail(d, biz, link, logo);
  // En modo prueba el correo solo le llega a la dueña.
  const dest = LIVE || !KEY ? to : u.user.email ?? '';
  const reply = [biz.email, u.user.email].find((x) => x && EMAIL.test(x));
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env[rk]}`, 'Content-Type': 'application/json', 'Idempotency-Key': `inv-${(await fingerprint(d, `${dest}|${d.emailed_at}|${mail.html}`)).slice(0, 48)}` },
    body: JSON.stringify({ from: FROM, to: [dest], subject: LIVE || !KEY ? mail.subject : `[PRUEBA] ${mail.subject}`, html: mail.html, text: mail.text, ...(reply ? { reply_to: reply } : {}) })
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Fail(`El correo no salió: ${j.message ?? 'Resend no respondió'}`, 502);
  }
  await markSent(sb, d, { emailed_at: new Date().toISOString() });
  return json({ ok: true, url: link, to: dest });
}

const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://creates.thelaunchera.com,https://dailin95.github.io,http://localhost:5173').split(',').map((x) => x.trim()).filter(Boolean);
Deno.serve(async (req) => {
  let res: Response;
  try {
    res = await handle(req);
  } catch (e) {
    if (!(e instanceof Fail)) console.error('pay', (e as Error).message);
    res = json({ error: e instanceof Fail ? e.message : 'Algo falló. Intenta otra vez.' }, e instanceof Fail ? e.code : 500);
  }
  const origin = req.headers.get('Origin') ?? '';
  res.headers.set('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.headers.set('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
  res.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.headers.set('Vary', 'Origin');
  return res;
});

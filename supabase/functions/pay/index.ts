// Edge Function "pay": cobra facturas de public.documents con links de pago de Stripe.
//  check   → lo mismo que status, con token interno
//  status  → qué cuenta de Stripe está conectada
//  link    → crea (o reutiliza) el link de pago de una factura
//  send    → lo mismo y manda la factura por correo (Resend)
//  thanks  → manda (o reenvía) el correo de gracias de una factura pagada
//  sample  → manda a la dueña una prueba de la plantilla guardada (kind, lang)
//  quote-send → manda una cotización por correo (no cobra ni usa Stripe)
//  contract-send / contract-link → copia exacta del contrato + link para firmar (con o sin correo)
//  contract-view / contract-sign → públicas: solo con el link secreto de un contrato enviado
//  cancel  → apaga el link (factura anulada, borrada, en borrador o pagada por otro lado)
//  sync    → pregunta a Stripe cuáles ya se pagaron
//  webhook → aviso de Stripe (cabecera stripe-signature) al recibir un pago
// verify_jwt=false porque Stripe no manda sesión: el webhook se valida con firma y lo demás exige sesión.
// STRIPE_SECRET_KEY vive solo en los secretos de Supabase.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { centsOf, EMAIL, fingerprint, linkParams, money, payMail, problem, quoteProblem, sampleDoc, sha, validSignature, type Biz, type DocRow, type Lang, type MailKind, type PayMails } from './core.ts';
import { buildSnapshot, clausesOf, contractProblem, quoteTerms, stable, type ContractDoc, type ContractTemplates, type Snapshot } from './contracts.ts';
import { KEY, LIVE, secretNames } from './key.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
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
type Session = { id: string; payment_status: string; amount_total: number | null; currency: string | null; metadata?: Record<string, string> | null; customer_details?: { email?: string | null } | null };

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

async function push(owner: string, title: string, body: string, link: string, tag = 'paid') {
  const { data: k } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (!k) return;
  const keys: VapidKeys = { publicKey: k.public_key, privateJwk: k.private_jwk };
  const { data: subs } = await admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('owner_id', owner);
  await Promise.allSettled((subs ?? []).map((s) => sendPush(s, { title, body, url: link, tag }, keys, 'mailto:creates@thelaunchera.com')));
}

/** Manda un correo por Resend y devuelve el mensaje de error, o null si salió. */
async function mailOut(to: string, reply: string | undefined, mail: { subject: string; html: string; text: string }, idem: string): Promise<string | null> {
  const env = Deno.env.toObject();
  const rk = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!rk) return 'falta el secreto de Resend en Supabase';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env[rk]}`, 'Content-Type': 'application/json', 'Idempotency-Key': idem },
    body: JSON.stringify({ from: FROM, to: [to], subject: mail.subject, html: mail.html, text: mail.text, ...(reply ? { reply_to: reply } : {}) })
  });
  if (res.ok) return null;
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  return j.message ?? 'Resend no respondió';
}

type Set = { biz: Biz; mails: PayMails; contracts: ContractTemplates };
/** Logo, datos y plantillas de la dueña. Solo se aceptan archivos de su propia carpeta. */
async function setup(owner: string): Promise<Set> {
  const r = must(await admin.from('settings').select('business,pay_mails,contract_templates').eq('owner_id', owner).maybeSingle()) as { business?: Biz; pay_mails?: PayMails; contract_templates?: ContractTemplates } | null;
  const own = (p?: string) => (p?.startsWith(`${owner}/`) ? p : '');
  const biz = { ...(r?.business ?? {}) };
  const mails = { ...(r?.pay_mails ?? {}) };
  biz.logo = own(biz.logo);
  mails.look = { ...(mails.look ?? {}), photo: own(mails.look?.photo) };
  return { biz, mails, contracts: r?.contract_templates ?? {} };
}
const file = (p: string) => `${url}/storage/v1/object/public/portfolio/${p}`;
async function ownerEmail(owner: string): Promise<string> {
  const { data } = await admin.auth.admin.getUserById(owner);
  return data.user?.email ?? '';
}

/** Correo de gracias con el comprobante. En modo prueba solo le llega a la dueña. */
async function sendThanks(d: DocRow, paid: { amount: number; currency: string }, to: string, idem: string): Promise<{ to: string; error: string | null }> {
  const { biz, mails } = await setup(d.owner_id);
  const mine = await ownerEmail(d.owner_id);
  const dest = !KEY || LIVE ? to : mine;
  if (!EMAIL.test(dest)) return { to: dest, error: 'esta factura no tiene un correo válido del cliente' };
  const error = await mailOut(dest, [biz.email, mine].find((x) => x && EMAIL.test(x)), payMail('paid', d, biz, mails, { paid, file }), idem);
  if (!error) must(await admin.from('documents').update({ thanks_at: new Date().toISOString() }).eq('id', d.id));
  return { to: dest, error };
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
  // El pago ya quedó guardado: si el correo falla, se puede reenviar desde Cobros.
  const mail = await sendThanks({ ...d, status: 'paid', paid_on: paid.occurred_on }, paid, (c.email || s.customer_details?.email || '').trim(), `gracias-${d.id}`).catch((e) => ({ to: '', error: (e as Error).message }));
  if (mail.error) console.error('gracias', mail.error);
  await push(d.owner_id, `Te pagaron ${money(paid.amount, paid.currency, 'es')}`, `Factura ${d.number}${c.company || c.name ? ` · ${c.company || c.name}` : ''}${mail.error ? ' · El correo de gracias no salió: reenvíalo desde Cobros.' : ''}`, `${SITE}/centro/cobros`).catch(() => undefined);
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

type Signed = { name: string; at: string; ip: string; agent: string };
type ContractRow = DocRow & ContractDoc & { share_token: string | null; snapshot: Snapshot | null; snapshot_hash: string | null; signature: Signed | null };
const contractUrl = (token: string) => `${SITE}/contrato/${token}`;
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Congela lo que el cliente va a leer y firmar. Editar el contrato después no cambia esta copia. */
async function sendContract(d: ContractRow, mine: string, byMail: boolean) {
  if (d.status === 'signed') throw new Fail('Este contrato ya está firmado');
  if (d.status === 'void') throw new Fail('Este contrato está anulado');
  const { biz, mails, contracts } = await setup(d.owner_id);
  const raw = clausesOf(d, contracts);
  const p = contractProblem(d, biz, raw);
  if (p) throw new Fail(p);
  const to = (d.data.client?.email ?? '').trim();
  if (byMail && !EMAIL.test(to)) throw new Fail('Escribe un correo válido para tu cliente');
  // Reenviar sin cambios conserva la misma copia: quien ya la tenga abierta puede firmar.
  const fresh = buildSnapshot(d, biz, raw);
  const same = d.snapshot && stable({ ...d.snapshot, sent: undefined }) === stable(fresh);
  const snapshot: Snapshot = same ? d.snapshot! : { ...fresh, sent: new Date().toISOString() };
  const hash = await sha(stable(snapshot));
  const token = d.share_token ?? newToken();
  must(await admin.from('documents').update({ snapshot, snapshot_hash: hash, share_token: token, status: 'sent', updated_at: new Date().toISOString() }).eq('id', d.id).eq('owner_id', d.owner_id).neq('status', 'signed'));
  const link = contractUrl(token);
  if (byMail) {
    const error = await mailOut(to, [biz.email, mine].find((x) => x && EMAIL.test(x)), payMail('contract', d, biz, mails, { url: link, file }), `contrato-${hash.slice(0, 24)}-${d.emailed_at ?? '0'}`);
    if (error) throw new Fail(`El correo no salió: ${error}. El link sí quedó listo.`, 502);
    must(await admin.from('documents').update({ emailed_at: new Date().toISOString() }).eq('id', d.id));
  }
  return { ok: true, url: link, to };
}

const TOKEN = /^[0-9a-f]{48}$/;
async function openContract(token: unknown): Promise<ContractRow> {
  const none = () => new Fail('Este contrato no está disponible. Pide un link nuevo.', 404);
  if (typeof token !== 'string' || !TOKEN.test(token)) throw none();
  const d = must(await admin.from('documents').select('*').eq('share_token', token).eq('kind', 'contract').maybeSingle()) as ContractRow | null;
  if (!d?.snapshot || !['sent', 'signed'].includes(d.status)) throw none();
  return d;
}
/** Solo la copia enviada: nada de notas internas, precios de otros clientes ni datos de la cuenta. */
const publicView = (d: ContractRow) => ({ ok: true, contract: d.snapshot, hash: d.snapshot_hash, signed: d.signature ? { name: d.signature.name, at: d.signature.at } : null, marked: d.status === 'signed' });

async function signContract(req: Request, b: { token?: string; name?: string; hash?: string; agree?: boolean }) {
  const d = await openContract(b.token);
  if (d.status === 'signed') throw new Fail('Este contrato ya está firmado', 409);
  const name = typeof b.name === 'string' ? b.name.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  if (name.length < 3 || b.agree !== true) throw new Fail('Escribe tu nombre completo y acepta el contrato');
  if (b.hash !== d.snapshot_hash) throw new Fail('El contrato cambió. Recarga la página y léelo otra vez antes de firmar.', 409);
  const signature: Signed = { name, at: new Date().toISOString(), ip: (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 60), agent: (req.headers.get('user-agent') ?? '').slice(0, 300) };
  const done = must(await admin.from('documents').update({ status: 'signed', signature, updated_at: signature.at }).eq('id', d.id).eq('status', 'sent').eq('snapshot_hash', b.hash).select('id')) as { id: string }[];
  if (!done.length) throw new Fail('No se pudo firmar. Recarga la página.', 409);
  // La firma ya quedó guardada: un correo o aviso que falle no la deshace.
  const to = (d.data.client?.email ?? '').trim();
  let error: string | null = null;
  if (EMAIL.test(to)) {
    const { biz, mails } = await setup(d.owner_id);
    const mine = await ownerEmail(d.owner_id);
    error = await mailOut(to, [biz.email, mine].find((x) => x && EMAIL.test(x)), payMail('signed', d, biz, mails, { url: contractUrl(d.share_token!), file }), `firmado-${d.id}`).catch((e) => (e as Error).message);
    if (error) console.error('firmado', error);
  }
  await push(d.owner_id, `Contrato firmado: ${d.data.client?.company || name}`, `${name} firmó ${d.number}.${error ? ' Su copia no salió por correo: mándale el link.' : ''}`, `${SITE}/centro/contratos`, 'contract').catch(() => undefined);
  return publicView({ ...d, status: 'signed', signature });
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
  const b = (await req.json().catch(() => ({}))) as { action?: string; id?: string; token?: string; kind?: string; lang?: string; name?: string; hash?: string; agree?: boolean };
  // Comprobación interna (token de app_tokens, solo service role): conecta el aviso de pagos sin abrir la app.
  if (b.action === 'check') {
    const t = must(await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle()) as { token: string } | null;
    if (!t?.token || b.token !== t.token) throw new Fail('No autorizado', 401);
    return json({ ...(await status()), names: secretNames() });
  }
  if (b.action === 'contract-view') return json(publicView(await openContract(b.token)));
  if (b.action === 'contract-sign') return json(await signContract(req, b));

  const { data: u } = await sb.auth.getUser();
  if (!u.user) throw new Fail('Sesión vencida', 401);

  if (b.action === 'sample') {
    const kind = (['quote', 'contract', 'signed', 'paid'].find((k) => k === b.kind) ?? 'invoice') as MailKind;
    const lang: Lang = b.lang === 'en' ? 'en' : 'es';
    const { biz, mails } = await setup(u.user.id);
    const mail = payMail(kind, sampleDoc(lang, nyToday(), kind), biz, mails, { url: SITE, terms: quoteTerms(sampleDoc(lang, nyToday(), kind).data, lang), file });
    const error = await mailOut(u.user.email ?? '', biz.email && EMAIL.test(biz.email) ? biz.email : undefined, { ...mail, subject: `[PRUEBA] ${mail.subject}` }, `muestra-${crypto.randomUUID()}`);
    if (error) throw new Fail(`La prueba no salió: ${error}`, 502);
    return json({ ok: true, to: u.user.email });
  }

  if (b.action === 'contract-send' || b.action === 'contract-link') {
    const c = b.id ? (must(await sb.from('documents').select('*').eq('id', b.id).eq('kind', 'contract').maybeSingle()) as ContractRow | null) : null;
    if (!c) throw new Fail('No se encontró el contrato', 404);
    return json(await sendContract(c, u.user.email ?? '', b.action === 'contract-send'));
  }

  if (b.action === 'quote-send') {
    // La lectura pasa por RLS: solo sus propias cotizaciones.
    const q = b.id ? (must(await sb.from('documents').select('*').eq('id', b.id).eq('kind', 'quote').maybeSingle()) as DocRow | null) : null;
    if (!q) throw new Fail('No se encontró la cotización', 404);
    const bad = quoteProblem(q, nyToday());
    if (bad) throw new Fail(bad);
    const to = (q.data.client?.email ?? '').trim();
    if (!EMAIL.test(to)) throw new Fail('Escribe un correo válido para la marca');
    const { biz, mails } = await setup(q.owner_id);
    const mail = payMail('quote', q, biz, mails, { terms: quoteTerms(q.data as ContractDoc['data'], q.lang), file });
    const error = await mailOut(to, [biz.email, u.user.email].find((x) => x && EMAIL.test(x)), mail, `cot-${(await sha(`${q.id}|${to}|${q.emailed_at}|${mail.subject}|${mail.html}`)).slice(0, 48)}`);
    if (error) throw new Fail(`El correo no salió: ${error}`, 502);
    const now = new Date().toISOString();
    must(await sb.from('documents').update({ status: 'sent', emailed_at: now, updated_at: now }).eq('id', q.id));
    return json({ ok: true, to });
  }

  if (!KEY) {
    if (b.action === 'status') return json({ connected: false });
    if (b.action === 'sync') return json({ ok: true, paid: 0 });
    if (b.action !== 'cancel' && b.action !== 'send' && b.action !== 'thanks') throw new Fail('Falta conectar Stripe (secreto STRIPE_SECRET_KEY en Supabase)');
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

  if (!b.id || !['link', 'send', 'cancel', 'thanks'].includes(b.action ?? '')) throw new Fail('Pedido inválido');
  // La lectura pasa por RLS: solo sus propias facturas.
  const d = must(await sb.from('documents').select('*').eq('id', b.id).maybeSingle()) as DocRow | null;
  if (!d) throw new Fail('No se encontró la factura', 404);

  if (b.action === 'cancel') {
    if (!d.stripe_link_id) return json({ ok: true });
    if (!KEY) throw new Fail('No se pudo apagar el link de pago: falta la llave de Stripe');
    return json({ ok: true, paid: await closeLink(d) });
  }

  if (b.action === 'thanks') {
    if (d.kind !== 'invoice' || d.status !== 'paid') throw new Fail('Solo se agradece una factura pagada');
    const r = await sendThanks(d, { amount: centsOf(d) / 100, currency: d.currency }, (d.data.client?.email ?? '').trim(), `gracias-${d.id}-${d.thanks_at ?? 'a-mano'}`);
    if (r.error) throw new Fail(`El correo no salió: ${r.error}`, 502);
    return json({ ok: true, to: r.to });
  }

  const p = problem(d);
  if (p) throw new Fail(p);
  const to = (d.data.client?.email ?? '').trim();
  if (b.action === 'send' && !EMAIL.test(to)) throw new Fail('Escribe un correo válido para tu cliente');
  const { biz, mails } = await setup(d.owner_id);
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

  const mail = payMail('invoice', d, biz, mails, { url: link, file });
  // En modo prueba el correo solo le llega a la dueña.
  const real = LIVE || !KEY;
  const dest = real ? to : u.user.email ?? '';
  const error = await mailOut(dest, [biz.email, u.user.email].find((x) => x && EMAIL.test(x)), { ...mail, subject: real ? mail.subject : `[PRUEBA] ${mail.subject}` }, `inv-${(await fingerprint(d, `${dest}|${d.emailed_at}|${mail.html}`)).slice(0, 48)}`);
  if (error) throw new Fail(`El correo no salió: ${error}`, 502);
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

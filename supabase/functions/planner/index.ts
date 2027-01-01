// Edge Function "planner": el acceso al planner gratis (/planner/). Pública (verify_jwt=false): quien lo usa no tiene cuenta en el Centro.
// ask   → manda un código de 6 números al correo      enter → cambia el código por un acceso (token al azar, aquí solo se guarda su huella)
// load, save, news, out, erase → con el token; cada uno toca solo lo de esa persona (funciones de la migración 0045)
// La primera vez que alguien entra, le llega un push a Dailin. Nunca lleva lo que la persona escribe.
// bye (o POST a ?baja=<token>, el botón de Gmail) → deja de recibir novedades
// daily → con el token interno: manda el correo del plan que le toca a cada quien (marketing.ts)   mail-test → con la sesión de Dailin, a su correo
// Responde lo mismo si el correo ya existía o no.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { codeMail, EMAIL, helloMail, newCode, sha, TOKEN } from './core.ts';
import { due, type Look, type Mails, planMail, PLAN } from './marketing.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const SITE = 'https://creates.thelaunchera.com';
const url = Deno.env.get('SUPABASE_URL') ?? '';
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const db = createClient(url, secret, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const MAX = 420_000;

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.code}`);
  return data as T;
}
async function mail(to: string, m: { subject: string; html: string; text: string }, extra: Record<string, unknown> = {}): Promise<boolean> {
  const env = Deno.env.toObject();
  const k = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!k) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env[k]}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'Dailin Creates <creates@thelaunchera.com>', reply_to: 'dailincreatesugc1@gmail.com', to: [to], ...m, ...extra }) }).catch(() => null);
  if (!r?.ok) console.error('planner correo', r?.status ?? 'sin respuesta');
  return Boolean(r?.ok);
}
/** Aviso a los dispositivos de Dailin. Si falla, la persona entra igual. */
async function aviso(email: string, name: string, news: boolean): Promise<void> {
  const { data: p } = await db.from('planner_people').select('owner_id').eq('email', email).maybeSingle();
  const { data: k } = await db.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (!p || !k) return console.error('planner aviso: falta dueña o llaves');
  const { data: subs } = await db.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('owner_id', p.owner_id);
  const keys: VapidKeys = { publicKey: k.public_key, privateJwk: k.private_jwk };
  const msg = { title: 'Nueva persona en tu planner', body: [name ? `${name} (${email})` : email, news ? 'Quiere tus correos' : ''].filter(Boolean).join(' · '), url: `${SITE}/centro/planner`, tag: `planner-${crypto.randomUUID()}` };
  const st = await Promise.all((subs ?? []).map(async (s) => {
    const r = await sendPush(s, msg, keys, 'mailto:creates@thelaunchera.com').catch(() => 0);
    if (r === 404 || r === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
    return r;
  }));
  console.log('planner aviso', JSON.stringify(st));
}
type Plan = { owner_id: string; is_on: boolean; address: string; look: Look; mails: Mails };
const plan = async (): Promise<Plan | null> => (await db.from('planner_marketing').select('owner_id,is_on,address,look,mails').limit(1).maybeSingle()).data as Plan | null;
const file = (path: string) => `${url}/storage/v1/object/public/portfolio/${path.split('/').map(encodeURIComponent).join('/')}`;
async function bye(t: unknown): Promise<Response> {
  if (typeof t !== 'string' || !TOKEN.test(t)) return out({ error: 'missing' }, 404);
  const { error } = await db.from('planner_people').update({ news: false }).eq('bye_token', t);
  return error ? out({ error: 'server' }, 500) : out({ ok: true });
}
async function daily(): Promise<Response> {
  const c = await plan();
  if (!c?.is_on || c.address.trim().length < 10) return out({ ok: true, sent: 0, off: true });
  const { data: shop } = await db.from('center_shop').select('is_open').limit(1).maybeSingle();
  const { data: list, error } = await db.from('planner_people').select('id,email,name,news,verified_at,news_at,mail_step,mail_at,sent,bye_token').eq('owner_id', c.owner_id).eq('news', true).not('verified_at', 'is', null).lt('mail_step', PLAN.length).order('mail_at', { ascending: true, nullsFirst: true }).limit(1000);
  if (error) throw new Error(`plan: ${error.code}`);
  let sent = 0, failed = 0;
  for (const p of list ?? []) {
    const n = due(p, c.mails, shop?.is_open === true);
    // Tope por día, para no gastar los correos que necesita el código de entrada.
    if (!n || sent + failed >= 40) continue;
    const was = { mail_step: p.mail_step, mail_at: p.mail_at, sent: p.sent };
    // Se aparta antes de enviar: dos turnos a la vez no lo mandan dos veces, y quien se dio de baja hace un momento no lo recibe.
    const { data: mine } = await db.from('planner_people').update({ mail_step: n, mail_at: new Date().toISOString(), sent: [...(p.sent ?? []), n] }).eq('id', p.id).eq('mail_step', p.mail_step).eq('news', true).select('id');
    if (!mine?.length) continue;
    const m = planMail(n, c.mails, c.look, { name: p.name, bye: `${SITE}/tarjetas/planner/baja/?t=${p.bye_token}`, address: c.address.trim(), file });
    if (await mail(p.email, m, { headers: { 'List-Unsubscribe': `<${url}/functions/v1/planner?baja=${p.bye_token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })) sent++;
    else { failed++; await db.from('planner_people').update(was).eq('id', p.id); }
    await new Promise((ok) => setTimeout(ok, 600));
  }
  return out({ ok: true, sent, failed });
}
async function mailTest(req: Request, n: number): Promise<Response> {
  const { data: u } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
  const c = await plan();
  if (!u.user?.email || !c || c.owner_id !== u.user.id) return out({ error: 'session' }, 401);
  if (!PLAN[n - 1]) return out({ error: 'bad' }, 400);
  const m = planMail(n, c.mails, c.look, { name: 'Dailin', bye: `${SITE}/tarjetas/planner/baja/`, address: c.address.trim() || '[Tu dirección postal]', file });
  return (await mail(u.user.email, { ...m, subject: `[Prueba] ${m.subject}` })) ? out({ ok: true, to: u.user.email }) : out({ error: 'mail' }, 502);
}
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ error: 'method' }, 405);
  try {
    const baja = new URL(req.url).searchParams.get('baja');
    if (baja) return await bye(baja);
    const raw = await req.text();
    if (raw.length > MAX) return out({ error: 'big' }, 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); } catch { return out({ error: 'bad' }, 400); }
    if (!b || typeof b !== 'object') return out({ error: 'bad' }, 400);

    if (b.action === 'bye') return await bye(b.t);
    if (b.action === 'mail-test') return await mailTest(req, Number(b.n));
    if (b.action === 'daily') {
      const { data: t } = await db.from('app_tokens').select('token').eq('name', 'cron').maybeSingle();
      return t?.token && b.cron === t.token ? await daily() : out({ error: 'access' }, 401);
    }

    if (b.action === 'ask' || b.action === 'enter') {
      const email = text(b.email, 254).toLowerCase();
      if (!EMAIL.test(email)) return out({ error: 'email' }, 400);
      if (b.action === 'ask') {
        const code = newCode();
        const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
        const r = await call<string>('planner_ask', { p_email: email, p_name: text(b.name, 30), p_news: b.news === true, p_ip: await sha(`ip|${ip}|${secret}`), p_code: await sha(`${email}|${code}|${secret}`) });
        if (r === 'wait') return out({ error: 'wait' }, 429);
        if (r !== 'ok') return out({ error: 'busy' }, 429);
        return (await mail(email, codeMail(code))) ? out({ ok: true }) : out({ error: 'mail' }, 502);
      }
      const code = text(b.code, 12).replace(/\D/g, '');
      if (code.length !== 6) return out({ error: 'code' }, 401);
      const token = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
      const r = await call<{ fresh: boolean; name: string; news: boolean } | null>('planner_enter', { p_email: email, p_code: await sha(`${email}|${code}|${secret}`), p_token: await sha(token) });
      if (!r) return out({ error: 'code' }, 401);
      if (r.fresh) EdgeRuntime.waitUntil(Promise.allSettled([mail(email, helloMail(r.name, SITE)), aviso(email, r.name, r.news)]));
      return out({ ...r, token });
    }

    if (typeof b.token !== 'string' || !TOKEN.test(b.token)) return out({ error: 'access' }, 401);
    const p_token = await sha(b.token);
    if (b.action === 'load') { const r = await call<object | null>('planner_load', { p_token }); return r ? out(r) : out({ error: 'access' }, 401); }
    if (b.action === 'save') {
      const d = b.data, rev = Number(b.rev);
      if (!d || typeof d !== 'object' || Array.isArray(d) || !Number.isInteger(rev) || rev < 0) return out({ error: 'bad' }, 400);
      const r = await call<object | null>('planner_save', { p_token, p_data: d, p_rev: rev });
      return r ? out(r) : out({ error: 'access' }, 401);
    }
    if (b.action === 'news') { const r = await call<boolean | null>('planner_news', { p_token, p_on: b.on === true }); return r === null ? out({ error: 'access' }, 401) : out({ news: r }); }
    if (b.action === 'out') { await call('planner_out', { p_token }); return out({ ok: true }); }
    if (b.action === 'erase') return (await call<boolean>('planner_erase', { p_token })) ? out({ ok: true }) : out({ error: 'access' }, 401);
    return out({ error: 'bad' }, 400);
  } catch (e) {
    console.error('planner', (e as Error).message);
    return out({ error: 'server' }, 500);
  }
});

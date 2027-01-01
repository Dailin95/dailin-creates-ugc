// Edge Function "planner": el acceso al planner gratis (/planner/). Pública (verify_jwt=false): quien lo usa no tiene cuenta en el Centro.
// ask   → manda un código de 6 números al correo      enter → cambia el código por un acceso (token al azar, aquí solo se guarda su huella)
// load, save, news, out, erase → con el token; cada uno toca solo lo de esa persona (funciones de la migración 0045)
// La primera vez que alguien entra, le llega un push a Dailin. Nunca lleva lo que la persona escribe.
// Responde lo mismo si el correo ya existía o no.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { codeMail, EMAIL, helloMail, newCode, sha, TOKEN } from './core.ts';
import { sendPush, type VapidKeys } from './webpush.ts';

const SITE = 'https://creates.thelaunchera.com';
const url = Deno.env.get('SUPABASE_URL') ?? '';
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const db = createClient(url, secret, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const MAX = 420_000;

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.code}`);
  return data as T;
}
async function mail(to: string, m: { subject: string; html: string; text: string }): Promise<boolean> {
  const env = Deno.env.toObject();
  const k = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!k) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env[k]}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'Dailin Creates <creates@thelaunchera.com>', reply_to: 'dailincreatesugc1@gmail.com', to: [to], ...m }) }).catch(() => null);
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
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ error: 'method' }, 405);
  try {
    const raw = await req.text();
    if (raw.length > MAX) return out({ error: 'big' }, 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); } catch { return out({ error: 'bad' }, 400); }
    if (!b || typeof b !== 'object') return out({ error: 'bad' }, 400);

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

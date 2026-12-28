// Función "cuentas" (proyecto del Centro que se vende). Abre y cierra accesos y da el código de entrada.
// Solo obedece a la función "venta" del proyecto de Dailin: cada pedido viene firmado con su llave privada; aquí solo está la pública.
// Con la sesión de una compradora: erase (borra su cuenta y todo lo suyo).
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-vitrina', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
const un64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function signed(req: Request, body: string): Promise<boolean> {
  const ts = req.headers.get('x-hora') ?? '', sig = req.headers.get('x-firma') ?? '';
  if (!/^\d{13}$/.test(ts) || Math.abs(Date.now() - Number(ts)) > 120_000 || !/^[A-Za-z0-9+/=]{60,120}$/.test(sig)) return false;
  const k = must(await admin.from('app_tokens').select('token').eq('name', 'venta_publica').maybeSingle()) as { token: string } | null;
  if (!k) return false;
  const key = await crypto.subtle.importKey('jwk', JSON.parse(k.token), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, un64(sig), new TextEncoder().encode(`${ts}.${body}`));
}
type Member = { owner_id: string; active: boolean };
const member = async (email: string) => must(await admin.from('members').select('owner_id,active').eq('email', email).maybeSingle()) as Member | null;

async function files(owner: string): Promise<void> {
  for (const bucket of ['raw-media', 'assets', 'deliverables', 'portfolio', 'studio']) {
    const walk = async (dir: string): Promise<void> => {
      for (;;) {
        const list = must(await admin.storage.from(bucket).list(dir, { limit: 100 })) ?? [];
        const own = list.filter((x) => x.id).map((x) => `${dir}/${x.name}`);
        for (const d of list.filter((x) => !x.id)) await walk(`${dir}/${d.name}`);
        if (!own.length) return;
        must(await admin.storage.from(bucket).remove(own));
      }
    };
    await walk(owner);
  }
}

async function order(b: { action?: string; email?: string; to?: string }): Promise<Response> {
  if (b.action === 'status') {
    const n = must(await admin.from('members').select('owner_id,active,email')) as (Member & { email: string })[];
    return json({ ok: true, members: n.length, active: n.filter((x) => x.active).length });
  }
  const email = (b.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return json({ error: 'email' }, 400);
  const m = await member(email);
  if (b.action === 'open') {
    must(await admin.from('invites').upsert({ email }));
    if (m) must(await admin.from('members').update({ active: true }).eq('owner_id', m.owner_id));
    else must(await admin.auth.admin.createUser({ email, email_confirm: true }));
    return json({ ok: true, nueva: !m });
  }
  if (b.action === 'code') {
    if (!m?.active) return json({ ok: true });
    const r = must(await admin.auth.admin.generateLink({ type: 'recovery', email }));
    return json({ ok: true, code: r.properties?.email_otp });
  }
  if (!m) return json({ error: 'missing' }, 404);
  if (b.action === 'off') { must(await admin.from('members').update({ active: false }).eq('owner_id', m.owner_id)); return json({ ok: true }); }
  if (b.action === 'rename') {
    const to = (b.to ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || (await member(to))) return json({ error: 'email' }, 409);
    must(await admin.from('invites').upsert({ email: to }));
    must(await admin.auth.admin.updateUserById(m.owner_id, { email: to, email_confirm: true }));
    must(await admin.from('members').update({ email: to }).eq('owner_id', m.owner_id));
    must(await admin.from('invites').delete().eq('email', email));
    return json({ ok: true });
  }
  return json({ error: 'action' }, 400);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 4000) return json({ error: 'big' }, 413);
    const b = JSON.parse(raw) as { action?: string; email?: string; to?: string; confirm?: string };
    if (req.headers.has('x-firma')) return (await signed(req, raw)) ? await order(b) : json({ error: 'firma' }, 401);
    if (b.action !== 'erase' || b.confirm !== 'BORRAR') return json({ error: 'action' }, 400);
    const { data: u } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
    if (!u.user) return json({ error: 'session' }, 401);
    await files(u.user.id);
    must(await admin.auth.admin.deleteUser(u.user.id));
    return json({ ok: true });
  } catch (e) {
    console.error('cuentas', (e as Error).message);
    return json({ error: 'server' }, 500);
  }
});

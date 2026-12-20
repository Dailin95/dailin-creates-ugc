// Edge Function "inquiry" (pública, verify_jwt=false):
//  - submit: formulario del portafolio → valida, limita, guarda en public.inquiries y manda push a Dailin.
//  - vapid:  llave pública para suscribirse a notificaciones (crea el par la primera vez, guardado solo en servidor).
//  - test:   (requiere sesión) manda una notificación de prueba a sus dispositivos.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { generateVapid, sendPush, type VapidKeys } from './webpush.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SUBJECT = 'mailto:creates@thelaunchera.com';
const APP = 'https://creates.thelaunchera.com/centro/solicitudes';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

async function vapid(): Promise<VapidKeys> {
  const { data } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle();
  if (data) return { publicKey: data.public_key, privateJwk: data.private_jwk };
  const k = await generateVapid();
  await admin.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_jwk: k.privateJwk }, { onConflict: 'id', ignoreDuplicates: true });
  const { data: again } = await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).single();
  return { publicKey: again!.public_key, privateJwk: again!.private_jwk };
}

async function notify(ownerId: string, msg: { title: string; body: string; url: string; tag?: string }) {
  const keys = await vapid();
  const { data: subs } = await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('owner_id', ownerId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      const st = await sendPush(s, msg, keys, SUBJECT);
      if (st === 404 || st === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
      else if (st < 300) sent++;
    } catch { /* un dispositivo caído no frena a los demás */ }
  }
  return { sent, devices: subs?.length ?? 0 };
}

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'Pedido inválido' }, 400); }

  if (b.action === 'vapid') return json({ publicKey: (await vapid()).publicKey });

  if (b.action === 'test') {
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: u } = await asUser.auth.getUser();
    if (!u.user) return json({ error: 'Sesión vencida' }, 401);
    const r = await notify(u.user.id, { title: 'Notificaciones activas ✓', body: 'Así te avisaré cuando llegue una solicitud nueva.', url: APP, tag: 'test' });
    return json({ ok: true, ...r });
  }

  if (b.action !== 'submit') return json({ error: 'Pedido inválido' }, 400);
  // Trampa para bots: campo oculto lleno o formulario enviado en menos de 3 s.
  if (clip(b.website2, 200) || (typeof b.ms === 'number' && b.ms < 3000)) return json({ ok: true });

  const name = clip(b.name, 120), email = clip(b.email, 200).toLowerCase(), message = clip(b.message, 4000);
  if (!name || !EMAIL.test(email) || message.length < 10) return json({ error: 'Revisa nombre, correo y mensaje (mínimo 10 caracteres).' }, 400);

  const { data: owner } = await admin.from('portfolio_settings').select('owner_id').eq('is_published', true).limit(1).maybeSingle();
  if (!owner) return json({ error: 'El portafolio no está publicado.' }, 400);

  const since = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: byEmail }, { count: total }] = await Promise.all([
    admin.from('inquiries').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', since),
    admin.from('inquiries').select('id', { count: 'exact', head: true }).gte('created_at', since)
  ]);
  if ((byEmail ?? 0) >= 3 || (total ?? 0) >= 30) return json({ error: 'Recibí tu mensaje hace poco. Intenta de nuevo más tarde.' }, 429);

  const row = {
    owner_id: owner.owner_id, name, email, message,
    brand: clip(b.brand, 160) || null, website: clip(b.website, 300) || null,
    kind: clip(b.kind, 80) || null, budget: clip(b.budget, 80) || null,
    timeline: clip(b.timeline, 80) || null, lang: clip(b.lang, 5) || null
  };
  const { error } = await admin.from('inquiries').insert(row);
  if (error) return json({ error: 'No se pudo guardar. Intenta otra vez.' }, 500);

  const who = row.brand ? `${row.brand} · ${name}` : name;
  await notify(owner.owner_id, { title: `Nueva solicitud: ${who}`, body: [row.kind, row.budget].filter(Boolean).join(' · ') || message.slice(0, 120), url: APP, tag: 'inquiry' });
  return json({ ok: true });
});

// Función "avisos" (Centro que se vende): notificaciones push.
//  - vapid: llave pública para suscribirse.  - test: (con sesión) prueba a sus dispositivos.
//  - due / inquiry: las llama la base con su token interno: tarea que ya empezó, solicitud nueva.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { generateVapid, sendPush, type VapidKeys } from './webpush.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-vitrina', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const SUBJECT = 'mailto:hello@thelaunchera.com';
const APP = 'https://creates.thelaunchera.com/mi-centro/app/centro';
const PAGE = `${APP}/avisos`;
const TTL = 7200;
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
type Due = { id: string; owner_id: string; title: string; kind: string };
type Msg = { title: string; body: string; url: string; tag: string };
type Dev = { id: string; endpoint: string; p256dh: string; auth: string };

async function vapid(): Promise<VapidKeys> {
  const get = async () => (await admin.from('push_keys').select('public_key,private_jwk').eq('id', 1).maybeSingle()).data;
  let d = await get();
  if (!d) {
    const k = await generateVapid();
    await admin.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_jwk: k.privateJwk }, { onConflict: 'id', ignoreDuplicates: true });
    d = await get();
  }
  return { publicKey: d!.public_key, privateJwk: d!.private_jwk };
}

const clean = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, '');
const VERB: Record<string, [string, string, string]> = {
  shoot: ['Es hora de grabar', 'videos', 'Toca para abrir el guion.'],
  edit: ['Es hora de editar', 'videos', 'Toca para ver cómo se edita.'],
  post: ['Es hora de publicar', 'publicaciones', 'Toca para copiar el texto y subirlo.']
};

/** Grabar, editar y publicar van juntos por tipo; las demás tareas, una por una. */
function messages(rows: Due[]): { ids: string[]; msg: Msg }[] {
  const out: { ids: string[]; msg: Msg }[] = [];
  for (const [kind, [verb, many, tip]] of Object.entries(VERB)) {
    const xs = rows.filter((r) => r.kind === kind);
    if (!xs.length) continue;
    out.push({ ids: xs.map((x) => x.id), msg: { title: xs.length > 1 ? `${verb} ${xs.length} ${many}` : verb, body: `${xs.slice(0, 3).map((x) => clean(x.title)).join(' · ')}${xs.length > 3 ? ` · y ${xs.length - 3} más` : ''}. ${tip}`, url: PAGE, tag: `hora-${kind}` } });
  }
  for (const x of rows.filter((r) => !VERB[r.kind])) out.push({ ids: [x.id], msg: { title: 'Es hora de esta tarea', body: `${x.title}. Toca para ver los pasos.`, url: PAGE, tag: `hora-${x.id}` } });
  return out;
}

async function notify(devs: Dev[], msg: Msg, keys: VapidKeys): Promise<number> {
  const res = await Promise.all(devs.map(async (s) => {
    try {
      const st = await sendPush(s, msg, keys, SUBJECT, TTL);
      if (st === 404 || st === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
      return st < 300;
    } catch {
      return false;
    }
  }));
  return res.filter(Boolean).length;
}

const devices = async (owner: string): Promise<Dev[]> => {
  const { data, error } = await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('owner_id', owner);
  if (error) throw new Error(error.message);
  return (data ?? []) as Dev[];
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  const b = (await req.json().catch(() => ({}))) as { action?: string; token?: string; owner?: string; brand?: string };
  const keys = await vapid();
  if (b.action === 'vapid') return json({ publicKey: keys.publicKey });
  if (b.action === 'test') {
    const { data: u } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
    if (!u.user) return json({ error: 'Sesión vencida' }, 401);
    const devs = await devices(u.user.id);
    return json({ ok: true, devices: devs.length, sent: await notify(devs, { title: 'Notificaciones activas ✓', body: 'Así te avisaré cuando te toque algo o te escriba una marca.', url: PAGE, tag: 'test' }, keys) });
  }
  const { data: t } = await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle();
  if (!t?.token || b.token !== t.token) return json({ error: 'No autorizado' }, 401);
  if (b.action === 'inquiry' && b.owner) return json({ ok: true, sent: await notify(await devices(b.owner), { title: 'Te escribió una marca', body: `${b.brand || 'Alguien'} llenó tu formulario. Toca para leerlo.`, url: `${APP}/solicitudes`, tag: 'solicitud' }, keys) });
  if (b.action !== 'due') return json({ error: 'Pedido inválido' }, 400);

  // Se apartan antes de enviar: dos llamadas a la vez no avisan dos veces.
  const { data, error } = await admin.rpc('claim_reminders');
  if (error) return json({ error: error.message }, 500);
  const rows = (data ?? []) as Due[];
  let sent = 0;
  for (const owner of new Set(rows.map((r) => r.owner_id))) {
    const mine = rows.filter((r) => r.owner_id === owner);
    let devs: Dev[] = [];
    let failed = false;
    try {
      devs = await devices(owner);
    } catch {
      failed = true;
    }
    for (const m of messages(mine)) {
      const n = await notify(devs, m.msg, keys);
      sent += n;
      // Si no llegó a ninguno, se suelta para que el próximo turno lo intente otra vez (media hora como mucho).
      if (failed || (devs.length > 0 && n === 0)) await admin.from('calendar_items').update({ reminded_for: null }).in('id', m.ids);
    }
  }
  return json({ ok: true, due: rows.length, sent });
});

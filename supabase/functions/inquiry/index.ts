// Edge Function "inquiry" (pública, verify_jwt=false):
//  - submit: formulario del portafolio → valida, limita, guarda en public.inquiries y manda push a Dailin.
//  - vapid:  llave pública para suscribirse a notificaciones (crea el par la primera vez, guardado solo en servidor).
//  - test:   (requiere sesión) manda una notificación de prueba a sus dispositivos.
//  - daily:  (cron, con token interno) resumen de la mañana: ideas nuevas del agente y entregas/fechas cercanas.
// Al recibir una solicitud también: crea marca + oportunidad y manda respuesta automática por Resend.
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
const SITE = 'https://creates.thelaunchera.com';
const APP = `${SITE}/centro/solicitudes`;
const TZ = 'America/New_York';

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


type Row = { owner_id: string; name: string; email: string; message: string; brand: string | null; website: string | null; kind: string | null; budget: string | null; timeline: string | null; lang: string | null };

const webLink = (w: string) => (/^https?:\/\//i.test(w) ? w : w.startsWith('@') ? `https://instagram.com/${w.slice(1)}` : `https://${w}`);

/** Crea (o reutiliza) la marca y una oportunidad con todos los datos de la solicitud. */
async function toOpportunity(id: string, r: Row) {
  let brandId: string | null = null;
  if (r.brand) {
    const { data: found } = await admin.from('brands').select('id').eq('owner_id', r.owner_id).ilike('name', r.brand).limit(1).maybeSingle();
    brandId = found?.id ?? null;
    if (!brandId) {
      const { data: made } = await admin.from('brands').insert({ owner_id: r.owner_id, name: r.brand, website: r.website, stage: 'prospect', notes: `Llegó por el formulario del portafolio. Contacto: ${r.name} <${r.email}>` }).select('id').single();
      brandId = made?.id ?? null;
    }
  }
  const notes = [`Contacto: ${r.name} <${r.email}>`, r.kind ? `Tipo: ${r.kind}` : '', r.budget ? `Presupuesto: ${r.budget}` : '', r.timeline ? `Plazo: ${r.timeline}` : ''].filter(Boolean).join('\n') + `\n\n${r.message}`;
  const { data: opp } = await admin
    .from('opportunities')
    .insert({ owner_id: r.owner_id, brand_id: brandId, title: `${r.brand ?? r.name} · ${r.kind ?? 'Solicitud'}`, source: 'Portafolio (formulario)', url: r.website ? webLink(r.website) : null, status: 'found', notes })
    .select('id')
    .single();
  if (opp) await admin.from('inquiries').update({ status: 'convertida', opportunity_id: opp.id }).eq('id', id);
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Respuesta automática a la marca desde creates@thelaunchera.com; las respuestas van al correo del portafolio. */
async function autoReply(id: string, r: Row, replyTo: string | null) {
  const env = Deno.env.toObject();
  const keyName = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!keyName) return;
  const first = r.name.split(/\s+/)[0];
  const en = r.lang === 'en';
  const subject = en ? 'Got your message ✦ Dailin Creates UGC' : 'Recibí tu mensaje ✦ Dailin Creates UGC';
  const lines = en
    ? [`Hi ${first},`, `Thank you for reaching out${r.brand ? ` about ${r.brand}` : ''}! I received your message and I'll review it carefully. I'll reply personally to this same email very soon.`, `In the meantime, you can see my work here: ${SITE}`, 'Talk soon,\nDailin']
    : [`Hola ${first},`, `¡Gracias por escribirme${r.brand ? ` sobre ${r.brand}` : ''}! Ya tengo tu mensaje y lo voy a revisar con calma. Te respondo personalmente a este mismo correo muy pronto.`, `Mientras tanto, aquí puedes ver mi trabajo: ${SITE}`, 'Un abrazo,\nDailin'];
  const html = `<div style="max-width:560px;margin:0 auto;padding:28px 20px;background:#F9F7F2;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#1B1B17">
<p style="margin:0 0 22px;font-family:Georgia,serif;font-size:22px;color:#33452F">Dailin <i>Creates</i> UGC</p>
${lines.map((l) => `<p style="margin:0 0 14px">${esc(l).replace(/\n/g, '<br>').replace(SITE, `<a href="${SITE}" style="color:#33452F">${SITE.replace('https://', '')}</a>`)}</p>`).join('')}
</div>`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env[keyName]}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Dailin Creates UGC <creates@thelaunchera.com>', to: [r.email], subject, html, text: lines.join('\n\n'), ...(replyTo && EMAIL.test(replyTo) ? { reply_to: replyTo } : {}) })
  });
  if (res.ok) await admin.from('inquiries').update({ auto_reply_at: new Date().toISOString() }).eq('id', id);
}

const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const plural = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;

/** Resumen de la mañana: ideas nuevas del agente + lo que vence pronto. Manda hasta dos avisos. */
async function daily() {
  const { data: owners } = await admin.from('push_subscriptions').select('owner_id');
  const ids = [...new Set((owners ?? []).map((o) => o.owner_id as string))];
  const today = ymd(new Date());
  const soon = ymd(new Date(Date.now() + 3 * 86_400_000));
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const out: Record<string, unknown> = {};
  for (const owner of ids) {
    const [p, c] = await Promise.all([
      admin.from('studio_pieces').select('id', { count: 'exact', head: true }).eq('owner_id', owner).eq('status', 'idea').gte('created_at', since),
      admin.from('content_ideas').select('id', { count: 'exact', head: true }).eq('owner_id', owner).gte('created_at', since)
    ]);
    const ideas = (p.count ?? 0) + (c.count ?? 0);
    if (ideas > 0) await notify(owner, { title: `El agente dejó ${plural(ideas, 'idea nueva', 'ideas nuevas')}`, body: 'Revísalas en la Bandeja: acepta las que te gusten y descarta el resto.', url: `${SITE}/centro/bandeja`, tag: 'ideas' });

    const [camps, dels, opps, mails, cal, invs] = await Promise.all([
      admin.from('campaigns').select('title,due_on').eq('owner_id', owner).not('status', 'in', '(delivered,paid,cancelled)').not('due_on', 'is', null).lte('due_on', soon),
      admin.from('deliverables').select('title,due_on,status').eq('owner_id', owner).not('due_on', 'is', null).lte('due_on', soon),
      admin.from('opportunities').select('title,deadline').eq('owner_id', owner).in('status', ['found', 'applied', 'replied']).gte('deadline', today).lte('deadline', soon),
      admin.from('email_drafts').select('subject,follow_up_on').eq('owner_id', owner).in('status', ['sent', 'delivered', 'opened']).not('follow_up_on', 'is', null).lte('follow_up_on', today),
      admin.from('calendar_items').select('title,starts_at').eq('owner_id', owner).eq('done', false).gte('starts_at', new Date(Date.now() - 86_400_000).toISOString()).lte('starts_at', new Date(Date.now() + 2 * 86_400_000).toISOString()),
      admin.from('documents').select('number,due_on').eq('owner_id', owner).eq('kind', 'invoice').eq('status', 'sent').not('due_on', 'is', null).lte('due_on', soon)
    ]);
    const openDel = (dels.data ?? []).filter((d) => !/deliver|entreg|done|approved|aprob|paid|cancel/i.test(d.status ?? ''));
    const items: string[] = [];
    const tag = (d: string) => (d < today ? 'vencida' : d === today ? 'hoy' : new Date(`${d}T12:00:00`).toLocaleDateString('es', { weekday: 'short', day: 'numeric' }));
    for (const x of camps.data ?? []) items.push(`Campaña «${x.title}» (${tag(x.due_on)})`);
    for (const x of openDel) items.push(`Entrega «${x.title}» (${tag(x.due_on)})`);
    for (const x of opps.data ?? []) items.push(`Oportunidad «${x.title}» cierra ${tag(x.deadline)}`);
    for (const x of invs.data ?? []) items.push(`Cobro: factura ${x.number} (${tag(x.due_on)})`);
    for (const x of mails.data ?? []) items.push(`Seguimiento: «${x.subject ?? 'correo'}»`);
    for (const x of (cal.data ?? []).filter((c) => ymd(new Date(c.starts_at)) === today)) items.push(`Hoy: ${x.title}`);
    if (items.length) await notify(owner, { title: `Tienes ${plural(items.length, 'pendiente', 'pendientes')} cerca`, body: items.slice(0, 4).join(' · ') + (items.length > 4 ? ` · y ${items.length - 4} más` : ''), url: `${SITE}/centro`, tag: 'daily' });
    out[owner] = { ideas, reminders: items.length };
  }
  return out;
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

  if (b.action === 'daily') {
    const { data: t } = await admin.from('app_tokens').select('token').eq('name', 'cron').maybeSingle();
    if (!t?.token || b.token !== t.token) return json({ error: 'No autorizado' }, 401);
    return json({ ok: true, result: await daily() });
  }

  if (b.action !== 'submit') return json({ error: 'Pedido inválido' }, 400);
  // Trampa para bots: campo oculto lleno o formulario enviado en menos de 3 s.
  if (clip(b.website2, 200) || (typeof b.ms === 'number' && b.ms < 3000)) return json({ ok: true });

  const name = clip(b.name, 120), email = clip(b.email, 200).toLowerCase(), message = clip(b.message, 4000);
  if (!name || !EMAIL.test(email) || message.length < 10) return json({ error: 'Revisa nombre, correo y mensaje (mínimo 10 caracteres).' }, 400);

  const { data: owner } = await admin.from('portfolio_settings').select('owner_id,contact_email').eq('is_published', true).limit(1).maybeSingle();
  if (!owner) return json({ error: 'El portafolio no está publicado.' }, 400);

  const since = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: byEmail }, { count: total }] = await Promise.all([
    admin.from('inquiries').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', since),
    admin.from('inquiries').select('id', { count: 'exact', head: true }).gte('created_at', since)
  ]);
  if ((byEmail ?? 0) >= 3 || (total ?? 0) >= 30) return json({ error: 'Recibí tu mensaje hace poco. Intenta de nuevo más tarde.' }, 429);

  const row: Row = {
    owner_id: owner.owner_id, name, email, message,
    brand: clip(b.brand, 160) || null, website: clip(b.website, 300) || null,
    kind: clip(b.kind, 80) || null, budget: clip(b.budget, 80) || null,
    timeline: clip(b.timeline, 80) || null, lang: clip(b.lang, 5) || null
  };
  const { data: saved, error } = await admin.from('inquiries').insert(row).select('id').single();
  if (error || !saved) return json({ error: 'No se pudo guardar. Intenta otra vez.' }, 500);

  // Lo automático no frena la respuesta al formulario si algo falla.
  const who = row.brand ? `${row.brand} · ${name}` : name;
  await Promise.allSettled([
    toOpportunity(saved.id, row),
    autoReply(saved.id, row, owner.contact_email),
    notify(owner.owner_id, { title: `Nueva solicitud: ${who}`, body: [row.kind, row.budget].filter(Boolean).join(' · ') || message.slice(0, 120), url: APP, tag: 'inquiry' })
  ]);
  return json({ ok: true });
});

// Edge Function "email": prueba, envío real (solo correos aprobados) y sincronizar estados con Resend.
// La clave RESEND_API_KEY vive solo en los secretos de Supabase. Nunca en el frontend.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { problems, renderEmail, type Draft } from './emailhtml.ts';

const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const RANK: Record<string, number> = { sent: 1, delivered: 2, opened: 3, replied: 4, bounced: 5, failed: 5 };
const EVENT: Record<string, string> = { sent: 'sent', delivery_delayed: 'sent', delivered: 'delivered', opened: 'opened', clicked: 'opened', bounced: 'bounced', complained: 'bounced', suppressed: 'bounced', failed: 'failed' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }
  });
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return json({ error: 'Sesión vencida' }, 401);

  // Acepta RESEND_API_KEY o TECH_UGC_API_KEY (sin importar mayúsculas), el nombre que se usó en los secretos.
  const env = Deno.env.toObject();
  const keyName = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  const key = keyName ? env[keyName] : undefined;
  if (!key) return json({ error: 'Falta el secreto de Resend en Supabase (RESEND_API_KEY)' }, 500);

  let body: { action?: string; id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Pedido inválido' }, 400);
  }
  const pub = (p: string) => `${url}/storage/v1/object/public/portfolio/${p}`;
  const auth = { Authorization: `Bearer ${key}` };

  if (body.action === 'sync') {
    const { data: rows } = await sb.from('email_drafts').select('id,status,resend_id').not('resend_id', 'is', null).in('status', ['sent', 'delivered', 'opened']);
    let changed = 0;
    for (const r of (rows ?? []) as { id: string; status: string; resend_id: string }[]) {
      const res = await fetch(`https://api.resend.com/emails/${r.resend_id}`, { headers: auth });
      if (!res.ok) continue;
      const j = (await res.json()) as { last_event?: string };
      const next = EVENT[j.last_event ?? ''];
      if (next && (RANK[next] ?? 0) > (RANK[r.status] ?? 0)) {
        await sb.from('email_drafts').update({ status: next }).eq('id', r.id);
        changed++;
      }
    }
    return json({ ok: true, checked: rows?.length ?? 0, changed });
  }

  if (!body.id || (body.action !== 'test' && body.action !== 'send')) return json({ error: 'Pedido inválido' }, 400);
  const { data: row } = await sb.from('email_drafts').select('*').eq('id', body.id).maybeSingle();
  if (!row) return json({ error: 'Correo no encontrado' }, 404);
  const d = row as Draft & { archived_at?: string | null };

  const domains = (Deno.env.get('EMAIL_FROM_DOMAINS') ?? 'thelaunchera.com').split(',').map((x) => x.trim().toLowerCase());
  const fromEmail = (d.from_email ?? '').trim();
  if (!EMAIL.test(fromEmail) || !domains.includes(fromEmail.split('@')[1].toLowerCase())) {
    return json({ error: `El remitente debe ser un correo de: ${domains.join(', ')}` }, 400);
  }
  if (!d.subject?.trim() || !d.body?.trim()) return json({ error: 'Falta el asunto o el texto' }, 400);

  const html = renderEmail(d, pub);
  const text = [d.greeting, d.body, d.cta_text && d.cta_url ? `${d.cta_text}: ${d.cta_url}` : '', d.signature].filter(Boolean).join('\n\n');
  const base = {
    from: `${(d.from_name ?? 'Dailin Creates UGC').replace(/[<>"]/g, '')} <${fromEmail}>`,
    ...(d.reply_to && EMAIL.test(d.reply_to) ? { reply_to: d.reply_to } : {}),
    html,
    text
  };

  if (body.action === 'test') {
    if (!u.user.email) return json({ error: 'Tu cuenta no tiene correo' }, 400);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...base, to: [u.user.email], subject: `[PRUEBA] ${d.subject}` })
    });
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) return json({ error: j.message ?? 'Resend no aceptó la prueba' }, 502);
    await sb.from('email_drafts').update({ test_sent_at: new Date().toISOString() }).eq('id', d.id);
    return json({ ok: true, to: u.user.email });
  }

  // Envío real: solo si está aprobado, y se "reclama" de forma atómica para que nunca salga dos veces.
  if (d.status !== 'approved') return json({ error: 'Solo se envían correos aprobados' }, 409);
  const p = problems(d);
  if (p.block.length) return json({ error: p.block[0] }, 400);
  const { data: claimed } = await sb.from('email_drafts').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', d.id).eq('status', 'approved').select('id');
  if (!claimed?.length) return json({ error: 'Este correo ya se está enviando o se envió' }, 409);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json', 'Idempotency-Key': `draft-${d.id}` },
    body: JSON.stringify({ ...base, to: [d.to_email], subject: d.subject })
  });
  const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !j.id) {
    await sb.from('email_drafts').update({ status: 'approved', sent_at: null }).eq('id', d.id);
    return json({ error: j.message ?? 'Resend no aceptó el envío. Sigue aprobado.' }, 502);
  }
  await sb.from('email_drafts').update({ resend_id: j.id }).eq('id', d.id);
  return json({ ok: true, id: j.id });
};

// CORS limitado a los orígenes de la app (secret opcional ALLOWED_ORIGINS, separado por comas).
const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://creates.thelaunchera.com,https://dailin95.github.io,http://localhost:5173')
  .split(',').map((x) => x.trim()).filter(Boolean);
Deno.serve(async (req) => {
  const res = await handle(req);
  const origin = req.headers.get('Origin') ?? '';
  res.headers.set('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.headers.set('Vary', 'Origin');
  return res;
});

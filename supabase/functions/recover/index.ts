// Edge Function "recover": envía un código para crear una contraseña nueva.
// Es pública (quien la usa no puede entrar), así que siempre responde lo mismo, exista o no la cuenta,
// y solo escribe al correo de la cuenta. El código lo crea y lo valida Supabase Auth; aquí no se guarda.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ORIGINS = ['https://creates.thelaunchera.com'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PER_HOUR = 5;
const PER_DAY = 12;

const url = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });

async function send(email: string) {
  // Límite de correos: una ventana de una hora y otra de un día.
  const day = new Date(Date.now() - 86_400_000).toISOString();
  const { data: past, error: e0 } = await admin.from('recovery_requests').select('created_at').gte('created_at', day);
  if (e0) throw new Error(`límite: ${e0.message}`);
  const hour = (past ?? []).filter((x) => Date.parse(x.created_at as string) > Date.now() - 3_600_000).length;
  if (hour >= PER_HOUR || (past ?? []).length >= PER_DAY) return console.warn('recover: límite de correos alcanzado');

  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
  if (error || !data.properties?.email_otp) return console.warn('recover: sin cuenta o sin código', error?.code ?? '');
  const to = data.user?.email;
  if (!to || to.toLowerCase() !== email) return;
  await admin.from('recovery_requests').insert({});

  const env = Deno.env.toObject();
  const keyName = Object.keys(env).find((n) => ['RESEND_API_KEY', 'TECH_UGC_API_KEY'].includes(n.toUpperCase()));
  if (!keyName) throw new Error('falta la llave de Resend');
  const code = data.properties.email_otp;
  const text = `Tu código para crear una contraseña nueva en tu Centro es: ${code}\n\nEscríbelo en la pantalla de entrada. Vence en una hora y solo sirve una vez.\n\nSi no lo pediste, ignora este correo: tu contraseña sigue igual.`;
  const html = `<div style="max-width:520px;margin:0 auto;padding:28px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#1B1B17">
<p style="margin:0 0 14px">Tu código para crear una contraseña nueva en tu Centro:</p>
<p style="margin:0 0 18px;font-size:34px;font-weight:700;letter-spacing:6px">${code}</p>
<p style="margin:0 0 14px">Escríbelo en la pantalla de entrada. Vence en una hora y solo sirve una vez.</p>
<p style="margin:0;color:#5E5648">Si no lo pediste, ignora este correo: tu contraseña sigue igual.</p>
</div>`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env[keyName]}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Dailin Creates <creates@thelaunchera.com>', to: [to], subject: 'Código para tu contraseña nueva', html, text })
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
  console.log('recover: código enviado');
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin'
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return out({ error: 'Método no permitido' }, 405);
  let email = '';
  try {
    const b = (await req.json()) as { email?: unknown };
    email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 254) : '';
  } catch { /* cuerpo vacío o dañado */ }
  if (!EMAIL.test(email)) return out({ error: 'Escribe un correo válido.' }, 400);
  // En segundo plano, para que la respuesta tarde lo mismo exista o no la cuenta.
  EdgeRuntime.waitUntil(send(email).catch((e) => console.error('recover:', (e as Error).message)));
  return out({ ok: true });
});

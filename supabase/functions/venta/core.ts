// Lo que no toca la base ni la red: el pago, los correos y las revisiones. Se prueba aparte.
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const TOKEN = /^[0-9a-f]{48}$/;
export const cleanEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 200) : '');
export const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/[<>\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
export const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency }).format(cents / 100);

export function sessionParams(o: { id: string; token: string; email: string }, cents: number, site: string, now = Date.now()): Record<string, string> {
  return {
    mode: 'payment', 'payment_method_types[0]': 'card', locale: 'es', submit_type: 'pay', customer_email: o.email,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': 'Mi Centro · para creadoras de contenido',
    'line_items[0][price_data][product_data][description]': 'Pago único. Acceso con tu correo, sin mensualidad.',
    'custom_text[submit][message]': 'Al pagar se abre tu Centro y te llega un correo con tu entrada.',
    success_url: `${site}/mi-centro/listo/?t=${o.token}`, cancel_url: `${site}/mi-centro/?pago=cancelado#comprar`,
    expires_at: String(Math.floor(now / 1000) + 3600),
    'metadata[center_order]': o.id, 'payment_intent_data[metadata][center_order]': o.id,
    'payment_intent_data[description]': 'Mi Centro'
  };
}

/** Días después de la compra en que sale cada correo de seguimiento. */
export const DAYS = [2, 5, 10];
/** Cuál toca hoy (1, 2 o 3), o 0. Nunca dos el mismo día ni a quien no se inscribió. */
export function due(o: { status: string; news: boolean; steps: number; paid_at: string | null }, now = Date.now()): number {
  if (o.status !== 'paid' || !o.news || !o.paid_at || o.steps >= DAYS.length) return 0;
  return now - Date.parse(o.paid_at) >= DAYS[o.steps] * 86_400_000 ? o.steps + 1 : 0;
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Block = string | { btn: string; url: string } | { list: string[] } | { big: string };
export type Mail = { subject: string; html: string; text: string };
function build(subject: string, title: string, blocks: Block[], foot: string[]): Mail {
  const P = 'margin:0 0 16px';
  const html = blocks.map((b) => typeof b === 'string' ? `<p style="${P}">${esc(b)}</p>`
    : 'btn' in b ? `<p style="margin:4px 0 22px"><a href="${esc(b.url)}" style="display:inline-block;background:#1B2B4B;color:#ffffff;text-decoration:none;font-weight:700;border-radius:26px;padding:14px 26px">${esc(b.btn)}</a></p>`
      : 'big' in b ? `<p style="margin:0 0 18px;font-size:34px;font-weight:700;letter-spacing:6px">${esc(b.big)}</p>`
        : `<ol style="margin:0 0 18px;padding-left:22px">${b.list.map((x) => `<li style="margin:0 0 8px">${esc(x)}</li>`).join('')}</ol>`).join('\n');
  const text = blocks.flatMap((b) => typeof b === 'string' ? [b] : 'btn' in b ? [`${b.btn}: ${b.url}`] : 'big' in b ? [b.big] : b.list.map((x, i) => `${i + 1}. ${x}`));
  const link = (x: string) => esc(x).replace(/https:\/\/\S+/g, (u) => `<a href="${u}" style="color:#5A6785">${u.includes('/baja/') ? 'Darme de baja' : u}</a>`);
  return {
    subject, text: [title, ...text, ...foot].join('\n\n'),
    html: `<div style="background:#EAF1FA;padding:28px 14px"><div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:22px;padding:30px 26px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#1B2B4B">
<p style="margin:0 0 16px;font-weight:700;color:#B03A6A">Mi Centro</p><h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${esc(title)}</h1>
${html}
<div style="border-top:1px solid #DCE5F2;padding-top:16px;font-size:13px;color:#5A6785">${foot.map((x) => `<p style="margin:0 0 6px">${link(x)}</p>`).join('')}</div></div></div>`
  };
}
export type Who = { email: string; name: string; token: string; amount_cents: number; currency: string; is_free: boolean; id: string };
const hi = (n: string) => (n ? `Hola, ${n}:` : 'Hola:');
const HELP = 'Ayuda: hello@thelaunchera.com';
export const appUrl = (site: string) => `${site}/mi-centro/app/centro/login/`;

/** Bienvenida: es la entrega de lo que compró, así que llega a todas. */
export function welcome(o: Who, site: string): Mail {
  const paid = o.is_free ? '' : ` Pagaste ${money(o.amount_cents, o.currency)}, una sola vez.`;
  return build('Tu Centro ya está abierto', 'Tu Centro ya está abierto', [
    hi(o.name),
    `Gracias por estar aquí. Tu Centro es solo tuyo: empieza vacío y nadie más ve lo que pongas.${paid}`,
    { list: ['Abre tu Centro con el botón de abajo.', `Escribe este correo: ${o.email}`, 'Te llega un código. Con él creas tu contraseña.', 'En el teléfono, agrégalo a tu pantalla de inicio para abrirlo como una app.'] },
    { btn: 'Abrir mi Centro', url: `${appUrl(site)}?nueva=1` },
    'Lo primero que haría: entra a «Mi cerebro» y escribe tres cosas sobre ti. De ahí sale todo lo demás.'
  ], [`Pedido ${o.id.slice(0, 8).toUpperCase()}`, HELP, `Condiciones: ${site}/mi-centro/condiciones/`]);
}
/** Seguimiento: solo a quien marcó la casilla, con baja y dirección postal. */
export function follow(n: number, o: Who, site: string, address: string): Mail {
  const app = `${site}/mi-centro/app/centro`;
  const foot = ['Te escribo porque marcaste que querías ideas y novedades al comprar.', `Darme de baja: ${site}/mi-centro/baja/?t=${o.token}`, address];
  if (n === 1) return build('Tu primera semana, sin llenarlo todo', 'No tienes que llenarlo todo hoy', [
    hi(o.name), 'Un Centro vacío puede asustar. Con esto alcanza para la primera semana:',
    { list: ['En «Mi cerebro», escribe cómo hablas y a quién le hablas.', 'Guarda un guion. Uno.', 'Ponle fecha en el calendario: un día para grabar y otro para publicar.', 'Ábrelo en el teleprompter y grábalo ahí mismo.'] },
    'Cuando ese video salga, el segundo ya tiene su lugar.', { btn: 'Escribir mi primer guion', url: `${app}/guiones` }
  ], foot);
  if (n === 2) return build('Que Claude trabaje en tu Centro', 'Tu equipo trabaja con tu propio Claude', [
    hi(o.name), 'En «Tu equipo» están las instrucciones de Alma, Maya, Cleo, Nova y Vera. Tú las conectas con tu cuenta de Claude y ellas te dejan ideas, guiones y correos por aprobar.',
    { list: ['En tu Centro, abre «Tu equipo» y toca «Conectar con Claude».', 'Copia tu enlace secreto y pégalo en Claude, en Conectores.', 'Copia las instrucciones y pídele: «Alma, dame tres ideas para esta semana».'] },
    'Nada se publica solo. Todo espera tu aprobación.', { btn: 'Conectar mi equipo', url: `${app}/conectar` }
  ], foot);
  return build('Tu mes en una sola pantalla', '¿Ya viste tu mes completo?', [
    hi(o.name), 'Cuando tengas unos cuantos guiones, abre «Plan del mes». Ahí ves todos tus posts por semana, con sus portadas, y los mueves de día si algo cambió.',
    'Y si un mes se te complica, archiva lo que no va. No se borra: lo devuelves cuando quieras.', { btn: 'Ver mi mes', url: `${app}/plan-del-mes` },
    'Este es el último correo de esta serie. Si algo no te funciona, contéstame aquí y lo leo.'
  ], foot);
}
/** Código para entrar. Lo pidió ella en la pantalla de entrada. */
export const codeMail = (code: string): Mail => build('Tu código para entrar a tu Centro', 'Tu código para entrar', [
  'Escríbelo en la pantalla de entrada y crea tu contraseña:', { big: code }, 'Vence en una hora y sirve una sola vez. Si no lo pediste, ignora este correo: tu cuenta sigue igual.'
], [HELP]);

const enc = new TextEncoder();
/** Firma de Stripe: HMAC-SHA256 de "t.cuerpo", con 5 minutos de tolerancia. */
export async function validSignature(body: string, header: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1] ?? '';
  if (!/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const [k, s] of parts) {
    if (k !== 'v1' || !/^[0-9a-f]{64}$/i.test(s ?? '')) continue;
    if (await crypto.subtle.verify('HMAC', key, Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16)), enc.encode(`${t}.${body}`))) return true;
  }
  return false;
}
export const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');

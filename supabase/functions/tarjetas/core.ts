// Lo que no depende de la red: revisar la tarjeta que llega, qué diseños usa, el correo y la firma de Stripe.
export type Slot = { st: string; photo: string; cut?: boolean; note: string };
export type Card = {
  occ: string; lang: 'es' | 'en'; kick: string; to: string; by: string; title: string; msg: string;
  slots: Slot[]; photo: string; crop: { z: number; x: number; y: number }; plate: string; paper: string; font: string; let: string;
  song: string; audio: string; date: string; time: string; place: string; phone: string; baby: string; fx: string; env: string; spots: [number, number][];
};
const enc = new TextEncoder();
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const TOKEN = /^[0-9a-f]{48}$/;
export const MAX_BODY = 14_000_000;

// Las mismas tablas de public/tarjetas/card.js (una prueba compara las dos).
const PAPER: Record<string, string> = { fiesta: 'rosa', dorado: 'cielo', lirios: 'marfil', ovalo: 'rosa', mono: 'rosa', farol: 'rosa', mariposa: 'lila', osita: 'rosa', osito: 'cielo', navidad: 'vino', medianoche: 'noche', quince: 'lila', birrete: 'marino' };
const OFF = ['fiesta', 'dorado'];
const FLY = ['lirios', 'ovalo', 'mono', 'farol'];
const OCC: Record<string, { pl: string; add: string[] }> = {
  cumple: { pl: 'fiesta', add: ['s/heartcake'] }, boda: { pl: 'lirios', add: ['o/anillos'] }, baby: { pl: 'osita', add: ['o/caballo'] }, genero: { pl: 'osita', add: ['o/globos'] },
  navidad: { pl: 'navidad', add: ['o/campanas'] }, nuevo: { pl: 'medianoche', add: ['o/copa1', 'o/copa2'] }, quince: { pl: 'quince', add: ['o/corona'] }, grado: { pl: 'birrete', add: ['o/birrete'] }
};
// El telón y el sobre van con el color del papel.
const CUR: Record<string, string> = { marfil: 'marfil', lino: 'marfil', mantequilla: 'marfil', salvia: 'marfil', rosa: 'rosa', frambuesa: 'rosa', lila: 'lila', cielo: 'cielo', vino: 'vino', noche: 'noche', marino: 'marino', flores: 'rosa' };
const ENV: Record<string, string> = { marfil: 'perla', lino: 'encaje', salvia: 'menta', mantequilla: 'margarita', rosa: 'concha', frambuesa: 'cuadros', lila: 'lila', cielo: 'deco', vino: 'vino', noche: 'vino', marino: 'toile', flores: 'concha' };
const ENVS = new Set(['perla', 'concha', 'deco', 'menta', 'encaje', 'cuadros', 'lila', 'margarita', 'toile', 'vino', 'verde']);
const KEYS = new Set('patines slices disco telefono amigas pastelito heartcake balloons confetti props jstar puppy butterfly bowcharm unicornio regalos couple votos novio novia baile bouquet ringbox aros velo toast loveletter abuelos roses perfume mariposa pouch bunny duck caballo jbear papa sleepcloud moon teddycharm teddyheart arcoiris jcloud jheart globo casita cocoa arbol jengibre buzon santa reno pinguino osonieve elfo raton nieve bota ositonavidad corona pascua bola tren chimenea campanas maleta camara clover cafe carroza zapatilla varita tiara crownseal libros logro birrete student lectora zorro'.split(' '));
const PAPERS = new Set('marfil rosa lila cielo salvia frambuesa mantequilla lino vino noche marino flores'.split(' '));

const FX = new Set(['petal', 'heart', 'star', 'snow', 'bubble', 'confetti', 'globos', 'mariposas', 'fuegos', 'oro', 'off']);
const FONTS = new Set('script parisienne pinyon dancing sacramento kaushan clas bodoni cinzel abril limelight monoton fun lobster pacifico fredoka navidad caveat'.split(' '));
const LETS = new Set(['mano', 'limpia', 'maquina']);

export class Bad extends Error {}
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\r/g, '').slice(0, n) : '');
const num = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const data = (v: unknown, kind: 'image' | 'audio', max: number): string => {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v !== 'string' || v.length > max) throw new Bad(kind === 'image' ? 'photo' : 'audio');
  const m = /^data:([a-z]+\/[a-z0-9.+-]+)(?:;codecs=[a-z0-9.,"-]+)?;base64,/i.exec(v.slice(0, 120));
  const ok = m && (kind === 'image' ? /^image\/(jpeg|png|webp)$/.test(m[1]) : /^audio\/[a-z0-9.+-]+$/i.test(m[1])) && /^[A-Za-z0-9+/]+={0,2}$/.test(v.slice(m[0].length));
  if (!ok) throw new Bad(kind === 'image' ? 'photo' : 'audio');
  return v;
};

/** Se queda solo con lo conocido: nada de lo que manda el navegador pasa sin revisar. */
export function cleanCard(x: unknown): Card {
  const s = (x ?? {}) as Record<string, unknown>;
  const occ = str(s.occ, 20);
  if (!Object.hasOwn(OCC, occ)) throw new Bad('card');
  const slots = Array.isArray(s.slots) ? (s.slots as Record<string, unknown>[]) : [];
  if (slots.length !== 6) throw new Bad('card');
  const spots = Array.isArray(s.spots) ? (s.spots as unknown[]) : [];
  const crop = (s.crop ?? {}) as Record<string, unknown>;
  const to = str(s.to, 30).trim();
  if (!to) throw new Bad('name');
  return {
    occ, lang: s.lang === 'en' ? 'en' : 'es', kick: str(s.kick, 30), to, by: str(s.by, 30), title: str(s.title, 34), msg: str(s.msg, 700),
    slots: slots.map((k) => {
      const st = str(k?.st, 20);
      if (!KEYS.has(st)) throw new Bad('card');
      return { st, photo: data(k.photo, 'image', 2_000_000), ...(k.cut ? { cut: true } : {}), note: str(k.note, 90) };
    }),
    photo: data(s.photo, 'image', 3_000_000), crop: { z: num(crop.z, 1, 3, 1), x: num(crop.x, 0, 100, 50), y: num(crop.y, 0, 100, 50) },
    plate: Object.hasOwn(PAPER, str(s.plate, 20)) ? str(s.plate, 20) : OCC[occ].pl, paper: PAPERS.has(str(s.paper, 20)) ? str(s.paper, 20) : '',
    font: FONTS.has(str(s.font, 12)) ? str(s.font, 12) : 'script', let: LETS.has(str(s.let, 12)) ? str(s.let, 12) : '', song: str(s.song, 10) === 'off' || Object.hasOwn(OCC, str(s.song, 10)) ? str(s.song, 10) : occ,
    audio: data(s.audio, 'audio', 5_600_000),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(s.date, 10)) ? str(s.date, 10) : '', time: /^\d{2}:\d{2}$/.test(str(s.time, 5)) ? str(s.time, 5) : '',
    place: str(s.place, 120), phone: str(s.phone, 20).replace(/[^\d+() .-]/g, ''), baby: s.baby === 'nino' ? 'nino' : 'nina',
    env: ENVS.has(str(s.env, 12)) ? str(s.env, 12) : '',
    fx: FX.has(str(s.fx, 12)) ? str(s.fx, 12) : '',
    spots: Array.from({ length: 6 }, (_, i) => { const p = Array.isArray(spots[i]) ? (spots[i] as unknown[]) : []; return [num(p[0], 0, 100, 50), num(p[1], 0, 100, 50)] as [number, number]; })
  };
}

/** Los diseños que usa esta tarjeta: solo esos se entregan al pagarla. */
export function filesOf(c: Card): string[] {
  const p = c.occ === 'genero' ? (c.baby === 'nino' ? 'osito' : 'osita') : c.plate;
  const paper = c.paper || (c.occ === 'genero' ? 'marfil' : PAPER[p]);
  const env = c.env || (c.occ === 'navidad' ? 'verde' : ENV[paper]);
  const img = ['o/marco', 'o/cuadro', 'o/lacre', 'o/petalos', `c/${CUR[paper]}`, `e/${env}-c`, `e/${env}-f`, `p/${p}-t`, `p/${p}-m`, `p/${p}-b`, ...(OFF.includes(p) ? [`p/${p}-off`] : []), `t/${paper}`, 't/marfil', ...OCC[c.occ].add, ...(FLY.includes(p) ? ['o/mariposa'] : []), ...(c.fx === 'mariposas' ? ['s/butterfly'] : []), ...c.slots.filter((s) => !s.photo).map((s) => `s/${s.st}`)];
  return [...new Set([...img.map((f) => `${f}.webp`), `c/${CUR[paper]}.mp4`])];
}
export const titleOf = (c: Card) => `${c.kick} ${c.to}`.trim().slice(0, 80);

export const money = (cents: number, currency: string, lang: string) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-US', { style: 'currency', currency }).format(cents / 100);

export function sessionParams(o: { id: string; token: string; lang: string; title: string }, cents: number, site: string, now = Date.now()): Record<string, string> {
  const es = o.lang === 'es';
  return {
    mode: 'payment', 'payment_method_types[0]': 'card', locale: es ? 'es' : 'en', submit_type: 'pay',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(cents),
    'line_items[0][price_data][product_data][name]': es ? 'Tarjeta digital personalizada · Pop & Peel Studio' : 'Personalized digital card · Pop & Peel Studio',
    ...(o.title ? { 'line_items[0][price_data][product_data][description]': o.title } : {}),
    'custom_text[submit][message]': es ? 'Al pagar recibes el enlace privado de tu tarjeta en pantalla y por correo.' : 'After you pay, you get your card’s private link on screen and by email.',
    success_url: `${site}/tarjetas/ver/?t=${o.token}&listo=1`, cancel_url: `${site}/tarjetas/?pago=cancelado`,
    expires_at: String(Math.floor(now / 1000) + 3600),
    'metadata[card_order]': o.id, 'payment_intent_data[metadata][card_order]': o.id,
    'payment_intent_data[description]': es ? 'Tarjeta digital Pop & Peel' : 'Pop & Peel digital card'
  };
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function cardMail(o: { id: string; title: string; lang: string; amount_cents: number; currency: string; is_free: boolean }, link: string, site: string): { subject: string; html: string; text: string } {
  const es = o.lang === 'es';
  const ref = o.id.slice(0, 8).toUpperCase();
  const paid = o.is_free ? '' : money(o.amount_cents, o.currency, o.lang);
  const T = es
    ? { s: 'Tu tarjeta está lista', h: 'Tu tarjeta está lista', a: 'Este es su enlace privado. Mándalo por WhatsApp, mensaje o correo: se abre en el teléfono, sin descargar nada.', b: 'Abrir mi tarjeta', c: 'Cualquiera que tenga el enlace puede verla, así que compártelo solo con quien quieras.', d: 'Pedido', e: 'Pagado', f: 'Ayuda: hello@thelaunchera.com', g: 'Condiciones y reembolsos' }
    : { s: 'Your card is ready', h: 'Your card is ready', a: 'This is its private link. Send it by WhatsApp, text or email: it opens on the phone, with nothing to download.', b: 'Open my card', c: 'Anyone with the link can see it, so share it only with the people you choose.', d: 'Order', e: 'Paid', f: 'Help: hello@thelaunchera.com', g: 'Terms and refunds' };
  const small = `${T.d} ${ref}${paid ? ` · ${T.e} ${paid}` : ''}`;
  const html = `<div style="background:#fbdfe4;padding:28px 14px"><div style="max-width:520px;margin:0 auto;background:#fffaf3;border-radius:22px;padding:30px 26px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#3b1a26">
<p style="margin:0 0 18px;font-weight:800;color:#a3264f">Pop &amp; Peel Studio</p><h1 style="margin:0 0 6px;font-size:27px;line-height:1.15">${T.h}</h1><p style="margin:0 0 16px;font-size:18px">${esc(o.title)}</p>
<p style="margin:0 0 20px">${T.a}</p><p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;background:#3b1a26;color:#ffffff;text-decoration:none;font-weight:800;border-radius:26px;padding:14px 26px">${T.b}</a></p>
<p style="margin:0 0 16px;font-size:14px;word-break:break-all"><a href="${link}" style="color:#a3264f">${link}</a></p><p style="margin:0 0 18px;font-size:14px">${T.c}</p>
<p style="margin:0;font-size:14px">${small}<br>${T.f}<br><a href="${site}/tarjetas/condiciones/" style="color:#a3264f">${T.g}</a></p></div></div>`;
  return { subject: `${T.s}: ${o.title}`.replace(/\s+/g, ' ').slice(0, 150), html, text: [T.h, o.title, T.a, link, T.c, small, T.f, `${T.g}: ${site}/tarjetas/condiciones/`].join('\n\n') };
}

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

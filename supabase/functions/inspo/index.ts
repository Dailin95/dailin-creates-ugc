// Lee un enlace de TikTok, Instagram o YouTube con el servicio oficial de cada red (oEmbed).
// Solo devuelve texto: cuenta y descripción. No baja videos, no guarda nada y no usa llaves.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://creates.thelaunchera.com,https://dailin95.github.io,http://localhost:5173')
  .split(',').map((x) => x.trim()).filter(Boolean);
const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Net = 'tiktok' | 'instagram' | 'youtube';
function netOf(u: URL): Net | null {
  if (u.protocol !== 'https:' || u.port || u.username) return null;
  const h = u.hostname.toLowerCase();
  const is = (d: string) => h === d || h.endsWith(`.${d}`);
  if (is('tiktok.com')) return 'tiktok';
  if (is('instagram.com')) return 'instagram';
  if (is('youtube.com') || h === 'youtu.be') return 'youtube';
  return null;
}
const get = (u: string, redirect: RequestRedirect) => fetch(u, { redirect, signal: AbortSignal.timeout(8000) });

/** Los enlaces cortos de TikTok llevan al largo; cada salto tiene que seguir dentro de TikTok. */
async function expand(u: URL): Promise<URL> {
  for (let i = 0; i < 3 && !/\/(video|photo)\/\d+/.test(u.pathname); i++) {
    const res = await get(u.href, 'manual');
    await res.body?.cancel();
    const to = res.headers.get('location');
    if (!to) break;
    const next = new URL(to, u);
    if (netOf(next) !== 'tiktok') break;
    u = next;
  }
  return u;
}
const plain = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n)))).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function read(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { error: 'link' };
  }
  const net = netOf(u);
  if (!net) return { error: 'link' };
  if (net === 'tiktok') u = await expand(u);
  if (net !== 'youtube') u.search = '';
  u.hash = '';
  const q = encodeURIComponent(u.href);
  const api = {
    tiktok: `https://www.tiktok.com/oembed?url=${q}`,
    instagram: `https://graph.facebook.com/v25.0/instagram_oembed?url=${q}`,
    youtube: `https://www.youtube.com/oembed?format=json&url=${q}`
  }[net];
  const base = { net, url: u.href };
  const res = await get(api, 'follow');
  if (!res.ok) {
    await res.body?.cancel();
    return { ...base, author: '', caption: '', error: 'unavailable' };
  }
  const d = (await res.json()) as { title?: string; author_name?: string; author_url?: string; html?: string };
  const text = plain(d.html ?? '');
  const handle = /@([\w.]{2,30})/.exec(`${d.author_url ?? ''} ${net === 'instagram' ? text : ''}`)?.[1] ?? '';
  return { ...base, author: handle ? `@${handle}` : (d.author_name ?? '').slice(0, 60), caption: (d.title ?? '').slice(0, 600) };
}

const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await db.auth.getUser();
  if (!u.user) return json({ error: 'no_session' }, 401);
  const body = (await req.json().catch(() => ({}))) as { url?: unknown };
  if (typeof body.url !== 'string' || body.url.length > 1000) return json({ error: 'link' }, 400);
  try {
    return json(await read(body.url));
  } catch {
    return json({ error: 'unavailable' });
  }
};

Deno.serve(async (req) => {
  const res = await handle(req);
  const origin = req.headers.get('Origin') ?? '';
  res.headers.set('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.headers.set('Vary', 'Origin');
  return res;
});

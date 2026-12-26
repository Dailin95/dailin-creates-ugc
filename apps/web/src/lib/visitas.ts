import { sourceOf } from './origen';
import { supabase } from './supabase';

/**
 * Visitas del portafolio público (tabla `portfolio_events`). Sin cookies, sin IP y sin servicios externos:
 * un número al azar que vive en la pestaña y se va al cerrarla.
 * No cuentan: Dailin (sesión iniciada, o un navegador donde alguna vez entró al Centro), los robots ni las pruebas.
 */
export type Kind = 'visita' | 'seccion' | 'video' | 'foto' | 'demo' | 'cotizar' | 'correo' | 'red' | 'solicitud' | 'enlace';
const MINE = 'pf-mio';
const VISIT = 'pf-visita';
const PAUSE = 30 * 60_000;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|whatsapp\/|telegram|pinterest\/0/i;

/** Este navegador es de Dailin: el portafolio nunca lo cuenta, aunque después cierre su sesión. */
export function markMine() {
  try { localStorage.setItem(MINE, '1'); } catch { /* sin almacenamiento */ }
}
const isMine = () => {
  try { return localStorage.getItem(MINE) === '1'; } catch { return false; }
};

type Visit = { id: string; at: number; seen: string[] };
let memo: Visit | null = null;
let on = false;

function current(): Visit {
  let v = memo;
  try { v = JSON.parse(sessionStorage.getItem(VISIT) ?? 'null') as Visit | null ?? memo; } catch { /* sin almacenamiento */ }
  if (!v?.id || !Array.isArray(v.seen) || Date.now() - v.at > PAUSE) v = { id: newId(), at: 0, seen: [] };
  v.at = Date.now();
  return v;
}
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const device = () => {
  const ua = navigator.userAgent;
  if (/ipad|tablet/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) || (/android/i.test(ua) && !/mobile/i.test(ua))) return 'tableta';
  return /iphone|ipod|android|mobile/i.test(ua) ? 'telefono' : 'computadora';
};

/** Empieza a contar esta visita, si es de otra persona. */
export async function startVisit(lang: 'es' | 'en'): Promise<boolean> {
  const url = new URL(window.location.href);
  if (url.searchParams.has('yo')) {
    markMine();
    url.searchParams.delete('yo');
    window.history.replaceState(window.history.state, '', url);
  }
  on = false;
  if (isMine() || navigator.webdriver || BOT.test(navigator.userAgent) || window.parent !== window) return false;
  if ((await supabase.auth.getSession()).data.session) {
    markMine();
    return false;
  }
  on = true;
  track('visita', undefined, { source: sourceOf(url.search, document.referrer, navigator.userAgent, url.hostname.replace(/^www\./, '')), device: device(), lang });
  return true;
}

/** Anota algo una sola vez por visita. Nunca frena ni rompe la página. */
export function track(kind: Kind, label?: string, more: { source?: string; device?: string; lang?: string } = {}) {
  if (!on) return;
  const v = current();
  const key = `${kind}:${label ?? ''}`;
  const fresh = !v.seen.includes(key);
  if (fresh) v.seen.push(key);
  memo = v;
  try { sessionStorage.setItem(VISIT, JSON.stringify(v)); } catch { /* queda en memoria */ }
  if (fresh) void supabase.from('portfolio_events').insert({ visit: v.id, kind, label: label?.trim().slice(0, 120) || null, ...more }).then(() => undefined, () => undefined);
}

/** Secciones vistas y enlaces tocados dentro del portafolio. */
export function watchPage(root: HTMLElement): () => void {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    track('seccion', e.target.id);
    io.unobserve(e.target);
  }), { rootMargin: '-35% 0px -35% 0px' });
  root.querySelectorAll('section[id]').forEach((s) => io.observe(s));
  const click = (e: Event) => {
    // Los botones de la página de links llevan su nombre; un correo o una red cuenta además como siempre.
    const hub = (e.target as Element | null)?.closest?.<HTMLElement>('[data-link]');
    if (hub) track('enlace', hub.dataset.link);
    const a = (e.target as Element | null)?.closest?.('a');
    if (!a) return;
    const pack = a.closest('.pfx-pack');
    if (pack) track('cotizar', pack.querySelector('h3')?.textContent ?? undefined);
    else if (a.href.startsWith('mailto:')) track('correo');
    else if (a.dataset.demo) track('demo', a.dataset.demo);
    else if (/(^|\.)instagram\.com$/.test(a.hostname)) track('red', 'Instagram');
    else if (/(^|\.)tiktok\.com$/.test(a.hostname)) track('red', 'TikTok');
  };
  root.addEventListener('click', click, true);
  return () => {
    io.disconnect();
    root.removeEventListener('click', click, true);
  };
}

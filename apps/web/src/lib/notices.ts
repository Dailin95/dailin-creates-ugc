import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import { downCloud, upCloud } from './cloudfiles';
import { loadSteps } from './next';
import { localDay } from './record';

/** Avisos de la campanita: qué está pasando y qué hacer. Sale de los datos reales, sin IA ni costo. */
export type CalRow = { id: string; piece_id: string | null; title: string; kind: string; starts_at: string; notes: string | null };
export type Zone = 'ahora' | 'hoy' | 'pendiente' | 'noticias' | 'manana';
export type Notice = {
  key: string;
  zone: Zone;
  kind: string;
  title: string;
  what: string;
  todo: string;
  /** Fechas del calendario de este aviso: se abren y se marcan aquí mismo. */
  items?: CalRow[];
  cta?: string;
  to?: string;
};

export const cleanCal = (t: string) => t.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, '');
export const hourOf = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
/** Desde 10 minutos antes de la hora ya es «ahora». */
const EARLY = 10 * 60_000;
const BACK_DAYS = 14;

const NOW: Record<string, string> = {
  shoot: 'Es hora de grabar',
  edit: 'Es hora de editar',
  post: 'Es hora de publicar'
};
const TODAY: Record<string, string> = { shoot: 'Hoy te toca grabar', edit: 'Hoy te toca editar', post: 'Hoy te toca publicar' };
const TODO: Record<string, string> = {
  shoot: 'Abre el guion, mira las tomas y graba. Al terminar, márcalo.',
  edit: 'Abre tus tomas en Montaje y expórtalo. Al terminar, márcalo.',
  post: 'Copia el texto, baja el video o la portada y súbelo a tu cuenta. El Centro no publica solo.',
  deadline: 'Entrégalo hoy y márcalo.',
  other: 'Abre la tarea, haz los pasos y márcala.'
};
const MANY: Record<string, string> = { shoot: 'videos', edit: 'videos', post: 'publicaciones' };

/** Avisos del calendario para este momento. No pide nada: solo calcula. */
export function calNotices(rows: CalRow[], now: Date): Notice[] {
  const today = localDay(now);
  const next = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const out: Notice[] = [];
  const late = rows.filter((r) => localDay(new Date(r.starts_at)) < today);
  const groups = new Map<string, CalRow[]>();
  for (const r of rows) {
    const d = localDay(new Date(r.starts_at));
    if (d !== today) continue;
    const zone = new Date(r.starts_at).getTime() - EARLY <= now.getTime() ? 'ahora' : 'hoy';
    // Lo que se hace junto va junto (3 videos en una sesión); una tarea suelta va sola.
    const k = MANY[r.kind] ? `${zone}|${r.kind}` : `${zone}|${r.kind}|${r.id}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  for (const [k, items] of groups) {
    const [zone, kind] = k.split('|') as [Zone, string];
    const one = items.length === 1 ? items[0] : null;
    const ids = items.every((x) => x.piece_id) ? items.map((x) => x.piece_id) : [];
    const name = one ? cleanCal(one.title) : `${items.length} ${MANY[kind]}`;
    const time = hourOf(items[0].starts_at);
    out.push({
      key: `cal-${zone}-${kind}-${today}${MANY[kind] ? '' : `-${items[0].id}`}`,
      zone,
      kind,
      title: MANY[kind] ? `${zone === 'ahora' ? NOW[kind] : TODAY[kind]}${one ? ':' : ''} ${name}` : name,
      what: zone === 'ahora' ? `Estaba para hoy a las ${time}` : `Está en tu calendario de hoy a las ${time}`,
      todo: TODO[kind] ?? TODO.other,
      items,
      ...(kind === 'shoot' && ids.length ? { cta: items.length > 1 ? 'Empezar la sesión' : 'Empezar a grabar', to: `/centro/sesion?ids=${ids.join(',')}` } : {})
    });
  }
  if (late.length)
    out.push({ key: `cal-tarde-${today}`, zone: 'pendiente', kind: 'late', title: late.length === 1 ? `Se quedó pendiente: ${cleanCal(late[0].title)}` : `Se quedaron ${late.length} cosas pendientes`, what: late.length === 1 ? 'Ya pasó su día y sigue sin marcar.' : 'Ya pasó su día y siguen sin marcar.', todo: 'Marca lo que ya hiciste. Lo demás, muévelo de día en el plan.', items: late, cta: 'Abrir el plan', to: '/centro/plan' });
  const tm = rows.filter((r) => localDay(new Date(r.starts_at)) === next && r.kind === 'shoot');
  if (tm.length)
    out.push({ key: `cal-manana-${next}`, zone: 'manana', kind: 'shoot', title: tm.length === 1 ? `Mañana grabas: ${cleanCal(tm[0].title)}` : `Mañana grabas ${tm.length} videos`, what: `Empiezas a las ${hourOf(tm[0].starts_at)}`, todo: 'Lee el guion hoy, elige la ropa y carga el teléfono.', items: tm });
  return out;
}

type Step = Awaited<ReturnType<typeof loadSteps>>['steps'][number];
const KEEP = /^(inq|ss|opp|brands|pack)-/;
const STEP: Record<string, string> = {
  inq: 'Lee el mensaje y contesta. Te toma unos 10 minutos.',
  ss: 'Ábrelo, léelo y contesta en SideShift.',
  opp: 'Abre la oportunidad y haz el siguiente paso.',
  brands: 'Lee el borrador, cámbialo si quieres y mándalo tú.',
  pack: 'Ábrelo, mira cada pieza y cambia lo que no te guste.'
};
const week = () => Math.floor(Date.now() / (7 * 86_400_000));

async function news(): Promise<Notice[]> {
  const back = new Date();
  back.setDate(back.getDate() - 3);
  const [st, team, docs] = await Promise.all([
    loadSteps().then((r) => r.steps).catch(() => [] as Step[]),
    supabase.from('agent_packages').select('id,title').eq('status', 'review').order('updated_at', { ascending: false }),
    supabase.from('documents').select('id,number,title,status,due_on,paid_on').eq('kind', 'invoice').in('status', ['sent', 'paid'])
  ]);
  const out: Notice[] = st
    .filter((x) => KEEP.test(x.key))
    .map((x) => ({ key: x.key.startsWith('brands') ? `${x.key}-${week()}` : x.key, zone: 'noticias', kind: x.key.split('-')[0], title: `${x.verb}: ${x.title.replace(/^(La|El) /, (m) => m.toLowerCase())}`, what: x.why, todo: STEP[x.key.split('-')[0]] ?? 'Ábrelo y míralo.', cta: x.cta, to: x.to }));
  const pk = (team.data ?? []) as { id: string; title: string }[];
  if (pk.length) out.push({ key: `team-${pk[0].id}`, zone: 'noticias', kind: 'team', title: pk.length === 1 ? 'Tu equipo dejó un trabajo' : `Tu equipo dejó ${pk.length} trabajos`, what: pk.slice(0, 3).map((x) => x.title).join(' · ') + (pk.length > 3 ? ` · y ${pk.length - 3} más` : ''), todo: 'Míralo y aprueba, pide cambios o descarta. No avanza sin ti.', cta: 'Revisar', to: '/centro/equipo' });
  const today = localDay();
  for (const d of (docs.data ?? []) as { id: string; number: string; title: string | null; status: string; due_on: string | null; paid_on: string | null }[]) {
    if (d.status === 'paid' && d.paid_on && d.paid_on >= localDay(back)) out.push({ key: `paid-${d.id}`, zone: 'noticias', kind: 'money', title: `Te pagaron la factura ${d.number}`, what: d.title || 'El pago ya quedó anotado en tus ingresos.', todo: 'No tienes que hacer nada.', cta: 'Ver la factura', to: `/centro/documentos/${d.id}` });
    if (d.status === 'sent' && d.due_on && d.due_on < today) out.push({ key: `due-${d.id}`, zone: 'noticias', kind: 'money', title: `La factura ${d.number} venció sin pago`, what: d.title || 'Ya pasó su fecha límite.', todo: 'Escríbele a la marca y mándale el link otra vez.', cta: 'Abrir la factura', to: `/centro/documentos/${d.id}` });
  }
  return out;
}

/* ---- Lo que ya viste: en el dispositivo y en tu nube, para que no suene otra vez en el iPad. ---- */
const LS = 'dc-avisos-vistos';
const FILE = 'avisos/vistos.json';
const readSeen = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
let seen = new Set(readSeen());
const keepSeen = () => {
  const list = [...seen].slice(-300);
  seen = new Set(list);
  try {
    localStorage.setItem(LS, JSON.stringify(list));
  } catch {
    /* sin almacenamiento: dura esta sesión */
  }
  return list;
};
async function mergeSeen(): Promise<void> {
  const b = await downCloud(FILE).catch(() => null);
  if (!b) return;
  try {
    const v = JSON.parse(await b.text()) as unknown;
    if (Array.isArray(v)) seen = new Set([...v.filter((x): x is string => typeof x === 'string'), ...seen]);
    keepSeen();
  } catch {
    /* archivo dañado: se vuelve a escribir al ver el próximo aviso */
  }
}

export type Snap = { ready: boolean; error: boolean; list: Notice[]; fresh: Notice[] };
let cal: CalRow[] = [];
let extra: Notice[] = [];
let ready = false;
let error = false;
let snap: Snap = { ready, error, list: [], fresh: [] };
const subs = new Set<() => void>();
const ORDER: Zone[] = ['ahora', 'hoy', 'pendiente', 'noticias', 'manana'];

function rebuild() {
  const list = [...calNotices(cal, new Date()), ...extra].sort((a, b) => ORDER.indexOf(a.zone) - ORDER.indexOf(b.zone));
  const fresh = list.filter((n) => !seen.has(n.key));
  const sig = (s: Snap) => `${s.ready}${s.error}${s.list.map((n) => n.key + n.title + (n.items ?? []).map((i) => i.id + i.title + i.starts_at).join()).join('|')}#${s.fresh.length}`;
  const nextSnap = { ready, error, list, fresh };
  if (sig(nextSnap) === sig(snap)) return;
  snap = nextSnap;
  const n = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  // El número en el ícono de la app, donde el teléfono lo permite.
  void (fresh.length ? n.setAppBadge?.(fresh.length) : n.clearAppBadge?.())?.catch(() => undefined);
  subs.forEach((f) => f());
}

let going: Promise<void> | null = null;
let again = false;
export function loadNotices(): Promise<void> {
  if (going) {
    again = true;
    return going;
  }
  going = (async () => {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - BACK_DAYS);
    const to = new Date();
    to.setHours(0, 0, 0, 0);
    to.setDate(to.getDate() + 2);
    if (!ready) await mergeSeen();
    const { data, error: e } = await supabase.from('calendar_items').select('id,piece_id,title,kind,starts_at,notes').eq('done', false).gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at');
    error = Boolean(e);
    if (!e) {
      cal = (data ?? []) as CalRow[];
      ready = true;
      rebuild();
      extra = await news().catch(() => extra);
    }
    rebuild();
  })()
    .catch(() => {
      error = true;
      rebuild();
    })
    .finally(() => {
      going = null;
      if (again) {
        again = false;
        void loadNotices();
      }
    });
  return going;
}

/** Al abrir el centro de notificaciones la campanita se calma. Los avisos siguen en la lista hasta que los hagas. */
export function markSeen(): void {
  if (!snap.fresh.length) return;
  snap.fresh.forEach((n) => seen.add(n.key));
  rebuild();
  void mergeSeen()
    .then(() => upCloud(FILE, new Blob([JSON.stringify(keepSeen())], { type: 'application/json' })))
    .catch(() => undefined);
  keepSeen();
}

/** Vuelve a mirar cada 30 segundos la hora (sin internet) y cada 5 minutos los datos. */
export function watchNotices(): () => void {
  const first = window.setTimeout(() => void loadNotices(), 900);
  const tick = window.setInterval(rebuild, 30_000);
  const pull = window.setInterval(() => document.visibilityState === 'visible' && void loadNotices(), 300_000);
  let last = Date.now();
  const back = () => {
    if (document.visibilityState !== 'visible') return;
    rebuild();
    if (Date.now() - last > 60_000) {
      last = Date.now();
      void loadNotices();
    }
  };
  const now = () => void loadNotices();
  document.addEventListener('visibilitychange', back);
  window.addEventListener('dc:avisos', now);
  return () => {
    window.clearTimeout(first);
    window.clearInterval(tick);
    window.clearInterval(pull);
    document.removeEventListener('visibilitychange', back);
    window.removeEventListener('dc:avisos', now);
  };
}

export const useNotices = (): Snap => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => snap);
/** Algo cambió en el calendario: que la campanita lo sepa ya. */
export const calChanged = () => window.dispatchEvent(new Event('dc:avisos'));

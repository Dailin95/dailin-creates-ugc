import { supabase } from './supabase';
import { outfitFor } from './outfit';
import { isReady, loadTakes, localDay } from './record';

/** Plan único: las fechas viven en calendar_items, ligadas a la pieza. Grabar → editar al día siguiente → publicar. */
export type Rhythm = { shoot_dow: number; shoot_time: string; post_dows: number[]; post_time: string };
export const DEFAULT_RHYTHM: Rhythm = { shoot_dow: 6, shoot_time: '10:00', post_dows: [1, 3, 5], post_time: '12:00' };
export const WEEKS = 4;

export type Cal = { id: string; piece_id: string | null; kind: string; starts_at: string; done: boolean };
export type Cand = { id: string; title: string; status: string; tipo: string; language: string; caption: string | null };
export type Slot = { piece: Cand; kind: 'shoot' | 'edit' | 'post'; at: Date };

const VERB = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar' } as const;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const withTime = (d: Date, t: string) => {
  const [h, m] = t.split(':').map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
};

/** El caption ya viene en el guion («Caption: … / CTA: …»). */
export function captionOf(cta: string | null | undefined): string | null {
  const t = (cta ?? '').split('\n').map((l) => l.replace(/^\s*(caption|cta)\s*:\s*/i, '').trim()).filter(Boolean).join('\n\n');
  return t || null;
}

/** Reparte las piezas en fechas libres. No toca nada: solo calcula. */
export function plan(cands: Cand[], cal: Cal[], r: Rhythm, now = new Date(), weeks = WEEKS): Slot[] {
  const moving = new Set(cands.map((c) => c.id));
  const others = cal.filter((c) => !(c.piece_id && moving.has(c.piece_id) && !c.done));
  const busy = new Set(others.filter((c) => c.kind === 'post').map((c) => localDay(new Date(c.starts_at))));
  const shoots = new Map<string, number>();
  others.filter((c) => c.kind === 'shoot' && c.piece_id).forEach((c) => {
    const k = localDay(new Date(c.starts_at));
    shoots.set(k, (shoots.get(k) ?? 0) + 1);
  });
  const out: Slot[] = [];
  const nextPost = (from: Date): Date => {
    for (let i = 0; i < 400; i++) {
      const at = withTime(addDays(from, i), r.post_time);
      if (at > now && r.post_dows.includes(at.getDay()) && !busy.has(localDay(at))) {
        busy.add(localDay(at));
        return at;
      }
    }
    return withTime(addDays(from, 400), r.post_time);
  };
  for (const c of cands.filter((x) => x.status === 'ready')) out.push({ piece: c, kind: 'post', at: nextPost(now) });
  for (const c of cands.filter((x) => x.status === 'edit')) {
    const e = withTime(addDays(now, 1), r.shoot_time);
    out.push({ piece: c, kind: 'edit', at: e }, { piece: c, kind: 'post', at: nextPost(addDays(e, 1)) });
  }

  const left = cands.filter((x) => ['idea', 'script', 'shoot'].includes(x.status));
  const per = r.post_dows.length;
  let last = '';
  let day = addDays(now, (r.shoot_dow - now.getDay() + 7) % 7);
  if (withTime(day, r.shoot_time) <= now) day = addDays(day, 7);
  for (let w = 0; w < weeks && left.length; w++, day = addDays(day, 7)) {
    const free = per - (shoots.get(localDay(day)) ?? 0);
    if (free <= 0) continue;
    // Un día, un tipo de toma e idioma: misma ropa y mismo lugar. Alterna el tipo entre semanas.
    const lead = left.find((x) => x.tipo !== last) ?? left[0];
    last = lead.tipo;
    const same = left.filter((x) => x.tipo === lead.tipo && x.language === lead.language);
    const pick = [...same, ...left.filter((x) => !same.includes(x))].slice(0, free);
    for (const c of pick) {
      left.splice(left.indexOf(c), 1);
      out.push({ piece: c, kind: 'shoot', at: withTime(day, r.shoot_time) }, { piece: c, kind: 'edit', at: withTime(addDays(day, 1), r.shoot_time) }, { piece: c, kind: 'post', at: nextPost(addDays(day, 2)) });
    }
  }
  return out;
}

export async function loadRhythm(): Promise<Rhythm> {
  const { data, error } = await supabase.from('plan_settings').select('shoot_dow,shoot_time,post_dows,post_time').limit(1);
  if (error) throw new Error(error.message);
  const r = data?.[0] as Rhythm | undefined;
  return r ? { ...r, shoot_time: r.shoot_time.slice(0, 5), post_time: r.post_time.slice(0, 5) } : DEFAULT_RHYTHM;
}

/** Pone fecha a estas piezas (o las mueve a la próxima fecha libre). Lo ya hecho no se toca. */
async function place(cands: Cand[], weeks: number): Promise<Slot[]> {
  if (!cands.length) return [];
  const [r, c, b] = await Promise.all([loadRhythm(), supabase.from('calendar_items').select('id,piece_id,kind,starts_at,done,account_id'), supabase.from('social_accounts').select('id').not('brand_id', 'is', null)]);
  const bad = c.error ?? b.error;
  if (bad) throw new Error(bad.message);
  // Lo que se publica en la cuenta de una marca no ocupa los días de tus propias cuentas.
  const theirs = new Set((b.data ?? []).map((x: { id: string }) => x.id));
  const cal = ((c.data ?? []) as (Cal & { account_id: string | null })[]).filter((x) => x.piece_id || !x.account_id || !theirs.has(x.account_id));
  const slots = plan(cands, cal, r, new Date(), weeks);
  const fresh: Record<string, unknown>[] = [];
  for (const s of slots) {
    const has = cal.find((x) => x.piece_id === s.piece.id && x.kind === s.kind);
    if (has) {
      const { error } = await supabase.from('calendar_items').update({ starts_at: s.at.toISOString(), ends_at: null }).eq('id', has.id);
      if (error) throw new Error(error.message);
    } else fresh.push({ piece_id: s.piece.id, kind: s.kind, title: `${VERB[s.kind]}: ${s.piece.title}`, starts_at: s.at.toISOString(), caption: s.kind === 'post' ? s.piece.caption : null });
  }
  if (fresh.length) {
    const { error } = await supabase.from('calendar_items').insert(fresh);
    if (error) throw new Error(error.message);
  }
  return slots;
}

async function candidates(ids: string[]): Promise<Cand[]> {
  const [p, s] = await Promise.all([supabase.from('studio_pieces').select('id,title,status').in('id', ids), supabase.from('scripts').select('title,cta,language')]);
  const bad = p.error ?? s.error;
  if (bad) throw new Error(bad.message);
  const scripts = (s.data ?? []) as { title: string; cta: string | null; language: string | null }[];
  const rows = (p.data ?? []) as { id: string; title: string; status: string }[];
  return ids.flatMap((id) => {
    const x = rows.find((y) => y.id === id);
    if (!x || x.status === 'published') return [];
    const sc = scripts.find((y) => y.title === x.title);
    return [{ ...x, tipo: outfitFor(x.title).tipo, language: sc?.language ?? 'es', caption: captionOf(sc?.cta) }];
  });
}

export async function schedulePieces(ids: string[], weeks = 52): Promise<Slot[]> {
  return place(await candidates(ids), weeks);
}

/** Llena las próximas semanas con los guiones listos que aún no tienen fecha. Primero los que están en español. */
export async function fillPlan(): Promise<number> {
  const [takes, c] = await Promise.all([loadTakes(), supabase.from('calendar_items').select('piece_id').not('piece_id', 'is', null)]);
  if (c.error) throw new Error(c.error.message);
  const has = new Set((c.data ?? []).map((x: { piece_id: string | null }) => x.piece_id));
  const list = takes.filter((t) => isReady(t) && !has.has(t.id)).sort((a, b) => Number(a.script?.language === 'en') - Number(b.script?.language === 'en'));
  const slots = await place(list.map((t) => ({ id: t.id, title: t.title, status: t.status, tipo: t.tipo, language: t.script?.language ?? 'es', caption: captionOf(t.script?.cta) })), WEEKS);
  return new Set(slots.map((s) => s.piece.id)).size;
}

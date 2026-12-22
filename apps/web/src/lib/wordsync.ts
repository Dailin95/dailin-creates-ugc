/** Lleva las palabras de Dailin a todos sus textos: guiones, piezas, ideas, captions, carruseles, correos sin enviar, trabajo por aprobar y posts. */
import { supabase } from './supabase';
import { listCloud } from './cloudfiles';
import { changePack, readPack } from './paquete';
import { MANO_KEY, editWeek } from './bundle';
import { formsOf, keepRules, readRules, swap, type Rule } from './words';

type Src = { table: string; name: [string, string]; cols: string[]; only?: (r: Record<string, unknown>) => boolean; extra?: string };
// Los títulos no se tocan: unen cada pieza con su guion, su clip y su carpeta.
const SRC: Src[] = [
  { table: 'scripts', name: ['guion', 'guiones'], cols: ['hook', 'body', 'cta'] },
  { table: 'studio_pieces', name: ['pieza', 'piezas'], cols: ['hook', 'script', 'story', 'hooks_alt', 'cover_text', 'cover_note'] },
  { table: 'content_ideas', name: ['idea', 'ideas'], cols: ['body'] },
  { table: 'calendar_items', name: ['fecha del calendario', 'fechas del calendario'], cols: ['caption'] },
  { table: 'carousel_drafts', name: ['carrusel', 'carruseles'], cols: ['script', 'caption'], extra: 'status', only: (r) => r.status === 'new' },
  { table: 'email_drafts', name: ['correo sin enviar', 'correos sin enviar'], cols: ['subject', 'preheader', 'body'], extra: 'sent_at', only: (r) => !r.sent_at },
  { table: 'resources', name: ['gancho', 'ganchos'], cols: ['title'], extra: 'tags', only: (r) => Array.isArray(r.tags) && r.tags.includes('gancho') }
];
/** Trozo de cada palabra que sirve para preguntarle a la base solo por los textos que la tienen. */
const needles = (rules: Rule[]) => {
  const all = [...new Set(rules.flatMap((r) => formsOf(r).map(([a]) => a.normalize('NFC').replace(/[^a-zñ ]/gi, '_').replace(/ /g, '_').slice(0, 24))))];
  // Si «abruma» ya la encuentra, no hace falta preguntar por «abrumada».
  return all.filter((x) => !all.some((y) => y !== x && x.includes(y)));
};

const SKIP = new Set(['url', 'website', 'to_email', 'sources', 'language', 'brand', 'id', 'fileId', 'origId', 'font', 'color', 'title']);
/** Cambia los textos dentro de un objeto. `keys` limita a esos campos (en los diseños solo son texto unos pocos). */
export function deepSwap<T>(x: T, rules: Rule[], keys?: Set<string>, at = ''): T {
  if (typeof x === 'string') return (SKIP.has(at) || (keys && !keys.has(at)) ? x : swap(x, rules)) as T;
  if (Array.isArray(x)) {
    const y = x.map((v) => deepSwap(v as unknown, rules, keys, at));
    return (y.some((v, i) => v !== x[i]) ? y : x) as T;
  }
  if (x && typeof x === 'object') {
    let hit = false;
    const y = Object.fromEntries(Object.entries(x).map(([k, v]) => {
      const n = deepSwap(v as unknown, rules, keys, k);
      if (n !== v) hit = true;
      return [k, n];
    }));
    return (hit ? y : x) as T;
  }
  return x;
}
const DESIGN = new Set(['text', 'script', 'hook', 'body', 'cta', 'caption', 'reel', 'post', 'carousel']);

export type Report = { total: number; where: string; bad: boolean };
const say = (n: number, [a, b]: [string, string]) => (n ? [`${n} ${n === 1 ? a : b}`] : []);

/** Cambia las palabras en todas partes. Solo escribe donde encontró alguna. */
export async function sweep(rules: Rule[]): Promise<Report> {
  if (!rules.length) return { total: 0, where: '', bad: false };
  let bad = false;
  let total = 0;
  const parts: string[] = [];
  const looks = needles(rules);
  await Promise.all(SRC.map(async (s) => {
    const rows = new Map<string, Record<string, unknown>>();
    for (let i = 0; i < looks.length; i += 12) {
      const or = looks.slice(i, i + 12).flatMap((n) => s.cols.map((c) => `${c}.ilike.%${n}%`)).join(',');
      const { data, error } = await supabase.from(s.table).select(['id', ...s.cols, ...(s.extra ? [s.extra] : [])].join(',')).or(or).limit(500);
      if (error) {
        bad = true;
        return;
      }
      for (const r of (data ?? []) as unknown as Record<string, unknown>[]) rows.set(String(r.id), r);
    }
    let n = 0;
    for (const r of rows.values()) {
      if (s.only && !s.only(r)) continue;
      const patch: Record<string, string> = {};
      for (const c of s.cols) {
        const v = r[c];
        if (typeof v !== 'string') continue;
        const y = swap(v, rules);
        if (y !== v) patch[c] = y;
      }
      if (!Object.keys(patch).length) continue;
      const { error } = await supabase.from(s.table).update(patch).eq('id', String(r.id));
      if (error) bad = true;
      else n++;
    }
    total += n;
    parts.push(...say(n, s.name));
  }));

  // Lo que el equipo dejó y todavía no apruebas.
  const { data: pk, error: e1 } = await supabase.from('agent_packages').select('id,summary,data').in('status', ['review', 'changes']);
  if (e1) bad = true;
  let team = 0;
  for (const p of (pk ?? []) as { id: string; summary: string | null; data: unknown }[]) {
    const summary = p.summary ? swap(p.summary, rules) : p.summary;
    const data = deepSwap(p.data, rules);
    let hit = false;
    if (summary !== p.summary || data !== p.data) {
      const { error } = await supabase.from('agent_packages').update({ summary, data }).eq('id', p.id);
      if (error) bad = true;
      else hit = true;
    }
    const { data: st } = await supabase.from('agent_steps').select('id,content').eq('package_id', p.id);
    for (const x of (st ?? []) as { id: string; content: string }[]) {
      const c = swap(x.content, rules);
      if (c === x.content) continue;
      const { error } = await supabase.from('agent_steps').update({ content: c }).eq('id', x.id);
      if (error) bad = true;
      else hit = true;
    }
    if (hit) team++;
  }
  total += team;
  parts.push(...say(team, ['trabajo de tu equipo', 'trabajos de tu equipo']));

  // Los posts ya diseñados: solo se leen los que cambiaron desde la última vez.
  const posts = await swapPosts(rules).catch(() => {
    bad = true;
    return 0;
  });
  total += posts;
  parts.push(...say(posts, ['post', 'posts']));
  return { total, where: parts.join(', '), bad };
}

const SEEN = 'dc_words_posts';
async function swapPosts(rules: Rule[]): Promise<number> {
  const mark = JSON.stringify(rules);
  let seen: { mark: string; at: Record<string, string> } = { mark, at: {} };
  try {
    const old = JSON.parse(localStorage.getItem(SEEN) ?? 'null') as typeof seen | null;
    if (old?.mark === mark) seen = old;
  } catch { /* se revisa todo */ }
  let n = 0;
  for (const dir of ['paquetes', 'semana'] as const)
    for (const f of (await listCloud(dir)).filter((x) => x.name.endsWith('.json'))) {
      const key = `${dir}/${f.name}`;
      if (seen.at[key] === f.stamp) continue;
      const id = f.name.slice(0, -5);
      if (dir === 'semana') n += Number(await editWeek(id, (d) => deepSwap(d, rules, DESIGN)));
      else {
        const p = await readPack(id);
        if (p && deepSwap(p, rules, DESIGN) !== p) {
          await changePack(id, (x) => deepSwap(x, rules, DESIGN));
          n++;
        }
      }
      seen.at[key] = f.stamp;
    }
  for (const k of [MANO_KEY, 'dc_design_v1_cover', 'dc_design_v1_carousel', 'dc_manera_v1_cover', 'dc_manera_v1_carousel']) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const x = JSON.parse(raw) as unknown;
      const y = deepSwap(x, rules, DESIGN);
      if (y !== x) {
        localStorage.setItem(k, JSON.stringify(y));
        if (k === MANO_KEY) n++;
      }
    } catch { /* se deja como está */ }
  }
  try {
    localStorage.setItem(SEEN, JSON.stringify(seen));
  } catch { /* sin almacenamiento */ }
  return n;
}

/** Lee sus notas y deja las reglas al día en este dispositivo. */
export async function loadRules(): Promise<{ rules: Rule[]; missing: string[] }> {
  const { data, error } = await supabase.from('brand_notes').select('body').in('section', ['limite', 'frase']).order('created_at');
  if (error) throw new Error('No pude leer tus palabras.');
  const r = readRules(((data ?? []) as { body: string }[]).map((x) => x.body));
  keepRules(r.rules);
  return r;
}
export const textsChanged = () => window.dispatchEvent(new Event('dc:textos'));
let running: Promise<Report> | null = null;
/** Una sola pasada a la vez. */
export function syncWords(): Promise<Report> {
  running ??= loadRules().then((r) => sweep(r.rules)).then((x) => {
    if (x.total) textsChanged();
    return x;
  }).finally(() => {
    running = null;
  });
  return running;
}

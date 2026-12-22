/** Buscador general: mira en todo lo tuyo a la vez y dice en qué pantalla está cada cosa. */
import { supabase } from './supabase';
import { MODULES } from './modules';

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export type Hit = { key: string; title: string; sub: string; group: string; to: string; path: string; hay: string; find?: string };
type R = Record<string, unknown> & { id: string };
type Source = { group: string; table: string; cols: string; title: (r: R) => string; hay?: string[]; sub?: (r: R) => string; path: string; to?: (r: R) => string; keep?: (r: R) => boolean };

const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const q = (path: string, text: string) => `${path}?q=${encodeURIComponent(text)}`;
const DOC: Record<string, string> = { quote: 'Cotización', invoice: 'Factura', contract: 'Contrato' };

const SOURCES: Source[] = [
  { group: 'Videos terminados', table: 'media_assets', cols: 'id,title,filename,project_name,is_final,archived_at', title: (r) => s(r.title) || s(r.filename), hay: ['filename', 'project_name'], sub: (r) => s(r.project_name), path: '/centro/terminados', to: (r) => `/centro/terminados?v=${r.id}`, keep: (r) => r.is_final === true && !r.archived_at },
  { group: 'Biblioteca de material', table: 'media_assets', cols: 'id,filename,project_name,notes,is_final,archived_at,dicho:transcript->>text', title: (r) => s(r.filename), hay: ['project_name', 'notes', 'dicho'], sub: (r) => s(r.project_name), path: '/centro/biblioteca', to: (r) => q('/centro/biblioteca', s(r.filename)), keep: (r) => r.is_final !== true && !r.archived_at },
  { group: 'Series y piezas', table: 'studio_pieces', cols: 'id,title,hook,script,hooks_alt,cover_text,series:studio_series(kind)', title: (r) => s(r.title), hay: ['hook', 'script', 'hooks_alt', 'cover_text'], sub: (r) => s(r.hook), path: '/centro/studio', to: (r) => ((r.series as { kind?: string } | null)?.kind === 'ai_series' ? '/centro/series-ia' : '/centro/studio') },
  { group: 'Guiones', table: 'scripts', cols: 'id,title,hook,body', title: (r) => s(r.title), hay: ['hook', 'body'], sub: (r) => s(r.hook), path: '/centro/guiones', to: (r) => q('/centro/guiones', s(r.title)) },
  { group: 'Ideas', table: 'content_ideas', cols: 'id,title,body,pillar', title: (r) => s(r.title), hay: ['body', 'pillar'], sub: (r) => s(r.pillar), path: '/centro/ideas' },
  { group: 'Marcas', table: 'brands', cols: 'id,name,category,notes,website', title: (r) => s(r.name), hay: ['category', 'notes', 'website'], sub: (r) => s(r.category), path: '/centro/marcas' },
  { group: 'Oportunidades', table: 'opportunities', cols: 'id,title,source,notes', title: (r) => s(r.title), hay: ['source', 'notes'], sub: (r) => s(r.source), path: '/centro/oportunidades' },
  { group: 'Campañas', table: 'campaigns', cols: 'id,title,brief', title: (r) => s(r.title), hay: ['brief'], path: '/centro/campanas' },
  { group: 'Solicitudes', table: 'inquiries', cols: 'id,name,brand,email,message', title: (r) => s(r.brand) || s(r.name), hay: ['name', 'email', 'message'], sub: (r) => s(r.name), path: '/centro/solicitudes' },
  { group: 'Documentos', table: 'documents', cols: 'id,kind,number,title', title: (r) => s(r.title) || s(r.number), hay: ['number'], sub: (r) => `${DOC[s(r.kind)] ?? 'Documento'} ${s(r.number)}`, path: '/centro/documentos', to: (r) => (r.kind === 'contract' ? '/centro/contratos' : `/centro/documentos/${r.id}`) },
  { group: 'Ingresos y gastos', table: 'transactions', cols: 'id,description', title: (r) => s(r.description), path: '/centro/finanzas' },
  { group: 'Calendario editorial', table: 'calendar_items', cols: 'id,title,starts_at,notes', title: (r) => s(r.title), hay: ['notes'], sub: (r) => new Date(s(r.starts_at)).toLocaleDateString('es', { day: 'numeric', month: 'long' }), path: '/centro/calendario' },
  { group: 'Email Studio', table: 'email_drafts', cols: 'id,subject,brand_name,body,archived_at', title: (r) => s(r.subject) || 'Sin asunto', hay: ['brand_name', 'body'], sub: (r) => s(r.brand_name), path: '/centro/email', to: (r) => `/centro/email?d=${r.id}`, keep: (r) => !r.archived_at },
  { group: 'Tu equipo', table: 'agent_packages', cols: 'id,title,summary,status', title: (r) => s(r.title), hay: ['summary'], path: '/centro/equipo', keep: (r) => r.status !== 'discarded' },
  { group: 'Skills de edición', table: 'resources_skills', cols: 'id,name,description', title: (r) => s(r.name), hay: ['description'], sub: (r) => s(r.description), path: '/centro/skills' }
];

const screens: Hit[] = MODULES.filter((m) => m.to).map((m) => ({ key: `m:${m.to}`, title: m.label, sub: m.group, group: 'Pantallas', to: m.to!, path: m.to!, hay: norm(`${m.label} ${m.group}`) }));

/** Trae todo una vez al abrir el buscador; lo que falle se omite y se avisa cuántas secciones faltaron. */
export async function loadIndex(): Promise<{ hits: Hit[]; missing: number }> {
  let missing = 0;
  const lists = await Promise.all(
    SOURCES.map(async (src) => {
      const { data, error } = await supabase.from(src.table).select(src.cols).limit(1000);
      if (error) {
        missing++;
        return [];
      }
      return ((data ?? []) as unknown as R[])
        .filter((r) => !src.keep || src.keep(r))
        .map((r): Hit => {
          const title = src.title(r);
          return { key: `${src.group}:${r.id}`, title, sub: src.sub?.(r) ?? '', group: src.group, to: src.to?.(r) ?? src.path, path: src.path, hay: norm([title, src.group, ...(src.hay ?? []).map((k) => s(r[k]))].join(' ')), find: title };
        })
        .filter((h) => h.title.trim());
    })
  );
  return { hits: [...screens, ...lists.flat()], missing };
}

/** Primero lo de la pantalla donde estás; dentro de cada grupo, lo que coincide en el título. */
export function search(hits: Hit[], text: string, here: string): Hit[] {
  const words = norm(text).split(/\s+/).filter(Boolean);
  if (!words.length) return screens;
  const score = (h: Hit) => {
    const t = norm(h.title);
    return (h.path === here ? 4 : 0) + (words.every((w) => t.includes(w)) ? 2 : 0) + (t.startsWith(words[0]) ? 1 : 0);
  };
  return hits.filter((h) => words.every((w) => h.hay.includes(w))).map((h) => ({ h, n: score(h) })).sort((a, b) => b.n - a.n).map((x) => x.h).slice(0, 60);
}

/** Lleva la pantalla hasta lo que elegiste y lo resalta un momento. */
export function reveal(root: HTMLElement, text: string): () => void {
  const want = norm(text).replace(/\s+/g, ' ').trim();
  const end = Date.now() + 5000;
  let timer = 0;
  const go = () => {
    let best: HTMLElement | null = null;
    let len = Infinity;
    for (const el of root.querySelectorAll<HTMLElement>('h2,h3,h4,b,strong,span,p,a,button,summary,td')) {
      const t = norm(el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (t.includes(want) && t.length < len && el.offsetParent) {
        best = el;
        len = t.length;
      }
    }
    if (best) {
      const box = best.closest<HTMLElement>('.card, article, .row, .tile') ?? best;
      (box.offsetHeight > window.innerHeight * 0.7 ? best : box).scrollIntoView({ block: 'center' });
      box.classList.add('found');
      timer = window.setTimeout(() => box.classList.remove('found'), 2600);
    } else if (Date.now() < end) timer = window.setTimeout(go, 200);
  };
  timer = window.setTimeout(go, 250);
  return () => window.clearTimeout(timer);
}

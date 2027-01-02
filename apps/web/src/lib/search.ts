/** Buscador general: mira en todo lo tuyo a la vez y dice en qué pantalla está cada cosa. */
import { SALE } from './edicion';
import { supabase } from './supabase';
import { MODULES, hubOf, whatOf } from './modules';
import { inPool } from './clipcache';

import { flat, hasTerm, nearTerm, norm, terms, type Term } from './match';

export { norm };
type R = Record<string, unknown> & { id: string };
/** `title`, `kind` y `hay` van en palabras sueltas (lib/match). `text` es lo original, para mostrar dónde aparece. */
export type Hit = { key: string; title: string; sub: string; group: string; to: string; path: string; t: string; kind: string; hay: string; text: string; order: number; find?: string };
/** `kind`: cómo llamarías tú a esto al buscarlo («guion», «grabar»…), aunque su texto no lo diga. */
type Source = { group: string; kind?: string; table: string; cols: string; title: (r: R) => string; hay?: string[]; sub?: (r: R) => string; path: string; to?: (r: R) => string; find?: (r: R) => string; keep?: (r: R) => boolean; many?: (r: R) => R[] };

/** Todo el texto de un valor, también si es una lista o un objeto. */
const s = (v: unknown): string => (typeof v === 'string' ? v : v == null || typeof v === 'boolean' ? '' : typeof v === 'object' ? Object.values(v as object).map(s).filter(Boolean).join(' ') : String(v));
const q = (path: string, text: string) => `${path}?q=${encodeURIComponent(text)}`;
const DOC: Record<string, string> = { quote: 'Cotización', invoice: 'Factura', contract: 'Contrato' };
const STAGE: Record<string, string> = { idea: 'Idea', script: 'Guion', shoot: 'Grabación', edit: 'Edición', ready: 'Listo', published: 'Publicado' };
const cut = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);
const ai = (r: R) => (r.series as { kind?: string } | null)?.kind === 'ai_series';
const day = (v: unknown) => {
  const d = new Date(s(v));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pack = (r: R) => r.pack as { title?: string; status?: string } | null;
/** Abre en el editor del portafolio la colección donde está la muestra. */
const sample = (r: R) => {
  const t = s(r.title);
  return `/centro/portafolio?abrir=${encodeURIComponent(r.media_kind === 'video' ? 'v' : t.includes(' — ') ? `c:${t.split(' — ')[0].trim()}` : 's')}`;
};

/** El orden decide los empates: primero lo que más se busca. Para sumar una tabla, agrégala aquí. */
const SOURCES: Source[] = [
  { group: 'Guiones', kind: 'guion script grabar video teleprompter', table: 'scripts', cols: 'id,title,hook,body,cta', title: (r) => s(r.title), hay: ['hook', 'body', 'cta'], sub: (r) => s(r.hook), path: '/centro/guiones', to: (r) => `/centro/guiones?g=${r.id}` },
  { group: 'Series y piezas', kind: 'pieza serie studio video guion grabar', table: 'studio_pieces', cols: 'id,title,hook,script,scenes,resource,hooks_alt,cover_text,cover_note,story,notes,platform,format,project_name,status,archived_at,on_hold,series:studio_series(name,kind)', title: (r) => s(r.title), hay: ['hook', 'script', 'scenes', 'resource', 'hooks_alt', 'cover_text', 'cover_note', 'story', 'notes', 'platform', 'format', 'project_name', 'series'], sub: (r) => [r.archived_at ? 'Archivada' : r.on_hold ? 'En espera de la marca' : STAGE[s(r.status)], s(r.hook)].filter(Boolean).join(' · '), path: '/centro/studio', to: (r) => r.archived_at ? q('/centro/archivo', s(r.title)) : ai(r) ? `/centro/series-ia?p=${r.id}` : `/centro/post/${r.id}` },
  { group: 'Videos terminados', kind: 'video terminado final exportado', table: 'media_assets', cols: 'id,title,filename,project_name,notes,is_final,archived_at', title: (r) => s(r.title) || s(r.filename), hay: ['filename', 'project_name', 'notes'], sub: (r) => s(r.project_name), path: '/centro/terminados', to: (r) => `/centro/terminados?v=${r.id}`, keep: (r) => r.is_final === true && !r.archived_at },
  { group: 'Biblioteca de material', kind: 'clip video material toma', table: 'media_assets', cols: 'id,title,filename,project_name,notes,is_final,archived_at,dicho:transcript->>text', title: (r) => s(r.filename), hay: ['title', 'project_name', 'notes', 'dicho'], sub: (r) => s(r.project_name), path: '/centro/biblioteca', to: (r) => q('/centro/biblioteca', s(r.filename)), keep: (r) => r.is_final !== true && !r.archived_at },
  { group: 'Ideas', kind: 'idea', table: 'content_ideas', cols: 'id,title,body,pillar,platform,tags', title: (r) => s(r.title), hay: ['body', 'pillar', 'platform', 'tags'], sub: (r) => s(r.pillar), path: '/centro/ideas' },
  { group: 'Marcas', kind: 'marca cliente', table: 'brands', cols: 'id,name,category,notes,website,instagram,tiktok', title: (r) => s(r.name), hay: ['category', 'notes', 'website', 'instagram', 'tiktok'], sub: (r) => s(r.category), path: '/centro/marcas', to: (r) => `/centro/marcas/${r.id}` },
  { group: 'Cuentas', kind: 'cuenta usuario perfil red', table: 'social_accounts', cols: 'id,handle,platform,display_name,bio,notes,brand:brands(name)', title: (r) => `@${s(r.handle)}`, hay: ['handle', 'platform', 'display_name', 'bio', 'notes', 'brand'], sub: (r) => [s(r.platform), s(r.brand)].filter(Boolean).join(' · '), path: '/centro/cuentas' },
  { group: 'Contactos de marcas', kind: 'contacto correo telefono', table: 'brand_contacts', cols: 'id,brand_id,full_name,role,email,phone,notes,brand:brands(name)', title: (r) => s(r.full_name) || s(r.email), hay: ['role', 'email', 'phone', 'notes', 'brand'], sub: (r) => [s(r.brand), s(r.email)].filter(Boolean).join(' · '), path: '/centro/marcas', to: (r) => `/centro/marcas/${r.brand_id}` },
  { group: 'Conversaciones', kind: 'conversacion mensaje seguimiento', table: 'interactions', cols: 'id,brand_id,kind,summary,happened_at,brand:brands(name)', title: (r) => cut(s(r.summary)), hay: ['summary', 'brand'], sub: (r) => s(r.brand), path: '/centro/marcas', to: (r) => `/centro/marcas/${r.brand_id}`, find: (r) => s(r.summary).split('\n')[0] },
  { group: 'Oportunidades', kind: 'oportunidad gig oferta', table: 'opportunities', cols: 'id,title,source,url,notes,brand:brands(name)', title: (r) => s(r.title), hay: ['source', 'url', 'notes', 'brand'], sub: (r) => s(r.brand) || s(r.source), path: '/centro/ofertas', to: (r) => `/centro/ofertas?o=${r.id}` },
  { group: 'Campañas', kind: 'campana', table: 'campaigns', cols: 'id,title,brief,brand:brands(name)', title: (r) => s(r.title), hay: ['brief', 'brand'], sub: (r) => s(r.brand), path: '/centro/campanas' },
  { group: 'Solicitudes', kind: 'solicitud mensaje marca', table: 'inquiries', cols: 'id,name,brand,email,website,message', title: (r) => s(r.brand) || s(r.name), hay: ['name', 'email', 'website', 'message'], sub: (r) => s(r.name), path: '/centro/solicitudes' },
  { group: 'Documentos', table: 'documents', cols: 'id,kind,number,title,data', title: (r) => s(r.title) || s(r.number), hay: ['number', 'data'], sub: (r) => `${DOC[s(r.kind)] ?? 'Documento'} ${s(r.number)}`, path: '/centro/documentos', to: (r) => (r.kind === 'contract' ? '/centro/contratos' : `/centro/documentos/${r.id}`) },
  { group: 'Contratos', kind: 'contrato', table: 'contracts', cols: 'id,title,usage_terms', title: (r) => s(r.title), hay: ['usage_terms'], path: '/centro/contratos/registro' },
  { group: 'Servicios y precios', kind: 'servicio precio tarifa', table: 'rate_cards', cols: 'id,name,inputs', title: (r) => s(r.name), hay: ['inputs'], path: '/centro/tarifas' },
  { group: 'Ingresos y gastos', kind: 'ingreso gasto pago', table: 'transactions', cols: 'id,description,category,amount', title: (r) => s(r.description) || s(r.category), hay: ['category', 'amount'], sub: (r) => s(r.category), path: '/centro/finanzas' },
  { group: 'Calendario editorial', kind: 'calendario fecha', table: 'calendar_items', cols: 'id,title,starts_at,notes,caption', title: (r) => s(r.title), hay: ['notes', 'caption'], sub: (r) => new Date(s(r.starts_at)).toLocaleDateString('es', { day: 'numeric', month: 'long' }), path: '/centro/calendario', to: (r) => `/centro/calendario?d=${day(r.starts_at)}&e=${r.id}` },
  { group: 'Plan', kind: 'plan tarea aplicar', table: 'plan_items', cols: 'id,title,kind,day', title: (r) => s(r.title), path: '/centro/plan', keep: (r) => r.kind === 'aplicar' },
  { group: 'Carruseles', kind: 'carrusel post', table: 'carousel_drafts', cols: 'id,title,topic,script,caption,status', title: (r) => s(r.title), hay: ['topic', 'script', 'caption'], sub: (r) => s(r.topic), path: '/centro/reutilizar', keep: (r) => r.status === 'new' },
  { group: 'Email Studio', kind: 'correo email', table: 'email_drafts', cols: 'id,subject,brand_name,contact_name,to_email,body,archived_at', title: (r) => s(r.subject) || 'Sin asunto', hay: ['brand_name', 'contact_name', 'to_email', 'body'], sub: (r) => s(r.brand_name), path: '/centro/email', to: (r) => `/centro/email?d=${r.id}`, keep: (r) => !r.archived_at },
  { group: 'Tu equipo', kind: 'equipo paquete', table: 'agent_packages', cols: 'id,title,summary,audience,status,data', title: (r) => s(r.title), hay: ['summary', 'audience', 'data'], sub: (r) => s(r.summary), path: '/centro/equipo', keep: (r) => r.status !== 'discarded' },
  { group: 'Tu equipo', kind: 'equipo', table: 'agent_steps', cols: 'id,agent,content,handoff,pack:agent_packages(title,status)', title: (r) => `${s(r.agent).replace(/^./, (c) => c.toUpperCase())}: ${pack(r)?.title ?? ''}`, hay: ['content', 'handoff'], path: '/centro/equipo', find: (r) => pack(r)?.title ?? '', keep: (r) => !!pack(r) && pack(r)?.status !== 'discarded' },
  { group: 'Escenas de Series IA', kind: 'escena serie', table: 'studio_scenes', cols: 'id,piece_id,scene_key,title,vo,image_prompt,video_prompt,piece:studio_pieces(title)', title: (r) => s(r.title) || s(r.scene_key), hay: ['scene_key', 'vo', 'image_prompt', 'video_prompt', 'piece'], sub: (r) => s(r.piece), path: '/centro/series-ia', to: (r) => `/centro/series-ia?p=${r.piece_id}` },
  { group: 'Portafolio', kind: 'portafolio muestra foto', table: 'portfolio_items', cols: 'id,title,title_en,description,brand_name,category,media_kind', title: (r) => s(r.title), hay: ['title_en', 'description', 'brand_name', 'category'], sub: (r) => s(r.category), path: '/centro/portafolio', to: sample, find: () => '' },
  { group: 'Portafolio', kind: 'portafolio proyecto web demo', table: 'portfolio_drafts', cols: 'id:owner_id,projects:content->projects', title: (r) => s(r.name), hay: ['type', 'type_en', 'url'], sub: (r) => s(r.type), path: '/centro/portafolio', to: () => '/centro/portafolio?abrir=web', many: (r) => (Array.isArray(r.projects) ? (r.projects as Record<string, unknown>[]).map((p, i) => ({ ...p, id: `web${i}` })) : []) },
  { group: 'Mi marca', kind: 'marca nota', table: 'brand_notes', cols: 'id,section,body', title: (r) => cut(s(r.body)), hay: ['section', 'body'], path: '/centro/mi-marca', find: (r) => s(r.body).slice(0, 60) },
  { group: 'Media Kit', kind: 'media kit', table: 'media_kits', cols: 'id,title,content', title: (r) => s(r.title), hay: ['content'], path: '/centro/media-kit' },
  { group: 'Resultados', kind: 'resultado vistas', table: 'video_results', cols: 'id,title,platform,url,next_step', title: (r) => s(r.title), hay: ['platform', 'url', 'next_step'], sub: (r) => s(r.platform), path: '/centro/resultados' },
  ...(SALE ? [] : [{ group: 'Mis productos', kind: 'producto vendo gratis link tienda', table: 'products', cols: 'id,name,about,price,url', title: (r: R) => s(r.name), hay: ['about', 'url'], sub: (r: R) => [s(r.price), s(r.about)].filter(Boolean).join(' · '), path: '/centro/productos' }]),
  { group: 'Recursos', kind: 'recurso enlace nota', table: 'resources', cols: 'id,title,kind,url,body,tags', title: (r) => s(r.title), hay: ['url', 'body', 'tags'], sub: (r) => cut(s(r.body) || s(r.url)), path: '/centro/recursos' },
  { group: 'Skills de edición', kind: 'skill', table: 'resources_skills', cols: 'id,name,description,content_md', title: (r) => s(r.name), hay: ['description', 'content_md'], sub: (r) => s(r.description), path: '/centro/skills' }
];

const screens: Hit[] = MODULES.map((m) => ({ key: `m:${m.to}`, title: m.label, sub: hubOf(m.to)?.label ?? m.group, group: 'Pantallas', to: m.to, path: m.to, t: flat(m.label), kind: flat('pantalla'), hay: flat(`${m.group} ${hubOf(m.to)?.label ?? ''} ${whatOf(m.to)}`), text: '', order: -1 }));

/** Trae todo una vez al abrir el buscador; lo que falle se omite y se avisa qué secciones faltaron. */
let last: { at: number; data: { hits: Hit[]; missing: string[] } } | null = null;
export async function loadIndex(): Promise<{ hits: Hit[]; missing: string[] }> {
  if (last && Date.now() - last.at < 20_000) return last.data;
  const missing = new Set<string>();
  // De seis en seis: pedir treinta listas a la vez ahoga al teléfono.
  const lists: Hit[][] = [];
  await inPool(
    SOURCES.map((src, order) => ({ src, order })), 6, async ({ src, order }) => {
    lists[order] = await (async () => {
      const { data, error } = await supabase.from(src.table).select(src.cols).limit(1000);
      if (error) {
        missing.add(src.group);
        return [];
      }
      return ((data ?? []) as unknown as R[])
        .flatMap((r) => (src.many ? src.many(r) : [r]))
        .filter((r) => !src.keep || src.keep(r))
        .map((r): Hit => {
          const title = src.title(r);
          const text = (src.hay ?? []).map((k) => s(r[k])).filter(Boolean).join(' · ');
          return { key: `${src.table}:${r.id}`, title, sub: src.sub?.(r) ?? '', group: src.group, to: src.to?.(r) ?? src.path, path: src.path, t: flat(title), kind: flat(`${src.group} ${src.kind ?? ''}`), hay: flat(text), text, order, find: src.find ? src.find(r) : title };
        })
        .filter((h) => h.title.trim());
    })();
  });
  const data = { hits: [...screens, ...lists.flat()], missing: [...missing] };
  if (!missing.size) last = { at: Date.now(), data };
  return data;
}

export const MAX = 60;
export type Found = { list: Hit[]; /** Nada tiene todas las palabras: esto es lo más parecido. */ near: boolean; more: number };

/** Busca todas las palabras; si nada las tiene todas, perdona errores y luego muestra lo que tenga más de ellas. */
export function search(hits: Hit[], text: string, here: string): Found {
  const ts = terms(text);
  if (!ts.length) return { list: screens, near: false, more: 0 };
  const run = (has: (hay: string, t: Term) => boolean) =>
    hits.map((h) => {
      let n = 0;
      let got = 0;
      let top = 0;
      for (const t of ts) {
        const title = has(h.t, t);
        const kind = !title && has(h.kind, t);
        if (title || kind) top++;
        if (title || kind || has(h.hay, t)) got++;
        n += title ? 3 : kind ? (ts.length > 1 ? 3 : 1) : has(h.hay, t) ? 1 : 0;
      }
      return { h, got, n: n + (top === ts.length ? 2 : 0) + (h.path === here ? 2.5 : 0) + (h.t.startsWith(` ${ts[0].stem}`) ? 0.5 : 0) - h.order / 100 };
    });
  const pick = (xs: { h: Hit; got: number; n: number }[], near: boolean): Found => {
    const list = xs.sort((a, b) => b.got - a.got || b.n - a.n).map((x) => x.h);
    return { list: list.slice(0, MAX), near, more: Math.max(0, list.length - MAX) };
  };
  const exact = run(hasTerm).filter((x) => x.got === ts.length);
  if (exact.length) return pick(exact, false);
  const loose = run(nearTerm);
  const all = loose.filter((x) => x.got === ts.length);
  return pick(all.length ? all : loose.filter((x) => x.got > 0 && x.got >= Math.ceil(ts.length / 2)), true);
}

/** Si lo que buscas está dentro del texto y no en el título, el pedacito donde aparece. */
export function snippet(h: Hit, text: string): string {
  const t = terms(text).find((x) => !hasTerm(h.t, x) && !hasTerm(h.kind, x) && hasTerm(h.hay, x));
  if (!t) return h.sub;
  const chars = Array.from(h.text.normalize('NFC').replace(/\s+/g, ' '));
  const low = chars.map((c) => norm(c).charAt(0) || ' ').join('');
  const at = (t.whole ?? [t.stem]).map((w) => low.search(new RegExp(t.whole ? `\\b${w}\\b` : w.replace(/[^\p{L}\p{N}]/gu, '.')))).filter((i) => i >= 0)[0];
  if (at === undefined) return h.sub;
  const from = Math.max(0, at - 24);
  return `${from ? '…' : ''}${chars.slice(from, from + 90).join('').trim()}…`;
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

import { me } from './yo';
/**
 * Los textos que salen del mismo video: blog, correo para tu lista, LinkedIn o Facebook, Threads y Pinterest.
 * Se arman solo con las palabras del guion, su carrusel y sus captions: aquí no se inventa ni se agrega nada.
 */
import { extractParts, type Pieces, type Source } from './repurpose';

export type TextKey = 'blog' | 'correo' | 'social' | 'threads' | 'pin';
export type Texts = Partial<Record<TextKey, string>>;
export const TEXTS: { key: TextKey; label: string; hint: string }[] = [
  { key: 'blog', label: 'Blog', hint: 'El título va en la primera línea.' },
  { key: 'correo', label: 'Correo', hint: 'La primera línea es el asunto.' },
  { key: 'social', label: 'LinkedIn y Facebook', hint: 'Un solo post para las dos.' },
  { key: 'threads', label: 'Threads', hint: 'Cada bloque es un mensaje del hilo.' },
  { key: 'pin', label: 'Pinterest', hint: 'Título en la primera línea y debajo la descripción.' }
];
const norm = (s: string) => s.normalize('NFD').replace(/[^\p{L}\d]+/gu, ' ').trim().toLowerCase();
const uniq = (xs: string[]) => { const seen = new Set<string>(); return xs.map((x) => x.trim()).filter((x) => x && !seen.has(norm(x)) && Boolean(seen.add(norm(x)))); };
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
const noTags = (s: string) => s.replace(/(^|\s)#[\p{L}\d_]+/gu, '').replace(/[ \t]+\n/g, '\n').trim();
const tagsOf = (s: string) => (s.match(/#[\p{L}\d_]+/gu) ?? []).join(' ');
/** Una lámina: la primera línea es la idea y lo demás la explica. */
const slide = (s: string) => {
  const t = s.replace(/[*[\]]/g, '');
  const parts = t.trim().includes('\n') ? t.split('\n') : t.split(/(?<=[.!?…])\s+/);
  const [head, ...rest] = parts.map((x) => x.trim()).filter(Boolean);
  return { head: (head ?? '').replace(/\.$/, ''), body: rest.join(' ') };
};

export function buildTexts(src: Source, caps: Pieces['captions']): Record<TextKey, string> {
  const p = extractParts(src);
  const own = (src.side?.carousel ?? []).map(slide).filter((x) => x.head);
  const paras = src.body.split(/\n\s*\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const title = own[0]?.head || src.title || p.hook;
  const ideas = own.length >= 3 ? own.slice(1, -1) : [];
  const end = own.length >= 3 ? own[own.length - 1] : { head: p.cta, body: '' };
  const story = paras.length ? paras : p.points;
  // El blog cuenta el video completo y después desarrolla cada idea del carrusel.
  const blog = uniq([title, p.hook, ...story, ...ideas.map((x) => [x.head.toUpperCase(), x.body].filter(Boolean).join('\n')), [end.head, end.body].filter(Boolean).join(' '), p.cta]).join('\n\n');
  const correo = uniq([cut(p.hook, 70), 'Hola:', ...story.slice(0, 3), ideas.map((x) => `• ${x.head}`).join('\n'), p.cta, me().first]).join('\n\n');
  const social = uniq([p.hook, noTags(caps.carousel || caps.reel), ideas.map((x) => `• ${x.head}`).join('\n'), p.cta]).join('\n\n');
  const threads = uniq([p.hook, ...(ideas.length ? ideas.map((x) => [x.head, x.body].filter(Boolean).join('\n')) : p.points), p.cta]).map((x) => cut(x, 480)).join('\n\n');
  const tags = tagsOf(`${caps.carousel} ${caps.post} ${caps.reel}`).split(' ').filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 5).join(' ');
  const pin = [cut(title, 100), cut(uniq([p.hook, ideas.map((x) => x.head).join('. '), p.cta]).join(' '), 450), tags].filter(Boolean).join('\n\n');
  return { blog, correo, social, threads, pin };
}

import { linkUrl, newLink, readPage, type LinkPage } from './enlaces';

/** Algo que vende o regala fuera de este sitio. Solo nombre, precio y enlace. */
export type Product = { id: string; kind: 'vendo' | 'gratis'; name: string; about: string; price: string; url: string; mails: string; position: number };
export const EMPTY: Omit<Product, 'id' | 'position'> = { kind: 'vendo', name: '', about: '', price: '', url: '', mails: '' };
export const COLS = 'id,kind,name,about,price,url,mails,position';

const same = (a: string, b: string) => { const f = (u: string) => { try { const x = new URL(linkUrl(u) || u, typeof window === 'undefined' ? 'https://x.invalid' : window.location.origin); return `${x.host}${x.pathname.replace(/\/$/, '')}${x.search}${x.hash}`; } catch { return u; } }; return f(a) === f(b); };
/** El botón de su página de links que abre eso, si está a la vista. */
export const onPage = (page: LinkPage, url: string) => page.items.some((l) => !l.hidden && same(l.url, url));
/** Agrega o quita ese botón y deja lo demás como estaba. */
export function toggled(page: LinkPage, name: string, url: string): LinkPage {
  if (onPage(page, url)) return { ...page, items: page.items.map((l) => (same(l.url, url) ? { ...l, hidden: true } : l)) };
  if (page.items.some((l) => same(l.url, url))) return { ...page, items: page.items.map((l) => (same(l.url, url) ? { ...l, hidden: false } : l)) };
  return { ...page, items: [...page.items, { ...newLink(), es: name, en: name, url }] };
}

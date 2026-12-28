/**
 * Dos ediciones con el mismo código: el Centro de Dailin y «Mi Centro», el que se vende (carpeta `venta/`).
 * Este archivo se carga antes que todo lo demás (ver main.tsx). En la edición de Dailin no hace nada.
 */
declare const __VENTA__: boolean | undefined; // lo pone cada vite.config; en las pruebas sin navegador no existe
export const SALE = typeof __VENTA__ !== 'undefined' && __VENTA__ === true;
const BASE = typeof window === 'undefined' ? '/' : import.meta.env.BASE_URL;

/** Página pública de una compradora: `…/c/<nombre>/`. El enlace que se comparte es `…/v/?<nombre>`, que sí existe como archivo en Pages. */
function start(): string {
  if (!SALE || typeof window === 'undefined') return '';
  const { pathname, search, hash } = window.location;
  const from = new URLSearchParams(search).get('r');
  // Pages no conoce las pantallas con id: su 404 manda la dirección en `r` y aquí se recupera.
  if (from && /^[\w/.-]*(\?[^#]*)?(#.*)?$/.test(from) && !from.startsWith('/') && !from.includes('..')) window.history.replaceState(null, '', BASE + from);
  else if (pathname.startsWith(`${BASE}v`)) {
    const [who, page = ''] = decodeURIComponent(search.slice(1).split('&')[0]).replace(/=$/, '').split('/');
    if (/^[a-z0-9-]{3,30}$/i.test(who)) window.history.replaceState(null, '', `${BASE}c/${who.toLowerCase()}/${/^(links|media-kit)$/.test(page) ? page : ''}${hash}`);
  }
  const m = new RegExp(`^${BASE}c/([a-z0-9-]{3,30})(/|$)`).exec(window.location.pathname);
  return m?.[1] ?? '';
}
/** Nombre de la página pública que se está viendo, o vacío dentro del Centro. */
export const VITRINA = start();

/* Las dos ediciones viven en el mismo dominio: lo que cada una guarda en el dispositivo lleva su propio nombre y no se mezcla. */
if (SALE && typeof window !== 'undefined') {
  const P = 'mc:';
  const S = Storage.prototype;
  const { getItem, setItem, removeItem } = S;
  S.getItem = function (k) { return getItem.call(this, P + k); };
  S.setItem = function (k, v) { setItem.call(this, P + k, v); };
  S.removeItem = function (k) { removeItem.call(this, P + k); };
  const F = IDBFactory.prototype;
  const { open, deleteDatabase } = F;
  F.open = function (n, v) { return v === undefined ? open.call(this, P + n) : open.call(this, P + n, v); };
  F.deleteDatabase = function (n) { return deleteDatabase.call(this, P + n); };
}

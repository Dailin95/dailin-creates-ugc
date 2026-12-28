import { SALE } from './edicion';
/** Los enlaces que Dailin manda a las marcas. Salen del sitio donde está abierta la app. */
const root = () => `${window.location.origin}${import.meta.env.BASE_URL}`;
/** En la edición que se vende cada una tiene su nombre de página (Ajustes). `/v/` existe como archivo: el enlace abre sin error. */
let mine = '';
export const setPageName = (h: string) => { mine = h; };
export const pageName = () => mine;
const own = (page = '') => `${root()}v/?${mine}${page && `/${page}`}`;
export const portfolioLink = () => (SALE ? own() : root());
export const linksLink = () => (SALE ? own('links') : `${root()}links`);
export const mediaKitLink = () => (SALE ? own('media-kit') : `${root()}media-kit`);

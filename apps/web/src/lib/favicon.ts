import { SALE } from './edicion';
/** Ícono de la pestaña y de la pantalla de inicio: uno para el portafolio público y otro para el Centro. */
export function setIcon(kind: 'portafolio' | 'studio') {
  const at = `${import.meta.env.BASE_URL}icons/${SALE ? 'centro' : kind}`;
  document.querySelector('link[rel="icon"]')?.setAttribute('href', `${at}-96.png`);
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', `${at}-180.png`);
}

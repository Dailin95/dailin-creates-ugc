import { isCalm } from './boot';
/** ¿Sin movimiento? Por el ajuste del dispositivo, el del Centro o el modo ligero. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced' || isCalm();

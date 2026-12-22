/**
 * Si el teléfono cierra la app a la fuerza (falta de memoria), la vuelve a abrir igual y se puede caer otra vez, sin fin.
 * Aquí se cuentan esas caídas: a la tercera en minuto y medio, el Centro abre ligero, en Inicio y sin trabajo de fondo.
 */
const KEY = 'dc-boots';
const WINDOW = 90_000;
const SAFE = 25_000;

const read = (): number[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Date.now() - x < WINDOW && x <= Date.now()) : [];
  } catch {
    return [];
  }
};
const write = (v: number[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* sin almacenamiento */
  }
};

let calm = false;
export const isCalm = () => calm;

/** Se llama una vez, antes de dibujar nada. */
export function startBoot(): void {
  const me = Date.now();
  const before = read();
  calm = before.length >= 2;
  write([...before, me]);
  if (calm) document.documentElement.classList.add('calm');
  // Salir bien, recargar o aguantar 25 segundos no cuenta como caída.
  const fine = () => write(read().filter((x) => x !== me));
  window.addEventListener('pagehide', fine);
  window.setTimeout(() => write([]), SAFE);
}

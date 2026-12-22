/** ¿Esta app se quedó vieja? Compara el número con el que se hizo contra el publicado. */
declare const __BUILD__: string;

/** Devuelve el número publicado si es otro; vacío si estás al día. */
export async function isOld(): Promise<string> {
  if (import.meta.env.DEV) return '';
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return '';
    const { build } = (await r.json()) as { build?: string };
    return build && build !== __BUILD__ ? build : '';
  } catch {
    return '';
  }
}

const AUTO = 'dc-auto-update';
/** Una sola recarga automática por versión: si no se pudo poner al día, avisa en vez de recargar sin parar. */
export function firstTry(build: string): boolean {
  try {
    if (localStorage.getItem(AUTO) === build) return false;
    localStorage.setItem(AUTO, build);
    return localStorage.getItem(AUTO) === build;
  } catch {
    return false;
  }
}

const TRIED = 'dc-update-tried';
/** Espera a que la versión nueva termine de bajar y recarga. Si ya lo intentó y sigue vieja, borra la copia guardada. */
export async function updateApp(): Promise<void> {
  let again = false;
  try {
    again = Date.now() - Number(sessionStorage.getItem(TRIED) ?? 0) < 120_000;
    sessionStorage.setItem(TRIED, String(Date.now()));
  } catch { /* sin almacenamiento */ }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      const changed = new Promise<void>((res) => navigator.serviceWorker.addEventListener('controllerchange', () => res(), { once: true }));
      await reg.update();
      const coming = reg.installing ?? reg.waiting;
      if (coming) await Promise.race([changed, new Promise((r) => setTimeout(r, 25_000))]);
      // Solo la copia de la app: las sesiones, tus clips y tus ediciones viven en otro lado.
      if (again && 'caches' in window) await Promise.all((await caches.keys()).filter((k) => k.includes('precache')).map((k) => caches.delete(k)));
    }
  } catch { /* sin conexión: recarga normal */ }
  window.location.reload();
}

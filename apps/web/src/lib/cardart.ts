/**
 * Card Studio (`public/tarjetas/`) es la tienda pública de tarjetas. En el sitio solo hay copias con marca de agua:
 * los originales son productos de Dailin y viven en `assets/<uid>/tarjetas/`. Los entrega la función `tarjetas` al pagar.
 */
import { supabase } from './supabase';
import { listCloud, upCloud } from './cloudfiles';
import { ART } from './cardlist';
import { isZip, openZip } from './pack';

const DIR = 'tarjetas';
export const SHOP = `${window.location.origin}${import.meta.env.BASE_URL}tarjetas/`;

/** De seis en seis; se detiene en el primer error. */
async function each<T>(list: T[], fn: (x: T) => Promise<void>, step: (n: number) => void): Promise<void> {
  let at = 0;
  let done = 0;
  const work = async () => {
    while (at < list.length) {
      await fn(list[at++]);
      step(++done);
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
}

/** Los diseños que faltan en tu cuenta. */
export async function missingArt(): Promise<string[]> {
  const have = new Set((await listCloud(DIR)).map((x) => x.name));
  return ART.filter((f) => !have.has(f));
}

/** El zip de los diseños trae «p__lirios-t.webp»; el de la primera versión de la app, «img/p/lirios-t.webp». Son los mismos. */
export const artName = (path: string) => {
  const [dir, name] = path.split('/').slice(-2);
  return name === undefined ? dir : name.includes('__') ? name : `${dir}__${name}`;
};

/** Sube los diseños del .zip o las imágenes sueltas. Lo que no es de Card Studio no entra. */
export async function uploadArt(files: File[], step: (n: number, of: number) => void): Promise<number> {
  const known = new Set(ART);
  const found = new Map<string, () => Promise<Blob>>();
  for (const f of files) {
    if (isZip(f)) for (const x of await openZip(f, { mp4: 'video/mp4' })) { const n = artName(x.path); if (known.has(n)) found.set(n, x.get); }
    else if (known.has(f.name)) found.set(f.name, async () => f);
  }
  if (!found.size) throw new Error(`Escogiste ${files.length === 1 ? `«${files[0].name}»` : `${files.length} archivos`} y no trae los diseños de Card Studio. Escoge «disenos-tarjetas.zip».`);
  const list = [...found];
  await each(list, async ([name, get]) => upCloud(`${DIR}/${name}`, new Blob([await get()], { type: name.endsWith('.mp4') ? 'video/mp4' : 'image/webp' })), (n) => step(n, list.length));
  return list.length;
}

export type CardOrder = { news?: boolean; steps?: number; id: string; token: string; status: 'pending' | 'paid' | 'off' | 'erased'; title: string; email: string | null; amount_cents: number; currency: string; is_free: boolean; paid_at: string | null; emailed_at: string | null; created_at: string };
export type ShopState = { connected: boolean; live?: boolean; charges?: boolean; hook?: boolean };
export const cardLink = (o: CardOrder) => `${SHOP}ver/?t=${o.token}`;

const WHY: Record<string, string> = { session: 'Tu sesión venció. Entra otra vez.', email: 'El correo no salió. Copia el enlace y mándalo tú.', stripe: 'Stripe no respondió. Prueba otra vez en un momento.' };
export async function shopCall<T = { ok: boolean; to?: string }>(action: 'status' | 'resend' | 'off' | 'on' | 'erase', id?: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke('tarjetas', { body: { action, id } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const code = ctx instanceof Response ? ((await ctx.json().catch(() => ({}))) as { error?: string }).error ?? '' : '';
    throw new Error(WHY[code] ?? 'No se pudo conectar. Revisa tu internet y prueba otra vez.');
  }
  return data as T;
}

import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/** Cuentas de redes: las tuyas (sin marca) y las que se abren para una marca. Sin contraseñas. */
export type Account = { id: string; brand_id: string | null; platform: string; handle: string; display_name: string | null; bio: string | null; status: string; notes: string | null; brand: { name: string } | null };

export const PLATFORMS: readonly (readonly [string, string])[] = [['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['facebook', 'Facebook'], ['pinterest', 'Pinterest'], ['otra', 'Otra']];
export const ACCOUNT_STATUS: readonly (readonly [string, string])[] = [['planned', 'Por crear'], ['warming', 'Calentando'], ['active', 'Activa'], ['paused', 'En pausa'], ['closed', 'Cerrada']];
export const platformName = (p: string) => PLATFORMS.find(([k]) => k === p)?.[1] ?? p;

/** Acepta «@usuario», «usuario» o el enlace del perfil. */
export function cleanHandle(v: string): string {
  const t = v.trim();
  const m = t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:tiktok|instagram|youtube|facebook|pinterest)\.com\/@?([^/?#]+)/i);
  return (m ? m[1] : t).replace(/^@+/, '').replace(/\s+/g, '');
}

export function profileUrl(a: Pick<Account, 'platform' | 'handle'>): string {
  const h = encodeURIComponent(a.handle);
  const base: Record<string, string> = { tiktok: `https://www.tiktok.com/@${h}`, instagram: `https://www.instagram.com/${h}/`, youtube: `https://www.youtube.com/@${h}`, facebook: `https://www.facebook.com/${h}`, pinterest: `https://www.pinterest.com/${h}/` };
  return base[a.platform] ?? '';
}

export async function loadAccounts(): Promise<Account[]> {
  const { data, error } = await supabase.from('social_accounts').select('id,brand_id,platform,handle,display_name,bio,status,notes,brand:brands(name)').order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Account[];
}

/** Para pantallas donde la cuenta es un dato más: si no carga, lo demás sigue igual. */
export function useAccounts(): Account[] {
  const [list, setList] = useState<Account[]>([]);
  useEffect(() => {
    let on = true;
    loadAccounts().then((x) => on && setList(x)).catch(() => undefined);
    return () => { on = false; };
  }, []);
  return list;
}

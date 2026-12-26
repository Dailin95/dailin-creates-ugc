// Cobros con Stripe: todo pasa por la Edge Function "pay" (la llave nunca llega al navegador).
import { supabase } from './supabase';

export type PayStatus = { connected: boolean; live?: boolean; name?: string; charges?: boolean; hook?: boolean };
export type PayResult = { ok?: boolean; url?: string; to?: string; paid?: boolean | number };

export async function pay<T = PayResult>(action: 'status' | 'link' | 'send' | 'cancel' | 'sync' | 'thanks' | 'sample' | 'quote-send' | 'contract-send' | 'contract-link', id?: string, extra: Record<string, string> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('pay', { body: { action, id, ...extra } });
  if (error) {
    let msg = 'No se pudo conectar. Revisa tu internet e intenta otra vez.';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) msg = ((await ctx.json()) as { error?: string }).error ?? msg;
    } catch {
      /* sin detalle */
    }
    throw new Error(msg);
  }
  return data as T;
}

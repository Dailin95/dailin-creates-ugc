// Contratos en el Centro. Los textos y el llenado viven en la Edge Function para que la vista previa y lo firmado sean iguales.
import { clausesOf, CTYPE, type Clause, type ContractTemplates, type ContractType } from '../../../../supabase/functions/pay/contracts';
import type { Doc, DocData, Lang } from './docs';
import { supabase } from './supabase';

export * from '../../../../supabase/functions/pay/contracts';

export async function loadTemplates(): Promise<ContractTemplates> {
  const { data, error } = await supabase.from('settings').select('contract_templates').maybeSingle();
  if (error) throw new Error(error.message);
  return ((data as { contract_templates?: ContractTemplates } | null)?.contract_templates) ?? {};
}
/** Guarda una plantilla sin tocar las otras. null = volver al texto original. */
export async function saveTemplate(t: ContractType, lang: Lang, clauses: Clause[] | null): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return 'Sesión vencida';
  const all = await loadTemplates();
  const own = { ...(all[t] ?? {}) };
  if (clauses) own[lang] = clauses;
  else delete own[lang];
  const { error } = await supabase.from('settings').upsert({ owner_id: u.user.id, contract_templates: { ...all, [t]: own } }, { onConflict: 'owner_id' });
  return error?.message ?? null;
}
export const clausesFor = (doc: Doc, own: ContractTemplates): Clause[] => clausesOf(doc, own);
export const typeData = (t: ContractType): Partial<DocData> => ({ ...(CTYPE[t].defaults as Partial<DocData>), ctype: t });
export const contractUrl = (token: string) => `https://creates.thelaunchera.com/contrato/${token}`;

import { portfolioLink } from './share';
import { me, sign } from './yo';
// Guardar lo que decides en Ofertas: la oferta pegada, el borrador de respuesta y la campaña al aceptar.
import { supabase } from './supabase';
import { contactOf, langOf, readOffer, wholePay, type Offer } from './offer';

export type Opp = { id: string; title: string; source: string | null; url: string | null; status: string; deadline: string | null; offered_rate: number | null; currency: string; notes: string | null; offer: Offer | null; brand_id: string | null; created_at: string; brand: { name: string } | null };
export const OPP_COLS = 'id,title,source,url,status,deadline,offered_rate,currency,notes,offer,brand_id,created_at,brand:brands(name)';
export const nameOf = (o: Opp) => o.brand?.name || o.title;
/** El texto que se lee: el que pegaste, o las notas que ya tenía la oportunidad. */
export const textOf = (o: Opp) => o.offer?.text?.trim() || o.notes?.trim() || '';
export const contactFor = (o: Opp) => ({ ...contactOf(textOf(o)), ...o.offer?.contact });

export async function saveOffer(id: string, offer: Offer): Promise<void> {
  const { error } = await supabase.from('opportunities').update({ offer }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function addOffer(brand: string, text: string): Promise<string> {
  const { data: found, error: e1 } = await supabase.from('brands').select('id').ilike('name', brand.replace(/[%_\\]/g, '\\$&')).limit(1);
  if (e1) throw new Error(e1.message);
  let brand_id = (found?.[0] as { id: string } | undefined)?.id ?? null;
  if (!brand_id) {
    const { data, error } = await supabase.from('brands').insert({ name: brand, stage: 'prospect', notes: 'Agregada desde Ofertas.' }).select('id').single();
    if (error) throw new Error(error.message);
    brand_id = (data as { id: string }).id;
  }
  const pay = wholePay(readOffer(text));
  const { data, error } = await supabase.from('opportunities').insert({ title: `Oferta de ${brand}`, source: 'Oferta que me llegó', status: 'replied', brand_id, offered_rate: pay, currency: 'USD', offer: { text, contact: contactOf(text) } }).select('id').single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

/** Deja la respuesta como borrador en Correos. Nunca se envía sola. */
export async function draftReply(o: Opp, mail: { subject: string; greeting: string; body: string }, lang: 'es' | 'en'): Promise<string> {
  const { data: st } = await supabase.from('portfolio_settings').select('contact_email,socials').maybeSingle();
  const set = st as { contact_email: string | null; socials: { instagram?: string; tiktok?: string } | null } | null;
  let to = contactFor(o).email ?? null;
  if (!to && o.brand_id) {
    const { data } = await supabase.from('brand_contacts').select('email').eq('brand_id', o.brand_id).not('email', 'is', null).limit(1);
    to = (data?.[0] as { email: string } | undefined)?.email ?? null;
  }
  const site = portfolioLink();
  const { data, error } = await supabase.from('email_drafts').insert({
    status: 'draft', language: lang, brand_id: o.brand_id, brand_name: nameOf(o), to_email: to, from_name: me().brand, reply_to: set?.contact_email ?? null,
    subject: mail.subject, greeting: mail.greeting, body: mail.body, cta_text: '', signature: sign(),
    design: { heroWidth: 100, heroAlign: 'left', radius: 12, accent: '#33452F', bg: '#F9F7F2', portfolioUrl: site, instagram: set?.socials?.instagram ?? '', tiktok: set?.socials?.tiktok ?? '', showSocials: true, extras: [] }
  }).select('id').single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

/** Aceptar crea la campaña y un renglón por video. No escribe a la marca. */
export async function acceptOffer(o: Opp): Promise<void> {
  const { data: had, error: e0 } = await supabase.from('campaigns').select('id').eq('opportunity_id', o.id).limit(1);
  if (e0) throw new Error(e0.message);
  if (!had?.length) {
    const t = readOffer(textOf(o), o.offer?.fix);
    const { data, error } = await supabase.from('campaigns').insert({ brand_id: o.brand_id, opportunity_id: o.id, title: nameOf(o), status: 'planning', brief: textOf(o) || null, fee: wholePay(t) ?? o.offered_rate, currency: o.currency || 'USD', due_on: o.deadline }).select('id').single();
    if (error) throw new Error(error.message);
    const n = Math.min(60, t.videos?.value ?? 0);
    if (n) {
      const { error: e2 } = await supabase.from('deliverables').insert(Array.from({ length: n }, (_, i) => ({ campaign_id: (data as { id: string }).id, title: `Video ${i + 1}`, status: 'todo', due_on: o.deadline })));
      if (e2) throw new Error(e2.message);
    }
  }
  const { error } = await supabase.from('opportunities').update({ status: 'accepted' }).eq('id', o.id);
  if (error) throw new Error(error.message);
}
export const guessLang = (o: Opp): 'es' | 'en' => (o.offer?.text ? langOf(o.offer.text) : 'en');

import type { Account } from './accounts';
import { loadContacts } from './followup';
import { supabase } from './supabase';
import type { Brand, Cal, Camp, Deliv, Docu, Ficha, Inter, Mail, Money, Oferta, Paper, Person, Pieza, Script } from './ficha';

/** Todo lo de una marca en una sola lectura. Junta lo que ya existe; no guarda copias. */
export async function loadFicha(id: string): Promise<Ficha | null> {
  const b = await supabase.from('brands').select('id,name,category,website,stage,notes').eq('id', id).maybeSingle();
  if (b.error) throw new Error(b.error.message);
  if (!b.data) return null;
  const [o, c, i, m, p, k, a, t, d, y, seen] = await Promise.all([
    supabase.from('opportunities').select('id,title,source,url,status,offered_rate,currency,notes,offer,external_status').eq('brand_id', id).order('created_at', { ascending: false }),
    supabase.from('campaigns').select('id,title,status,brief,fee,currency,opportunity_id').eq('brand_id', id).order('created_at', { ascending: false }),
    supabase.from('interactions').select('id,kind,summary,happened_at,external_id,from_brand,seen').eq('brand_id', id).order('happened_at', { ascending: false }),
    supabase.from('email_drafts').select('id,subject,status,sent_at,updated_at').eq('brand_id', id).is('archived_at', null).order('updated_at', { ascending: false }),
    supabase.from('brand_contacts').select('id,full_name,role,email').eq('brand_id', id).order('created_at'),
    supabase.from('contracts').select('id,title,status,signed_on,usage_terms,external_status,review').eq('brand_id', id).order('created_at', { ascending: false }),
    supabase.from('social_accounts').select('id,brand_id,platform,handle,display_name,bio,status,notes,brand:brands(name)').eq('brand_id', id).order('created_at'),
    supabase.from('transactions').select('id,kind,amount,currency,status,description').eq('brand_id', id).order('occurred_on', { ascending: false }),
    supabase.from('documents').select('id,kind,number,status,total,currency,due_on,brand_id,opportunity_id,campaign_id').order('created_at', { ascending: false }),
    supabase.from('sideshift_sync').select('last_at,held').maybeSingle(),
    loadContacts()
  ]);
  const bad = [o, c, i, m, p, k, a, t, d].find((x) => x.error)?.error;
  if (bad) throw new Error(bad.message);
  const offers = (o.data ?? []) as Oferta[];
  const camps = (c.data ?? []) as Camp[];
  const ids = camps.map((x) => x.id);
  const [s, e, q, z] = ids.length
    ? await Promise.all([
        supabase.from('scripts').select('id,title,hook,language,campaign_id').in('campaign_id', ids).order('title'),
        supabase.from('deliverables').select('id,campaign_id,title,status,due_on').in('campaign_id', ids).order('created_at'),
        supabase.from('calendar_items').select('id,title,kind,starts_at,campaign_id').in('campaign_id', ids).eq('done', false).order('starts_at'),
        supabase.from('studio_pieces').select('id,title,hook,status,on_hold,script_id').in('campaign_id', ids).is('archived_at', null).order('title')
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  const bad2 = s.error ?? e.error ?? q.error ?? z.error;
  if (bad2) throw new Error(bad2.message);
  const mine = (x: { brand_id: string | null; opportunity_id: string | null; campaign_id: string | null }) => x.brand_id === id || offers.some((y) => y.id === x.opportunity_id) || ids.includes(x.campaign_id ?? '');
  return {
    brand: b.data as Brand, contact: seen.get(id), offers, camps,
    dels: (e.data ?? []) as Deliv[], scripts: (s.data ?? []) as Script[], pieces: (z.data ?? []) as Pieza[], cal: (q.data ?? []) as Cal[],
    inter: (i.data ?? []) as Inter[], mails: (m.data ?? []) as Mail[], people: (p.data ?? []) as Person[],
    papers: (k.data ?? []) as Paper[], docs: ((d.data ?? []) as (Docu & Parameters<typeof mine>[0])[]).filter(mine),
    sync: (y.data as Ficha['sync']) ?? null,
    money: (t.data ?? []) as Money[], accounts: (a.data ?? []) as unknown as Account[]
  };
}

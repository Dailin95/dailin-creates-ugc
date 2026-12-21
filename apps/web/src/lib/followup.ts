import { supabase } from './supabase';
import { localDay } from './record';

/** Seguimiento de marcas: cuándo toca volver a escribir. Solo prepara borradores; nunca envía. */
export type Contact = { last: string | null; due: string | null; count: number };
type Inter = { id: string; brand_id: string; kind: string; happened_at: string; follow_up_at: string | null };
type Sent = { brand_id: string | null; sent_at: string | null };
const WAIT_DAYS = 7;
const OPEN = ['contacted', 'negotiating'];

const parse = (d: string) => new Date(`${d}T12:00:00`);
/** Siguiente día hábil. Del 24 de diciembre al 1 de enero casi nadie contesta: pasa a enero. */
export function workday(d: Date): Date {
  const x = new Date(d);
  for (;;) {
    const md = (x.getMonth() + 1) * 100 + x.getDate();
    if (x.getDay() !== 0 && x.getDay() !== 6 && !(md >= 1224 || md === 101)) return x;
    x.setDate(x.getDate() + 1);
  }
}

export async function loadContacts(): Promise<Map<string, Contact>> {
  const [i, e] = await Promise.all([
    supabase.from('interactions').select('id,brand_id,kind,happened_at,follow_up_at').in('kind', ['email', 'dm', 'call', 'meeting']).order('happened_at', { ascending: false }),
    supabase.from('email_drafts').select('brand_id,sent_at').not('sent_at', 'is', null).not('brand_id', 'is', null)
  ]);
  if (i.error ?? e.error) throw new Error((i.error ?? e.error)?.message);
  const out = new Map<string, Contact>();
  const sent = (e.data ?? []) as Sent[];
  const inter = ((i.data ?? []) as Inter[]).sort((a, b) => b.happened_at.localeCompare(a.happened_at));
  for (const id of new Set([...inter.map((x) => x.brand_id), ...sent.map((x) => x.brand_id as string)])) {
    const mine = inter.filter((x) => x.brand_id === id);
    const mails = sent.filter((x) => x.brand_id === id).map((x) => x.sent_at as string);
    const lastI = mine[0];
    const last = [lastI?.happened_at, ...mails].filter((x): x is string => !!x).sort().pop() as string;
    // La fecha que Dailin eligió manda, salvo que haya un correo más nuevo.
    const own = lastI?.follow_up_at && last === lastI.happened_at ? localDay(new Date(lastI.follow_up_at)) : null;
    const d = new Date(last);
    d.setDate(d.getDate() + WAIT_DAYS);
    out.set(id, { last: localDay(new Date(last)), due: own ?? localDay(workday(d)), count: mine.length + mails.length });
  }
  return out;
}

export const isDue = (stage: string, c?: Contact): boolean => OPEN.includes(stage) && !!c?.due && c.due <= localDay();
export const isOpen = (stage: string): boolean => OPEN.includes(stage);
export const dayText = (d: string) => parse(d).toLocaleDateString('es', { day: 'numeric', month: 'short' });

export async function logContact(brandId: string): Promise<string | null> {
  const { error } = await supabase.from('interactions').insert({ brand_id: brandId, kind: 'email', summary: 'Seguimiento enviado', happened_at: new Date().toISOString() });
  return error?.message ?? null;
}

export async function setDue(brandId: string, day: string): Promise<string | null> {
  const { data, error } = await supabase.from('interactions').select('id').eq('brand_id', brandId).in('kind', ['email', 'dm', 'call', 'meeting']).order('happened_at', { ascending: false }).limit(1);
  if (error) return error.message;
  const id = (data?.[0] as { id: string } | undefined)?.id;
  if (!id) return 'Primero registra que le escribiste.';
  const r = await supabase.from('interactions').update({ follow_up_at: parse(day).toISOString() }).eq('id', id);
  return r.error?.message ?? null;
}

/** Deja listo un correo de seguimiento en Email Studio (o abre el que ya estaba sin enviar). */
export async function draftFollowUp(b: { id: string; name: string; notes: string | null }, last: string | null): Promise<{ id?: string; error?: string }> {
  const old = await supabase.from('email_drafts').select('id').eq('brand_id', b.id).in('status', ['draft', 'pending_review', 'approved']).like('subject', 'Following up%').limit(1);
  const had = (old.data?.[0] as { id: string } | undefined)?.id;
  if (had) return { id: had };
  const [c, st] = await Promise.all([
    supabase.from('brand_contacts').select('email').eq('brand_id', b.id).not('email', 'is', null).limit(1),
    supabase.from('portfolio_settings').select('contact_email,socials').maybeSingle()
  ]);
  const set = st.data as { contact_email: string | null; socials: { instagram?: string; tiktok?: string } | null } | null;
  const idea = /^Idea:\s*(.+)$/im.exec(b.notes ?? '')?.[1]?.trim();
  const when = last ? ` on ${parse(last).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : '';
  const site = `${window.location.origin}${import.meta.env.BASE_URL}`;
  const body = [
    `I wanted to follow up on the note I sent${when}${idea ? ` about an idea for you, “${idea}”` : ' about working together'}. I know inboxes fill up fast, so I'm bringing it back to the top in case it's useful.`,
    `If you're open to paid UGC collaborations, I'd be happy to send a short outline. You can see my portfolio of creative concepts here: ${site}`,
    'If someone else on your team handles creator partnerships, could you point me to them?',
    'Thank you for your time!'
  ].join('\n\n');
  const { data, error } = await supabase
    .from('email_drafts')
    .insert({
      status: 'draft', language: 'en', brand_id: b.id, brand_name: b.name, to_email: (c.data?.[0] as { email: string } | undefined)?.email ?? null,
      from_name: 'Dailin Creates UGC', reply_to: set?.contact_email ?? null,
      subject: `Following up: ${idea ?? `UGC for ${b.name}`}`, greeting: `Hi ${b.name} team,`, body, cta_text: '', signature: 'Dailin\nDailin Creates UGC',
      design: { heroWidth: 100, heroAlign: 'left', radius: 12, accent: '#33452F', bg: '#F9F7F2', portfolioUrl: site, instagram: set?.socials?.instagram ?? '', tiktok: set?.socials?.tiktok ?? '', showSocials: true, extras: [] }
    })
    .select('id')
    .single();
  return error ? { error: error.message } : { id: (data as { id: string }).id };
}

import { dayText, isDue, isOpen, localDay, type Contact } from './followday';
import type { Account } from './accounts';
import type { Offer } from './offer';
import type { Review } from './review';

/** La ficha de una marca: sus datos y lo que toca ahora. Leerla está en fichastore.ts. */
export const STAGES = [['prospect', 'Prospecto'], ['contacted', 'Contactada'], ['negotiating', 'Negociando'], ['active', 'Activa'], ['paused', 'En pausa'], ['closed', 'Cerrada']] as const;

export type Brand = { id: string; name: string; category: string | null; website: string | null; stage: string; notes: string | null };
export type Oferta = { id: string; title: string; source: string | null; url: string | null; status: string; offered_rate: number | null; currency: string; notes?: string | null; offer?: Offer | null; external_status?: string | null };
export type Camp = { opportunity_id?: string | null; id: string; title: string; status: string; brief: string | null; fee: number | null; currency: string };
export type Deliv = { id: string; campaign_id: string; title: string; status: string; due_on: string | null };
export type Script = { id: string; title: string; hook: string | null; language: string; campaign_id: string };
export type Pieza = { id: string; title: string; hook: string | null; status: string; on_hold: boolean; script_id: string | null };
export type Cal = { id: string; title: string; kind: string; starts_at: string; campaign_id: string | null };
export type Inter = { id: string; kind: string; summary: string; happened_at: string; external_id?: string | null; from_brand?: boolean; seen?: boolean };
export type Mail = { id: string; subject: string | null; status: string; sent_at: string | null; updated_at: string };
export type Person = { id: string; full_name: string | null; role: string | null; email: string | null };
export type Paper = { id: string; title: string; status: string; signed_on: string | null; usage_terms: string | null; external_status?: string | null; review?: Review | null };
export type Docu = { id: string; kind: string; number: string; status: string; total: number | null; currency: string; due_on: string | null };
export type Money = { id: string; kind: string; amount: number; currency: string; status: string; description: string | null };
export type Ficha = { brand: Brand; contact?: Contact; offers: Oferta[]; camps: Camp[]; dels: Deliv[]; scripts: Script[]; pieces: Pieza[]; cal: Cal[]; inter: Inter[]; mails: Mail[]; people: Person[]; papers: Paper[]; docs: Docu[]; money: Money[]; accounts: Account[]; sync?: { last_at: string; held: string | null } | null };

/** El enlace de SideShift de una oferta, si la marca llegó por ahí. */
export const sideshift = (offers: Pick<Oferta, 'url'>[]): string | null => offers.find((o) => /^https:\/\/([a-z0-9-]+\.)*sideshift\.app\//i.test(o.url ?? ''))?.url ?? null;

export const TABS = [['posts', 'Posts'], ['oferta', 'Oferta'], ['chat', 'Mensajes'], ['pagos', 'Pagos'], ['notas', 'Notas']] as const;
export type Tab = (typeof TABS)[number][0];
/** La pestaña que abre sola: la de lo que toca ahora. */
export const firstTab = (f: Ficha, next: Next): Tab => (next.act === 'seen' ? 'chat' : next.act === 'yes' ? 'oferta' : f.pieces.length || f.scripts.length || f.cal.length ? 'posts' : f.offers.length || f.camps.length ? 'oferta' : 'chat');

/** La marca todavía no te acepta en esta campaña. Es la misma regla que `campaign_waiting` en la base de datos. */
export const isWaiting = (c: Pick<Camp, 'status' | 'opportunity_id'>, offers: Pick<Oferta, 'id' | 'status'>[]) => c.status === 'planning' && !offers.some((o) => o.id === c.opportunity_id && o.status === 'accepted');

export type Next = { title: string; why: string; act?: 'mail' | 'first' | 'sideshift' | 'seen' | 'yes'; cta?: string; to?: string };
const when = (at: string) => new Date(at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
/** El principio de un mensaje, en una línea. */
export const short = (t: string, n = 140) => { const x = t.replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n).trimEnd()}…` : x; };
/** Lo que toca ahora con esta marca: una sola cosa, la más urgente. */
export function nextOf(f: Ficha, today = localDay()): Next {
  const { brand: b, contact: c } = f;
  // Un mensaje sin ver manda siempre, aunque la marca esté cerrada.
  const msg = f.inter.find((x) => x.from_brand && x.seen === false);
  if (msg) return { title: 'Te escribieron por SideShift', why: short(msg.summary), act: 'seen' };
  const yes = f.offers.find((o) => o.external_status === 'Accepted' && ['found', 'applied', 'replied'].includes(o.status));
  if (yes) return { title: '¡Te aceptaron!', why: yes.title, act: 'yes' };
  if (b.stage === 'closed') return { title: 'Esta marca está cerrada', why: 'No tienes nada pendiente con ella.' };
  if (b.stage === 'paused') return { title: 'Está en pausa', why: 'Cuando quieras retomarla, cámbiale la etapa.' };
  const paper = f.papers.find((p) => p.review && !p.review.signed && p.status === 'sent');
  if (paper) return { title: 'Revisa el contrato antes de firmar', why: paper.title, cta: 'Ver la revisión', to: '?t=pagos' };
  const said = f.offers.find((o) => o.status === 'replied');
  if (said) return { title: 'Te contestaron. Te toca a ti', why: said.title, cta: 'Ver la oferta', to: `/centro/ofertas?o=${said.id}` };
  const cal = (x: Cal) => ({ title: x.title, cta: 'Ver en el calendario', to: `/centro/calendario?d=${localDay(new Date(x.starts_at))}&e=${x.id}` });
  const now = f.cal.filter((x) => localDay(new Date(x.starts_at)) === today)[0];
  if (now) return { ...cal(now), why: 'Es para hoy.' };
  if (isDue(b.stage, c, today)) return sideshift(f.offers)
    ? { title: 'Mira si ya contestaron', why: 'Llegó por SideShift: la respuesta sale en su chat.', act: 'sideshift' }
    : { title: 'Toca escribirle otra vez', why: `Último contacto: ${dayText(c?.last as string)}. El correo te lo dejo preparado y tú lo apruebas.`, act: 'mail' };
  const mail = f.mails.find((m) => ['draft', 'pending_review', 'approved'].includes(m.status));
  if (mail) return { title: 'Tienes un correo sin enviar', why: mail.subject || 'Sin asunto', cta: 'Abrir el correo', to: `/centro/email?d=${mail.id}` };
  const bill = f.docs.find((d) => d.kind === 'invoice' && d.status === 'sent');
  if (bill) return { title: 'Te falta cobrar una factura', why: `Factura ${bill.number}`, cta: 'Ver cobros', to: '/centro/cobros' };
  const late = f.cal.filter((x) => localDay(new Date(x.starts_at)) < today).pop();
  if (late) return { ...cal(late), why: `Se quedó sin marcar desde el ${when(late.starts_at)}.` };
  if (f.cal[0]) return { ...cal(f.cal[0]), why: `Es para el ${when(f.cal[0].starts_at)}.` };
  if (isOpen(b.stage) && c?.due) return { title: 'Esperando su respuesta', why: `Te aviso el ${dayText(c.due)} si no contestan.` };
  if (isOpen(b.stage) && c?.auto) return { title: 'Esperando su respuesta', why: 'Reviso SideShift dos veces al día y te aviso si contestan.' };
  if (b.stage === 'active') return { title: 'Todo al día', why: 'No tienes nada pendiente con esta marca.' };
  return { title: 'Escríbele por primera vez', why: 'Todavía no hay ningún contacto anotado.', act: 'first' };
}

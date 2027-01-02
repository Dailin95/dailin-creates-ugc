import { short } from './ficha';
import { editScript, postUrl } from './post';
import { supabase } from './supabase';
import { listPacks } from './paquete';
import { isDue, loadContacts } from './followup';
import { isReady, loadTakes, localDay, pickFor, type Take } from './record';

/** «Haz esto ahora»: reglas simples sobre los datos reales. Sin IA y sin costo. */
export type Done = { table: 'studio_pieces'; id: string; to: 'edit' | 'ready' | 'published'; from: string; title: string } | { table: 'plan_items' | 'calendar_items'; id: string; title: string };
export type Step = { key: string; score: number; minutes: number; verb: string; title: string; why: string; cta: string; to: string; done?: Done; doneLabel?: string };

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

export async function loadSteps(): Promise<{ steps: Step[]; takes: Take[] }> {
  const today = localDay();
  const soon = new Date();
  soon.setDate(soon.getDate() + 2);
  const [takes, inq, opp, pk, pcs, ai, clips, plan, notes, res, brands, seen, posts, cal, msgs, oks] = await Promise.all([
    loadTakes(),
    supabase.from('inquiries').select('id,name,brand').eq('status', 'nueva').order('created_at'),
    supabase.from('opportunities').select('id,title,status,deadline').in('status', ['found', 'applied', 'replied']),
    supabase.from('agent_packages').select('id,title').eq('status', 'review'),
    supabase.from('studio_pieces').select('id,title,status,series_id').in('status', ['edit', 'ready', 'published']).is('archived_at', null),
    supabase.from('studio_series').select('id').eq('kind', 'ai_series'),
    supabase.from('media_assets').select('notes,project_name').like('notes', 'Guion: %'),
    supabase.from('plan_items').select('id,title').eq('kind', 'aplicar').eq('done', false).eq('day', today),
    supabase.from('brand_notes').select('id', { count: 'exact', head: true }),
    supabase.from('video_results').select('id', { count: 'exact', head: true }),
    supabase.from('brands').select('id,name,stage').in('stage', ['contacted', 'negotiating']),
    loadContacts(),
    supabase.from('calendar_items').select('piece_id,starts_at').eq('kind', 'post').eq('done', false).not('piece_id', 'is', null),
    supabase.from('calendar_items').select('id,title,kind,starts_at').is('piece_id', null).eq('done', false).gte('starts_at', new Date(`${today}T00:00:00`).toISOString()).lte('starts_at', new Date(`${today}T23:59:59`).toISOString()).order('starts_at'),
    supabase.from('interactions').select('id,brand_id,summary,brand:brands(name)').eq('seen', false).eq('from_brand', true).order('happened_at', { ascending: false }),
    supabase.from('opportunities').select('id,title,brand_id').eq('external_status', 'Accepted').in('status', ['found', 'applied', 'replied'])
  ]);
  const bad = inq.error ?? opp.error ?? pk.error ?? pcs.error ?? ai.error ?? clips.error ?? plan.error ?? notes.error ?? res.error ?? brands.error ?? posts.error ?? cal.error ?? msgs.error ?? oks.error;
  if (bad) throw new Error(bad.message);
  const out: Step[] = [];
  const aiIds = new Set((ai.data ?? []).map((x: { id: string }) => x.id));

  // Lo que agendaste para hoy va primero: así Inicio no te pide una cosa y tu calendario otra.
  const DO: Record<string, [string, number, string, string]> = {
    shoot: ['Graba', 20, 'Abrir teleprompter', '/centro/teleprompter'],
    edit: ['Edita', 40, 'Abrir Montaje', '/centro/montaje'],
    post: ['Publica', 10, 'Ver mis videos', '/centro/terminados']
  };
  ((cal.data ?? []) as { id: string; title: string; kind: string; starts_at: string }[]).forEach((c, i) => {
    const [verb, minutes, cta, to] = DO[c.kind] ?? ['Hoy', 10, 'Abrir calendario', '/centro/calendario'];
    const at = new Date(c.starts_at).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true });
    out.push({ key: `cal-${c.id}`, score: 98 - i / 100, minutes, verb, title: c.title.replace(/^(Grabar|Editar|Publicar|Grabación):\s*/i, ''), why: `En tu calendario de hoy · ${at}`, cta, to, done: { table: 'calendar_items', id: c.id, title: c.title }, doneLabel: c.kind === 'shoot' ? 'Ya lo grabé' : 'Ya lo hice' });
  });

  for (const q of (inq.data ?? []) as { id: string; name: string; brand: string | null }[])
    out.push({ key: `inq-${q.id}`, score: 100, minutes: 10, verb: 'Responde', title: `La solicitud de ${q.brand || q.name}`, why: 'Te escribieron desde tu portafolio. Contestar pronto ayuda.', cta: 'Abrir solicitud', to: '/centro/solicitudes' });

  // Lo que llegó por SideShift: un aviso por marca.
  const told = new Set<string>();
  for (const x of (oks.data ?? []) as { id: string; title: string; brand_id: string | null }[])
    out.push({ key: `ss-ok-${x.id}`, score: 101, minutes: 10, verb: 'Te aceptaron', title: x.title, why: 'La marca dijo que sí en SideShift.', cta: 'Abrir la marca', to: x.brand_id ? `/centro/marcas/${x.brand_id}?t=oferta` : `/centro/ofertas?o=${x.id}` });
  for (const x of (msgs.data ?? []) as unknown as { id: string; brand_id: string; summary: string; brand: { name: string } | null }[]) {
    if (told.has(x.brand_id)) continue;
    told.add(x.brand_id);
    out.push({ key: `ss-${x.id}`, score: 99, minutes: 10, verb: 'Contesta', title: x.brand?.name ?? 'Una marca', why: short(x.summary, 90), cta: 'Leer el mensaje', to: `/centro/marcas/${x.brand_id}?t=chat` });
  }

  for (const o of (opp.data ?? []) as { id: string; title: string; status: string; deadline: string | null }[]) {
    if (o.status === 'replied') out.push({ key: `opp-${o.id}`, score: 95, minutes: 10, verb: 'Contesta', title: o.title, why: 'Ya te respondieron. Te toca a ti.', cta: 'Ver la oferta', to: `/centro/ofertas?o=${o.id}` });
    else if (o.status === 'found' && o.deadline && o.deadline >= today && o.deadline <= localDay(soon))
      out.push({ key: `opp-${o.id}`, score: 90, minutes: 20, verb: 'Aplica', title: o.title, why: o.deadline === today ? 'Cierra hoy.' : 'Cierra en menos de 3 días.', cta: 'Abrir oportunidad', to: `/centro/ofertas?o=${o.id}` });
  }

  const due = ((brands.data ?? []) as { id: string; name: string; stage: string }[]).filter((b) => isDue(b.stage, seen.get(b.id)));
  if (due.length)
    out.push({ key: `brands-${due.length}`, score: 85, minutes: due.length > 2 ? 20 : 10, verb: 'Revisa', title: due.length === 1 ? due[0].name : `${due.length} marcas`, why: 'Ya pasó el tiempo de espera. Mira si contestaron o escríbeles otra vez.', cta: due.length === 1 ? 'Abrir marca' : 'Ver marcas', to: due.length === 1 ? `/centro/marcas/${due[0].id}` : '/centro/marcas?ver=toca' });

  const pieces = (pcs.data ?? []) as { id: string; title: string; status: string; series_id: string | null }[];
  const clipRows = (clips.data ?? []) as { notes: string; project_name: string | null }[];
  const editing = pieces.filter((p) => p.status === 'edit' && !(p.series_id && aiIds.has(p.series_id)));
  const published = pieces.filter((p) => p.status === 'published').length;
  const postDay = new Map(((posts.data ?? []) as { piece_id: string; starts_at: string }[]).map((x) => [x.piece_id, localDay(new Date(x.starts_at))]));
  for (const p of pieces.filter((x) => x.status === 'ready')) {
    // Con fecha en el plan, se avisa ese día y no antes.
    const on = postDay.get(p.id);
    if (on && on > today) continue;
    const isAi = Boolean(p.series_id && aiIds.has(p.series_id));
    out.push({ key: `pub-${p.id}`, score: on ? 92 : 80, minutes: 10, verb: 'Publica', title: p.title, why: on === today ? 'Toca publicarla hoy.' : on ? 'Se quedó pendiente en tu plan.' : 'Está en Listas: solo falta subirla.', cta: on ? 'Abrir en el plan' : 'Ver la pieza', to: on ? '/centro/plan' : isAi ? '/centro/series-ia' : '/centro/publicaciones', done: { table: 'studio_pieces', id: p.id, to: 'published', from: 'ready', title: p.title }, doneLabel: 'Ya la publiqué' });
  }
  for (const p of editing) {
    const clip = clipRows.find((c) => c.notes === `Guion: ${p.title}`);
    out.push({ key: `edit-${p.id}`, score: editing.length > 3 ? 79 : 75, minutes: 40, verb: 'Edita', title: p.title, why: editing.length > 3 ? `Tienes ${editing.length} videos grabados sin editar.` : 'Ya está grabado.', cta: 'Abrir en Montaje', to: clip?.project_name ? `/centro/montaje?p=${encodeURIComponent(clip.project_name)}` : '/centro/montaje', done: { table: 'studio_pieces', id: p.id, to: 'ready', from: 'edit', title: p.title }, doneLabel: 'Ya lo edité' });
  }

  const ready = takes.filter(isReady);
  ready.forEach((t, i) => {
    const planned = t.day !== null && t.day <= today;
    out.push({ key: `rec-${t.id}`, score: (planned ? 74 : 70) - i / 100, minutes: t.minutes, verb: 'Graba', title: t.title, why: planned ? (t.day === today ? 'Está en tu plan de hoy y ya tiene guion.' : 'Se quedó pendiente en tu plan y ya tiene guion.') : `El guion está listo. ${published === 0 ? 'Será de tus primeros videos.' : `Llevas ${plural(published, 'publicado', 'publicados')}.`}`, cta: 'Empezar a grabar', to: `/centro/sesion?ids=${t.id}`, done: { table: 'studio_pieces', id: t.id, to: 'edit', from: t.status, title: t.title }, doneLabel: 'Ya lo grabé' });
  });
  if (ready.length > 1) {
    const same = ready.filter((t) => t.tipo === ready[0].tipo);
    const pick = pickFor(same, 60);
    if (pick.length > 1)
      out.push({ key: 'session', score: 78, minutes: Math.min(60, pick.reduce((a, t) => a + t.minutes, 0)), verb: 'Graba', title: `${pick.length} videos seguidos`, why: `Misma ropa y mismo lugar. Tienes ${ready.length} guiones listos.`, cta: 'Preparar la sesión', to: '/centro/sesion?t=60' });
  }
  // Paquetes nuevos: si la lista no carga, lo demás de Inicio sigue igual.
  for (const x of (await Promise.race([listPacks().catch(() => []), new Promise<never[]>((r) => setTimeout(() => r([]), 5000))])).filter((r) => r.status !== 'published')) {
    if (x.fresh) out.push({ key: `pack-${x.id}`, score: 83, minutes: 10, verb: 'Revisa', title: `El post y el carrusel de ${x.title}`, why: 'Ya están hechos. Apruébalos o pide un cambio.', cta: 'Verlos', to: `/centro/reutilizar?p=${x.id}` });
    else if (x.state === 'guion') out.push({ key: `said-${x.id}`, score: 76, minutes: 10, verb: 'Escribe lo que dices en', title: x.title, why: 'Con eso se crean solos su post y su carrusel.', cta: 'Escribirlo', to: `/centro/reutilizar?p=${x.id}` });
  }
  const pkgs = pk.data ?? [];
  if (pkgs.length) out.push({ key: `team-${pkgs.length}`, score: 60, minutes: 10, verb: 'Aprueba', title: plural(pkgs.length, 'trabajo de tu equipo', 'trabajos de tu equipo'), why: 'No avanzan hasta que los apruebes.', cta: 'Revisar', to: '/centro/equipo' });
  for (const t of takes.filter((x) => x.slots.length > 0).slice(0, 3))
    out.push({ key: `slot-${t.id}`, score: 50, minutes: 10, verb: 'Completa', title: t.title, why: `Al guion le falta ${t.slots.slice(0, 3).join(', ')}.`, cta: 'Editar guion', to: t.script ? editScript(t.script.id) : '/centro/guiones' });
  for (const a of (plan.data ?? []) as { id: string; title: string }[])
    out.push({ key: `plan-${a.id}`, score: 45, minutes: 20, verb: 'Hoy', title: a.title, why: 'Está en tu plan de hoy.', cta: 'Ver el plan', to: '/centro/plan', done: { table: 'plan_items', id: a.id, title: a.title }, doneLabel: 'Hecho' });
  if ((notes.count ?? 0) === 0) out.push({ key: 'marca', score: 42, minutes: 10, verb: 'Escribe', title: '5 cosas tuyas en Mi cerebro', why: 'Tu equipo escribe sin conocerte. Una historia, una meta, una frase, un gusto y un límite.', cta: 'Abrir Mi cerebro', to: '/centro/mi-marca' });
  for (const t of takes.filter((x) => !x.script).slice(0, 3))
    out.push({ key: `write-${t.id}`, score: 40, minutes: 20, verb: 'Escribe el guion de', title: t.title, why: 'Está para grabar, pero no tiene guion.', cta: 'Escribirlo', to: postUrl(t.id) });
  if (published > (res.count ?? 0)) out.push({ key: 'results', score: 35, minutes: 10, verb: 'Anota', title: 'Los números de lo que publicaste', why: 'Con 4 videos anotados, tu equipo empieza a usar lo que funciona.', cta: 'Abrir Resultados', to: '/centro/resultados' });

  return { steps: out.sort((a, b) => b.score - a.score), takes };
}

/** La ficha de un post: qué toca ahora con él. Leerlo está en poststore.ts. */
export type Stage = 'idea' | 'script' | 'shoot' | 'edit' | 'ready' | 'published';
export const STAGES: readonly (readonly [Stage, string])[] = [['idea', 'Idea'], ['script', 'Guion'], ['shoot', 'Grabación'], ['edit', 'Edición'], ['ready', 'Listo'], ['published', 'Publicado']];

export type Post = { id: string; title: string; hook: string | null; story: string | null; script: string | null; notes: string | null; format: string | null; platform: string | null; duration: string | null; status: Stage; project_name: string | null; final_asset_id: string | null; script_id: string | null; campaign_id: string | null; on_hold: boolean; archived_at: string | null; series: { name: string; kind: string } | null; campaign: { id: string; title: string; brand_id: string | null; brief: string | null } | null };
export type Guion = { id: string; title: string; hook: string | null; body: string; cta: string | null; language: string | null };
export type Fecha = { id: string; title: string; kind: string; starts_at: string; done: boolean; cover_path: string | null; video_url: string | null; caption: string | null };
export type Video = { id: string; filename: string | null; drive_web_link: string | null; thumbnail: string | null };
export type FichaPost = { post: Post; guion: Guion | null; fechas: Fecha[]; clips: Video[]; final: Video | null };

/** Abre el editor de ese guion, no la lista. */
export const editScript = (id: string) => `/centro/guiones?g=${id}&editar=1`;
export const postUrl = (id: string) => `/centro/post/${id}`;
/** Un post de una imagen o un carrusel se diseña: no lleva guion ni se graba. */
export const isDesign = (format: string | null) => /single post|carrusel|carousel/i.test(format ?? '');

export type Go = { label: string; to?: string; act?: 'write' | 'fit' | Stage };
export type NextPost = { title: string; why: string; main?: Go; also?: Go };
const nice = (at: string) => new Date(at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

/** Una sola cosa: el siguiente paso de este post. `slots` son los espacios [ASÍ] que le faltan al guion. */
export function nextPost(f: FichaPost, slots: string[]): NextPost {
  const { post: p, guion: g } = f;
  const at = (k: string) => f.fechas.find((x) => x.kind === k && !x.done)?.starts_at;
  if (p.on_hold) return { title: 'Esperando a la marca', why: 'No se graba ni lleva fecha hasta que te acepten. Después ajustamos el guion a lo que te pidan.', main: p.campaign?.brand_id ? { label: 'Abrir la marca', to: `/centro/marcas/${p.campaign.brand_id}` } : undefined };
  if (p.archived_at) return { title: 'Está en tu archivo', why: 'Para volver a usarlo, recupéralo desde ahí.', main: { label: 'Ir al Archivo', to: '/centro/archivo' } };
  if (p.status === 'published') return { title: 'Ya está publicado', why: 'Anota sus números para saber qué te funciona.', main: { label: 'Anotar resultados', to: '/centro/resultados' } };
  if (p.status === 'ready') return { title: 'Solo falta publicarlo', why: at('post') ? `Te toca el ${nice(at('post') as string)}.` : 'Todavía no tiene fecha.', main: f.fechas.find((x) => x.kind === 'post' && !x.done) ? { label: 'Abrir para publicar', act: undefined } : undefined, also: { label: 'Ya lo publiqué', act: 'published' } };
  if (p.status === 'edit') return { title: 'Ya está grabado: toca editarlo', why: at('edit') ? `En tu plan: ${nice(at('edit') as string)}.` : 'Ábrelo en Montaje.', main: { label: 'Editar el video', to: p.project_name ? `/centro/montaje?p=${encodeURIComponent(p.project_name)}` : '/centro/montaje' }, also: { label: 'Ya lo edité', act: 'ready' } };
  if (isDesign(p.format)) return { title: 'Toca hacer el diseño', why: 'Es una imagen o un carrusel: no hay que grabar.', main: { label: 'Hacer el diseño', to: `/centro/publicaciones?p=${p.id}` }, also: { label: 'Ya lo hice', act: 'ready' } };
  if (!g) return { title: 'Escribe su guion', why: 'Este post todavía no tiene guion.', main: { label: 'Escribir el guion', act: 'write' } };
  if (p.campaign_id && p.status === 'idea') return { title: 'Ajusta el guion a lo que pide la marca', why: 'Es un borrador. Compáralo con el brief antes de grabar.', main: { label: 'Editar guion', to: editScript(g.id) }, also: { label: 'Ya está ajustado', act: 'fit' } };
  if (slots.length) return { title: 'Al guion le falta algo', why: `Llena ${slots.slice(0, 3).join(', ')} antes de grabar.`, main: { label: 'Editar guion', to: editScript(g.id) } };
  if (p.status === 'idea') return { title: 'El guion ya está: ponle fecha', why: 'Al aprobarlo pasa a tu próximo día de grabar.', main: { label: 'Aprobar y poner fecha', act: 'fit' } };
  return { title: 'Toca grabarlo', why: at('shoot') ? `En tu plan: ${nice(at('shoot') as string)}.` : 'El guion está listo.', main: { label: 'Grabar con teleprompter', to: `/centro/teleprompter?s=${g.id}&rec=1` }, also: { label: 'Ya lo grabé', act: 'edit' } };
}

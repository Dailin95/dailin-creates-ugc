/** La edición completa de un montaje (tomas, cortes, textos, estilo). Se guarda sola y se abre tal como quedó. */
import { supabase } from './supabase';
import type { Seg } from './segments';
import type { SubStyle } from './substyle';
import type { Brand } from './design';
import type { FxMode } from './motion';
import type { Layout } from './layouts';
import type { Texture, Transition } from './vmotion';
import type { VideoType } from './recipes';
import type { Transcript } from './transcribe';
import type { ScriptLine } from './prompter';
import type { El, MediaRef } from './elements';
import type { SfxCfg } from './sfx';

export type Edit = {
  project: string;
  items: { asset_id: string; segments: Seg[]; bestT?: number }[];
  headline?: string;
  style?: SubStyle;
  fmtId?: string;
  fit?: 'cover' | 'contain';
  fx?: FxMode;
  layout?: Layout;
  trans?: Transition;
  tex?: Texture;
  withOutro?: boolean;
  /** Luz y color automáticos en cada toma. */
  grade?: boolean;
  clipVol?: number;
  /** Ritmo de los subtítulos (segundos por grupo de palabras). */
  pace?: number;
  brand?: Brand;
  headLook?: 'look' | 'classic';
  /** El titular se queda todo el video. */
  headHold?: boolean;
  vtype?: VideoType | null;
  hooks?: string[];
  /** Tu voz encima, guardada en Drive para abrirla en cualquier dispositivo. */
  /** Hay una voz grabada en este dispositivo que aún no se exportó. */
  localVoice?: boolean;
  /** Guion para grabar tu voz con el teleprompter. */
  script?: ScriptLine[] | null;
  talk?: number;
  /** Pantallas, tarjetas y stickers encima. */
  els?: El[];
  music?: { media: MediaRef; vol: number } | null;
  /** Efectos de sonido: lo que cambió ella, la parte emocional y lo que se bajó por tapar la voz. */
  sfx?: SfxCfg;
  /** Qué pasa en cada frase, para el pedido a Claude. */
  does?: Record<string, string>;
  /** Duración de cada toma del video de inspiración (solo los tiempos). */
  ref?: number[] | null;
  voice?: { drive: string; type: string; transcript: Transcript | null } | null;
};
export type Final = { id: string; title: string | null; filename: string | null; project_name: string | null; duration_seconds: number | null; size_bytes: number | null; width: number | null; height: number | null; drive_file_id: string | null; drive_web_link: string | null; thumbnail: string | null; created_at: string; archived_at: string | null };
export const FINAL_COLS = 'id,title,filename,project_name,duration_seconds,size_bytes,width,height,drive_file_id,drive_web_link,thumbnail,created_at,archived_at';

const subs = (e: Edit) => e.items.flatMap((i) => i.segments).filter((s) => s.keep && s.text.trim()).map((s) => ({ text: s.text }));

/** Edición de un video terminado, o null si se hizo antes de que se guardaran. */
export async function editOfFinal(finalId: string): Promise<Edit | null> {
  const { data, error } = await supabase.from('video_projects').select('timeline').eq('export_asset_id', finalId).order('updated_at', { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return ((data?.[0] as { timeline: Edit } | undefined)?.timeline) ?? null;
}

/** Ids de los videos terminados que ya tienen su edición guardada. */
export async function finalsWithEdit(): Promise<Set<string>> {
  const { data } = await supabase.from('video_projects').select('export_asset_id').not('export_asset_id', 'is', null);
  return new Set(((data ?? []) as { export_asset_id: string }[]).map((x) => x.export_asset_id));
}

/** Lo último que dejaste a medias en un proyecto. */
export async function draftOf(project: string): Promise<{ edit: Edit; at: string } | null> {
  const { data } = await supabase.from('video_projects').select('timeline,updated_at').eq('timeline->>montage', 'true').eq('timeline->>project', project).order('updated_at', { ascending: false }).limit(1);
  const r = data?.[0] as { timeline: Edit; updated_at: string } | undefined;
  return r?.timeline?.items?.length ? { edit: r.timeline, at: r.updated_at } : null;
}

// Una guardada a la vez: así dos cambios seguidos no crean dos filas.
let chain: Promise<unknown> = Promise.resolve();
/** Guarda la edición: en su video terminado (`finalId`) o como borrador de su proyecto. */
export function saveEdit(edit: Edit, finalId: string | null): Promise<void> {
  const job = chain.then(async () => {
    const find = supabase.from('video_projects').select('id');
    const { data, error: e0 } = await (finalId ? find.eq('export_asset_id', finalId) : find.eq('timeline->>montage', 'true').eq('timeline->>project', edit.project)).order('updated_at', { ascending: false }).limit(1);
    if (e0) throw new Error(e0.message);
    const row = {
      title: `${finalId ? 'Video' : 'Montaje'} ${edit.project}`,
      kind: 'edit',
      status: finalId ? 'exported' : 'editing',
      export_asset_id: finalId,
      timeline: finalId ? edit : { ...edit, montage: true },
      subtitles: subs(edit),
      updated_at: new Date().toISOString()
    };
    const id = (data?.[0] as { id: string } | undefined)?.id;
    const { error } = id ? await supabase.from('video_projects').update(row).eq('id', id) : await supabase.from('video_projects').insert(row);
    if (error) throw new Error(error.message);
  });
  chain = job.catch(() => undefined);
  return job;
}

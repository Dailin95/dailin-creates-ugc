import { supabase } from './supabase';
import type { Fecha, FichaPost, Guion, Post, Video } from './post';

/** Todo lo de un post en una lectura: su guion, sus fechas, sus videos y su campaña. */
export async function loadPost(id: string): Promise<FichaPost | null> {
  const p = await supabase.from('studio_pieces').select('id,title,hook,story,script,notes,format,platform,duration,status,project_name,final_asset_id,script_id,campaign_id,on_hold,archived_at,series:studio_series(name,kind),campaign:campaigns(id,title,brand_id,brief)').eq('id', id).maybeSingle();
  if (p.error) throw new Error(p.error.message);
  if (!p.data) return null;
  const post = p.data as unknown as Post;
  const none = Promise.resolve({ data: null, error: null });
  const [g, c, v, fin] = await Promise.all([
    post.script_id ? supabase.from('scripts').select('id,title,hook,body,cta,language').eq('id', post.script_id).maybeSingle() : none,
    supabase.from('calendar_items').select('id,title,kind,starts_at,done,cover_path,video_url,caption').eq('piece_id', id).order('starts_at'),
    supabase.from('media_assets').select('id,filename,drive_web_link,thumbnail').eq('notes', `Guion: ${post.title}`).is('archived_at', null).order('created_at', { ascending: false }),
    post.final_asset_id ? supabase.from('media_assets').select('id,filename,drive_web_link,thumbnail').eq('id', post.final_asset_id).maybeSingle() : none
  ]);
  const bad = g.error ?? c.error ?? v.error ?? fin.error;
  if (bad) throw new Error(bad.message);
  return { post, guion: (g.data as Guion | null) ?? null, fechas: (c.data ?? []) as Fecha[], clips: (v.data ?? []) as Video[], final: (fin.data as Video | null) ?? null };
}

/** Crea el guion de un post que no tiene y devuelve cuál es. La base de datos lo conecta. */
export async function startScript(p: Post): Promise<string> {
  const body = `GUION\n${(p.script ?? '').trim() || (p.story ?? '').trim() || (p.hook ?? '').trim() || '[LO QUE DICES]'}`.replace(/^GUION\n(?=GUION\s*\n)/, '');
  const { data, error } = await supabase.from('scripts').insert({ title: p.title, hook: p.hook, body, language: 'es', campaign_id: p.campaign_id }).select('id').single();
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  const r = await supabase.from('studio_pieces').update({ script_id: id }).eq('id', p.id);
  if (r.error) throw new Error(r.error.message);
  return id;
}

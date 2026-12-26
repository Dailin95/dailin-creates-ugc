/** Busca videos nuevos en tu Drive y los deja en su proyecto. Solo lee: no mueve, no cambia y no borra nada en Drive. */
import { supabase } from './supabase';
import { driveList, driveThumb, driveWide, folderInfo, type DriveInfo } from './drive';
import { slug } from './clipmeta';
import { originalName } from './dupes';
import { animNote } from './reel';
import { early, recorded } from './paquete';
import { fromGallery, guessTheme } from './themes';

export type Found = { project: string; count: number; pieceId: string | null; title: string; ready: boolean; gallery?: boolean };
type P = { id: string; title: string; status: string; project_name: string | null };
type S = { title: string; body: string };
/** Lo que no es material nuevo: terminados, posts, serie IA, portafolio, respaldos y videos de otras creadoras. */
const SKIP = /04 videos listos|05 posts|02 series|03 portafolio|referenc|respaldo|backup/i;
const GENERIC = /^(mi unidad|my drive|01 material|dailin creates ugc|english|espa[nñ]ol)?$/i;
const GUIDE = /gu[ií]a completa|full guide/i;
const DAYS = 30;
const toks = (s: string) => new Set(slug(s).split('-').filter((x) => x.length > 1));
const stem = (n: string) => n.replace(/\.[^.]+$/, '').trim();

/** ¿De qué guion es? Primero por el nombre que dicen sus TOMAS, luego por la carpeta y al final por el nombre del archivo. */
export function matchPiece(name: string, folders: string[], pieces: P[], scripts: S[]): { piece?: P; take: number } {
  const st = stem(name);
  const sc = st.length > 4 ? scripts.find((s) => s.body.includes(`«${st}»`)) : undefined;
  if (sc) {
    const line = sc.body.split('\n').find((l) => l.includes(`«${st}»`)) ?? '';
    const n = /^\s*(\d+)[.)]\s*Animaci/i.exec(line);
    const piece = pieces.find((p) => p.title === sc.title);
    if (piece) return { piece, take: n ? Number(n[1]) : 0 };
  }
  for (const f of folders) {
    const piece = pieces.find((p) => slug(p.title) === slug(f) || (p.project_name && slug(p.project_name) === slug(f)));
    if (piece) return { piece, take: 0 };
  }
  for (const f of [...folders.filter((x) => !GENERIC.test(x)), st]) {
    const a = toks(f);
    if (a.size < 2) continue;
    const fits = pieces.map((p) => { const b = toks(p.title); return { p, all: [...a].every((x) => b.has(x)), extra: b.size - a.size }; }).filter((x) => x.all).sort((x, y) => x.extra - y.extra);
    // Si dos guiones encajan igual de bien, no se adivina.
    if (fits.length === 1) return { piece: fits[0].p, take: 0 };
  }
  return { take: 0 };
}

/** Todo lo que hay en Galería (tema y, adentro, viaje o lugar), sin importar de qué año es. */
async function galleryFiles(): Promise<DriveInfo[]> {
  const { data } = await supabase.from('drive_folders').select('drive_id').eq('key', 'galeria').maybeSingle();
  if (!data?.drive_id) return [];
  const within = (ids: string[]) => `(${ids.map((id) => `'${id}' in parents`).join(' or ')}) and trashed = false`;
  const kids = async (ids: string[]) => {
    const out: string[] = [];
    // De 40 en 40: Google limita el largo de la pregunta.
    for (let i = 0; i < ids.length; i += 40) out.push(...(await driveList(`mimeType = 'application/vnd.google-apps.folder' and ${within(ids.slice(i, i + 40))}`)).map((f) => f.id));
    return out;
  };
  const themes = await kids([data.drive_id as string]);
  const all = [...themes, ...(themes.length ? await kids(themes) : [])];
  const out: DriveInfo[] = [];
  for (let i = 0; i < all.length; i += 40) out.push(...(await driveList(`mimeType contains 'video/' and ${within(all.slice(i, i + 40))}`)));
  return out;
}

let running: Promise<Found[]> | null = null;
export function scanDrive(): Promise<Found[]> {
  running ??= scan().finally(() => { running = null; });
  return running;
}
async function scan(): Promise<Found[]> {
  if (!driveWide()) return [];
  const since = new Date(Date.now() - DAYS * 864e5).toISOString();
  const [recent, kept] = await Promise.all([driveList(`mimeType contains 'video/' and trashed = false and 'me' in owners and createdTime > '${since}'`), galleryFiles()]);
  const seen = new Set(recent.map((f) => f.id));
  const files = [...recent, ...kept.filter((f) => !seen.has(f.id))].filter((f) => !GUIDE.test(f.name));
  if (!files.length) return [];
  const [had, pcs, scs] = await Promise.all([
    supabase.from('media_assets').select('drive_file_id,filename,notes,size_bytes').not('drive_file_id', 'is', null).limit(5000),
    supabase.from('studio_pieces').select('id,title,status,project_name').neq('status', 'published').eq('on_hold', false),
    supabase.from('scripts').select('title,body')
  ]);
  const bad = had.error ?? pcs.error ?? scs.error;
  if (bad) throw new Error(bad.message);
  const rows = (had.data ?? []) as { drive_file_id: string; filename: string | null; notes: string | null; size_bytes: number | null }[];
  const ids = new Set(rows.map((x) => x.drive_file_id));
  // También cuentan los archivados: si lo guardaste aparte, no vuelve a entrar.
  const same = new Set(rows.map((x) => `${originalName(x)}|${x.size_bytes ?? ''}`));
  const pieces = (pcs.data ?? []) as P[];
  const scripts = (scs.data ?? []) as S[];
  const memo = new Map<string, Promise<{ name: string; parent?: string } | null>>();
  const pathOf = async (f: DriveInfo): Promise<string[]> => {
    const out: string[] = [];
    let id = f.parents?.[0];
    for (let n = 0; id && n < 5; n++) {
      if (!memo.has(id)) memo.set(id, folderInfo(id));
      const x: { name: string; parent?: string } | null = await memo.get(id)!;
      if (!x) break;
      out.push(x.name);
      id = x.parent;
    }
    return out;
  };
  const found = new Map<string, Found>();
  const list = files.sort((a, b) => (a.createdTime ?? '').localeCompare(b.createdTime ?? ''));
  for (const f of list) {
    const key = `${f.name.trim().toLowerCase()}|${f.size ?? ''}`;
    if (ids.has(f.id) || same.has(key)) continue;
    const path = await pathOf(f);
    if (SKIP.test(path.join(' / '))) continue;
    // Lo que está en «Galería» es para mezclar cuando quieras: no es la grabación de ningún guion.
    const gal = fromGallery(path);
    const { piece, take }: ReturnType<typeof matchPiece> = gal ? { take: 0 } : matchPiece(f.name, path, pieces, scripts);
    const own = piece && piece.project_name && !/^referencias?$/i.test(piece.project_name) ? piece.project_name : piece?.title;
    const project = gal?.place ?? own ?? path.find((x) => !GENERIC.test(x.trim())) ?? 'Nuevos de Drive';
    const ms = Number(f.videoMediaMetadata?.durationMillis);
    const { error } = await supabase.from('media_assets').insert({
      kind: 'video', bucket: 'raw-media', path: `drive:${f.id}`, filename: f.name, title: f.name, mime_type: f.mimeType, size_bytes: f.size ? Number(f.size) : null,
      duration_seconds: ms > 0 ? ms / 1000 : null, width: f.videoMediaMetadata?.width ?? null, height: f.videoMediaMetadata?.height ?? null,
      drive_file_id: f.id, drive_web_link: f.webViewLink ?? null, thumbnail: await driveThumb(f.thumbnailLink), project_name: project, theme: gal?.theme ?? (piece ? null : guessTheme(...path.filter((x) => !GENERIC.test(x.trim())))),
      notes: piece && take ? animNote(piece.title, take) : `Archivo original: ${f.name}`, shot_at: f.createdTime ?? new Date().toISOString()
    });
    if (error) throw new Error(error.message);
    ids.add(f.id);
    same.add(key);
    const g = found.get(project) ?? { project, count: 0, pieceId: piece?.id ?? null, title: piece?.title ?? project, ready: false, gallery: Boolean(gal) };
    g.count++;
    // Una animación sola no quiere decir que ya grabaste.
    if (piece && !take) g.ready = true;
    found.set(project, g);
  }
  const out = [...found.values()];
  for (const g of out) {
    const p = pieces.find((x) => x.id === g.pieceId);
    if (g.ready && p && early(p.status)) await supabase.from('studio_pieces').update({ status: 'edit' }).eq('id', p.id);
  }
  if (out.some((g) => g.ready)) recorded();
  return out;
}

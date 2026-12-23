import { supabase } from './supabase';
import { guessTheme } from './themes';
import { connectDrive, driveConnected, ensureProjectFolder, ensureThemeFolder, uploadFile } from './drive';
import { autoName, readMeta } from './clipmeta';

/**
 * Guarda un clip (subido o grabado en la app) en el Drive de la cuenta UGC
 * y lo registra en `media_assets`, igual que la Biblioteca de material.
 * Debe llamarse desde un toque del usuario (Safari bloquea la ventana de Google si no).
 */
export async function saveClipToDrive(file: File, project: string, onProgress: (p: number) => void, notes?: string, fixedName?: string, theme?: string): Promise<string> {
  const name = project.trim();
  if (!name) throw new Error('Escribe primero el nombre del proyecto (por ejemplo: microfono).');
  if (!driveConnected()) await connectDrive();
  const folderId = await (theme ? ensureThemeFolder(theme, name) : ensureProjectFolder(name));
  const { count, error: ce } = await supabase.from('media_assets').select('id', { count: 'exact', head: true }).eq('project_name', name);
  if (ce) throw new Error(ce.message);
  const meta = await readMeta(file);
  const finalName = fixedName ?? autoName(file, name, (count ?? 0) + 1, meta);
  const up = await uploadFile(file, finalName, folderId, onProgress);
  const { error } = await supabase.from('media_assets').insert({
    kind: meta.kind,
    bucket: 'raw-media',
    path: `drive:${up.id}`,
    filename: finalName,
    mime_type: file.type || null,
    size_bytes: file.size,
    duration_seconds: meta.duration,
    width: meta.width || null,
    height: meta.height || null,
    drive_file_id: up.id,
    drive_web_link: up.webViewLink,
    thumbnail: meta.thumb,
    project_name: name,
    theme: theme ?? guessTheme(name),
    title: finalName,
    notes: notes ?? null,
    shot_at: new Date(file.lastModified || Date.now()).toISOString()
  });
  if (error) throw new Error(error.message);
  return finalName;
}

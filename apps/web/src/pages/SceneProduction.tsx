import { useState } from 'react';
import { supabase } from '../lib/supabase';

export type SceneRow = {
  id: string;
  piece_id: string;
  scene_key: string;
  title: string | null;
  sort_order: number;
  image_path: string | null;
  vo: string | null;
  lip_sync: boolean;
  image_prompt: string | null;
  video_prompt: string | null;
  clip_path: string | null;
  clip_ok: boolean;
};

type Props = {
  scenes: SceneRow[];
  urls: Record<string, string>;
  onImage: (files: FileList | null, only: SceneRow) => Promise<void>;
  onChange: () => Promise<void>;
  setMsg: (m: string) => void;
  setError: (m: string | null) => void;
};

function step(s: SceneRow): [number, string] {
  if (!s.image_path) return [1, 'Falta la imagen'];
  if (!s.clip_path) return [2, 'Generar el clip'];
  if (!s.clip_ok) return [3, 'Revisar el clip'];
  return [4, 'Aprobada'];
}

export function SceneProduction({ scenes, urls, onImage, onChange, setMsg, setError }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const total = scenes.length;
  const imgs = scenes.filter((s) => s.image_path).length;
  const clips = scenes.filter((s) => s.clip_path).length;
  const ok = scenes.filter((s) => s.clip_ok).length;

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setMsg(`Copiado: ${label}. Pégalo en Higgsfield.`);
  }

  async function uploadClip(file: File | undefined, s: SceneRow) {
    if (!file) return;
    setError(null);
    setBusy(s.id);
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) {
      setBusy(null);
      return;
    }
    const ext = (file.name.split('.').pop() ?? 'mp4').toLowerCase();
    const path = `${uid}/clips/${s.scene_key}.${ext}`;
    const up = await supabase.storage.from('studio').upload(path, file, { upsert: true, contentType: file.type || undefined });
    if (up.error) {
      setError('No se pudo subir el clip.');
      setBusy(null);
      return;
    }
    const { error: e } = await supabase.from('studio_scenes').update({ clip_path: path, clip_ok: false }).eq('id', s.id);
    if (e) setError('El clip subió pero no se pudo guardar.');
    else setMsg(`Clip de «${s.title ?? s.scene_key}» guardado. Revísalo y apruébalo.`);
    setBusy(null);
    await onChange();
  }

  async function approve(s: SceneRow, value: boolean) {
    const { error: e } = await supabase.from('studio_scenes').update({ clip_ok: value }).eq('id', s.id);
    if (e) setError('No se pudo guardar.');
    await onChange();
  }

  async function removeClip(s: SceneRow) {
    if (!window.confirm('¿Quitar este clip? Podrás subir otro.')) return;
    const { error: e } = await supabase.from('studio_scenes').update({ clip_path: null, clip_ok: false }).eq('id', s.id);
    if (e) setError('No se pudo quitar.');
    await onChange();
  }

  return (
    <div className="sp">
      <p className="sp-sum">
        Imágenes {imgs}/{total} · Clips {clips}/{total} · Aprobadas {ok}/{total}
      </p>
      <p className="muted">Ajustes de esta serie en Higgsfield: Kling 3.0, imagen a video, 9:16, 4 s, con la imagen de la escena como primer fotograma.</p>
      {total > 0 && ok === total && <div className="card">Todas las escenas están aprobadas: pasa el episodio a Edición.</div>}
      {scenes.map((s) => {
        const [n, label] = step(s);
        const clipUrl = s.clip_path ? urls[s.clip_path] : undefined;
        return (
          <div key={s.id} className={`sp-scene n${n}`}>
            <div className="sp-top">
              {s.image_path && urls[s.image_path] ? <img src={urls[s.image_path]} alt={s.title ?? s.scene_key} loading="lazy" /> : <div className="ph">{s.scene_key}</div>}
              <div className="sp-info">
                <strong>
                  {s.sort_order}. {s.title ?? s.scene_key}
                </strong>
                <span className="st-tag">{label}</span>
                {s.lip_sync && <span className="st-tag">Lip-sync</span>}
                {s.vo && <p className="sp-vo">{s.vo}</p>}
              </div>
            </div>

            {!s.image_path && (
              <div className="sp-actions">
                {s.image_prompt ? (
                  <button type="button" className="btn dark small" onClick={() => void copy(s.image_prompt ?? '', 'prompt de imagen')}>
                    Copiar prompt de imagen
                  </button>
                ) : (
                  <p className="muted">Esta escena no tiene prompt de imagen guardado.</p>
                )}
                <label className="btn ghost small up">
                  Subir imagen
                  <input type="file" accept="image/*" hidden onChange={(e) => void onImage(e.target.files, s)} />
                </label>
              </div>
            )}

            {s.image_path && (
              <div className="sp-actions">
                {s.video_prompt ? (
                  <button type="button" className="btn dark small" onClick={() => void copy(s.video_prompt ?? '', 'prompt de video')}>
                    Copiar prompt de video
                  </button>
                ) : (
                  <p className="muted">Esta escena no tiene prompt de video guardado.</p>
                )}
                <label className="btn ghost small up">
                  {busy === s.id ? 'Subiendo…' : s.clip_path ? 'Cambiar clip' : 'Subir clip'}
                  <input type="file" accept="video/*" hidden onChange={(e) => void uploadClip(e.target.files?.[0], s)} />
                </label>
              </div>
            )}

            {s.lip_sync && s.image_path && <p className="muted">Lip-sync: graba la línea con tu voz y aplica el lip-sync en Higgsfield.</p>}

            {clipUrl && (
              <>
                <video className="sp-video" src={clipUrl} controls playsInline preload="metadata" />
                <div className="sp-actions">
                  <button type="button" className={`btn small ${s.clip_ok ? 'ghost' : 'pink'}`} onClick={() => void approve(s, !s.clip_ok)}>
                    {s.clip_ok ? 'Quitar aprobación' : 'Aprobar clip'}
                  </button>
                  <button type="button" className="btn ghost small" onClick={() => void removeClip(s)}>
                    Quitar clip
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

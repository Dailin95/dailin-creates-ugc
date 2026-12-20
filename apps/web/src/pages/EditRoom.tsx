import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { connectDrive, downloadDriveFile, driveConnected } from '../lib/drive';
import type { Transcript } from '../lib/transcribe';
import { fmtDur } from '../lib/clipmeta';

type Asset = { id: string; filename: string | null; drive_file_id: string | null; project_name: string | null; duration_seconds: number | null; transcript: Transcript | null };
type Seg = { start: number; end: number; text: string; keep: boolean };

const p2 = (n: number) => String(n).padStart(2, '0');
const stamp = (t: number) => `${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}:${p2(Math.floor(t % 60))},${String(Math.round((t % 1) * 1000)).padStart(3, '0')}`;

/** Cortes automáticos: solo se conservan las frases con voz; los silencios largos quedan fuera. */
function autoSegments(t: Transcript, total: number | null): Seg[] {
  const raw = t.chunks.filter((c) => c.text.trim());
  return raw.map((c, i) => {
    const next = raw[i + 1];
    const start = Math.max(0, c.start - 0.12);
    let end = c.end + 0.2;
    if (next) end = Math.min(end, next.start - 0.02);
    if (total) end = Math.min(end, total);
    return { start, end: Math.max(end, start + 0.2), text: c.text.trim(), keep: true };
  });
}

export function EditRoom() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [id, setId] = useState('');
  const [segs, setSegs] = useState<Seg[]>([]);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [caption, setCaption] = useState('');
  const [saved, setSaved] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const playing = useRef(false);

  useEffect(() => {
    void supabase
      .from('media_assets')
      .select('id,filename,drive_file_id,project_name,duration_seconds,transcript')
      .eq('kind', 'video')
      .not('transcript', 'is', null)
      .order('shot_at', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        setAssets((data as Asset[] | null) ?? []);
      });
  }, []);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const current = assets?.find((a) => a.id === id);

  async function open(a: Asset) {
    setId(a.id);
    setError('');
    setSaved('');
    setCaption('');
    setUrl('');
    if (!a.transcript || !a.drive_file_id) return;
    try {
      // Primero Drive, antes de cualquier otra espera: Safari solo abre la ventana de Google dentro del toque.
      if (!driveConnected()) await connectDrive();
      // ¿Ya hay una edición guardada de este clip?
      const { data: prev } = await supabase.from('video_projects').select('timeline').eq('timeline->>asset_id', a.id).maybeSingle();
      const stored = (prev?.timeline as { segments?: Seg[] } | undefined)?.segments;
      setSegs(stored && stored.length ? stored : autoSegments(a.transcript, a.duration_seconds));
      setStatus('Bajando el clip para previsualizar…');
      const buf = await downloadDriveFile(a.drive_file_id);
      setUrl(URL.createObjectURL(new Blob([buf], { type: 'video/mp4' })));
      setStatus('');
    } catch (e) {
      setStatus('');
      setError((e as Error).message);
    }
  }

  function onTime() {
    const v = video.current;
    if (!v) return;
    const t = v.currentTime;
    const inside = segs.find((s) => t >= s.start && t < s.end);
    setCaption(inside?.text ?? '');
    if (!playing.current) return;
    if (inside && inside.keep) return;
    const next = segs.find((s) => s.keep && s.start > t);
    if (next) v.currentTime = next.start;
    else {
      v.pause();
      playing.current = false;
    }
  }

  function playEdit() {
    const v = video.current;
    const first = segs.find((s) => s.keep);
    if (!v || !first) return;
    playing.current = true;
    v.currentTime = first.start;
    void v.play();
  }

  const kept = segs.filter((s) => s.keep);
  const keptDur = kept.reduce((a, s) => a + (s.end - s.start), 0);

  function srt() {
    let offset = 0;
    return kept
      .map((s, i) => {
        const a = offset;
        offset += s.end - s.start;
        return `${i + 1}\n${stamp(a)} --> ${stamp(offset)}\n${s.text}\n`;
      })
      .join('\n');
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setSaved('Copiado.');
    } catch {
      setError('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }

  async function save() {
    if (!current) return;
    setError('');
    const row = {
      title: current.filename ?? 'Edición',
      kind: 'edit',
      status: 'editing',
      timeline: { asset_id: current.id, segments: segs },
      subtitles: kept.map((s) => ({ text: s.text }))
    };
    const { data: prev } = await supabase.from('video_projects').select('id').eq('timeline->>asset_id', current.id).maybeSingle();
    const { error: e } = prev?.id
      ? await supabase.from('video_projects').update(row).eq('id', prev.id)
      : await supabase.from('video_projects').insert(row);
    if (e) setError(e.message);
    else setSaved('Edición guardada.');
  }

  const patch = (i: number, p: Partial<Seg>) => setSegs((ss) => ss.map((s, k) => (k === i ? { ...s, ...p } : s)));

  return (
    <>
      <h1 className="h1">Edit room</h1>
      <p className="lead">Elige un clip ya transcrito. La app corta sola los silencios y deja solo las frases con voz. Tú decides cuáles se quedan.</p>
      {error && <div className="error">{error}</div>}
      {assets?.length === 0 && <div className="empty">Primero sube un video en la Biblioteca y toca "Transcribir".</div>}

      {assets && assets.length > 0 && (
        <div className="card form">
          <label>
            Clip
            <select
              value={id}
              onChange={(e) => {
                const a = assets.find((x) => x.id === e.target.value);
                if (a) void open(a);
              }}
            >
              <option value="">Elige un clip…</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.project_name} · {a.filename}
                </option>
              ))}
            </select>
          </label>
          {status && <p className="muted">{status}</p>}
        </div>
      )}

      {current && url && (
        <>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ position: 'relative' }}>
              <video ref={video} src={url} controls playsInline onTimeUpdate={onTime} style={{ width: '100%', maxHeight: '60vh', borderRadius: 16, background: '#000' }} />
              {caption && (
                <div style={{ position: 'absolute', left: 8, right: 8, bottom: 56, textAlign: 'center', pointerEvents: 'none' }}>
                  <span style={{ background: 'rgba(20,17,14,.75)', color: '#fff', padding: '4px 10px', borderRadius: 10, fontWeight: 700, fontSize: 16 }}>{caption}</span>
                </div>
              )}
            </div>
            <p className="muted">
              Original {fmtDur(current.duration_seconds)} → Editado {fmtDur(keptDur)} ({kept.length} de {segs.length} frases)
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" onClick={playEdit}>
                Ver la edición
              </button>
              <button className="btn dark small" onClick={() => void save()}>
                Guardar
              </button>
              <button className="btn ghost small" onClick={() => void copy(srt())}>
                Copiar .srt editado
              </button>
            </div>
            {saved && <p className="muted">{saved}</p>}
          </div>

          <div className="list">
            {segs.map((s, i) => (
              <div className="row" key={i} style={{ opacity: s.keep ? 1 : 0.45 }}>
                <input type="checkbox" checked={s.keep} onChange={(e) => patch(i, { keep: e.target.checked })} aria-label="Conservar" style={{ width: 24, height: 24 }} />
                <small style={{ margin: 0 }}>{fmtDur(s.start)}</small>
                <span>{s.text}</span>
                <button
                  className="btn ghost small"
                  onClick={() => {
                    const v = video.current;
                    if (v) {
                      playing.current = false;
                      v.currentTime = s.start;
                      void v.play();
                    }
                  }}
                >
                  Oír
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

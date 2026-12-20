import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { connectDrive, downloadDriveFile, driveConnected } from '../lib/drive';
import type { Transcript } from '../lib/transcribe';
import { fmtDur } from '../lib/clipmeta';
import { autoSegments, stamp, type Seg } from '../lib/segments';

type Asset = { id: string; filename: string | null; drive_file_id: string | null; project_name: string | null; duration_seconds: number | null; transcript: Transcript | null };
type Item = { asset: Asset; url: string; segs: Seg[] };

export function Montage() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [project, setProject] = useState('');
  const [order, setOrder] = useState<string[]>([]); // ids elegidos, en orden
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [caption, setCaption] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const idx = useRef(-1); // clip que se está reproduciendo
  const playing = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const capRef = useRef('');
  const audio = useRef<{ ctx: AudioContext; dest: MediaStreamAudioDestinationNode } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const raf = useRef(0);
  const [exporting, setExporting] = useState(false);
  const [outUrl, setOutUrl] = useState('');
  const [outExt, setOutExt] = useState('mp4');

  useEffect(() => {
    void supabase
      .from('media_assets')
      .select('id,filename,drive_file_id,project_name,duration_seconds,transcript')
      .eq('kind', 'video')
      .not('transcript', 'is', null)
      .order('shot_at', { ascending: true })
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        setAssets((data as Asset[] | null) ?? []);
      });
  }, []);

  useEffect(
    () => () => {
      items.forEach((i) => URL.revokeObjectURL(i.url));
    },
    [items]
  );

  const projects = Array.from(new Set((assets ?? []).map((a) => a.project_name).filter((p): p is string => Boolean(p))));
  const inProject = (assets ?? []).filter((a) => a.project_name === project);
  const byId = (id: string) => assets?.find((a) => a.id === id);

  function toggle(id: string) {
    setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  }
  function move(id: string, d: number) {
    setOrder((o) => {
      const i = o.indexOf(id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= o.length) return o;
      const n = [...o];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }

  async function prepare() {
    setError('');
    setMsg('');
    setItems([]);
    try {
      // Drive primero, antes de cualquier otra espera (Safari solo abre la ventana dentro del toque).
      if (!driveConnected()) await connectDrive();
      const out: Item[] = [];
      for (let n = 0; n < order.length; n++) {
        const a = byId(order[n]);
        if (!a?.transcript || !a.drive_file_id) continue;
        setStatus(`Bajando clip ${n + 1} de ${order.length}…`);
        const { data: prev } = await supabase.from('video_projects').select('timeline').eq('timeline->>asset_id', a.id).maybeSingle();
        const stored = (prev?.timeline as { segments?: Seg[] } | undefined)?.segments;
        const segs = stored && stored.length ? stored : autoSegments(a.transcript, a.duration_seconds);
        const buf = await downloadDriveFile(a.drive_file_id);
        out.push({ asset: a, url: URL.createObjectURL(new Blob([buf], { type: 'video/mp4' })), segs });
      }
      setItems(out);
      setStatus('');
    } catch (e) {
      setStatus('');
      setError((e as Error).message);
    }
  }

  const keptOf = (it: Item) => it.segs.filter((s) => s.keep);
  const total = items.reduce((a, it) => a + keptOf(it).reduce((x, s) => x + (s.end - s.start), 0), 0);

  function startClip(i: number) {
    const v = video.current;
    const it = items[i];
    if (!v || !it) return;
    const first = keptOf(it)[0];
    idx.current = i;
    const go = () => {
      v.currentTime = first ? first.start : 0;
      void v.play();
    };
    if (v.src !== it.url) {
      v.src = it.url;
      v.onloadedmetadata = () => {
        v.onloadedmetadata = null;
        go();
      };
      v.load();
    } else go();
  }

  function playAll() {
    playing.current = true;
    startClip(0);
  }

  function onTime() {
    const v = video.current;
    const it = items[idx.current];
    if (!v || !it) return;
    const t = v.currentTime;
    const inside = it.segs.find((s) => t >= s.start && t < s.end);
    const cap = inside && inside.keep ? inside.text : '';
    capRef.current = cap;
    setCaption(cap);
    if (!playing.current) return;
    if (inside && inside.keep) return;
    const next = it.segs.find((s) => s.keep && s.start > t);
    if (next) v.currentTime = next.start;
    else if (idx.current + 1 < items.length) startClip(idx.current + 1);
    else {
      v.pause();
      playing.current = false;
      if (recorder.current && recorder.current.state !== 'inactive') setTimeout(() => recorder.current?.stop(), 400);
    }
  }

  const W = 1080;
  const H = 1920;

  function drawFrame() {
    const c = canvas.current;
    const v = video.current;
    const g = c?.getContext('2d');
    if (!c || !v || !g) return;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (v.videoWidth) {
      const sc = Math.max(W / v.videoWidth, H / v.videoHeight);
      const w = v.videoWidth * sc;
      const h = v.videoHeight * sc;
      g.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
    }
    const text = capRef.current;
    if (text) {
      g.font = '800 58px -apple-system, Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lines: string[] = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        const t = line ? line + ' ' + word : word;
        if (g.measureText(t).width > 920 && line) {
          lines.push(line);
          line = word;
        } else line = t;
      }
      if (line) lines.push(line);
      const lh = 82;
      let y = 1450 - ((lines.length - 1) * lh) / 2;
      for (const l of lines) {
        const tw = g.measureText(l).width + 44;
        g.fillStyle = 'rgba(20,17,14,0.78)';
        g.beginPath();
        g.roundRect((W - tw) / 2, y - 38, tw, 76, 20);
        g.fill();
        g.fillStyle = '#fff';
        g.fillText(l, W / 2, y + 2);
        y += lh;
      }
    }
    raf.current = requestAnimationFrame(drawFrame);
  }

  async function exportMp4() {
    const v = video.current;
    const c = canvas.current;
    if (!v || !c || !items.length || exporting) return;
    setError('');
    setMsg('');
    setOutUrl('');
    const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const mime = typeof MediaRecorder === 'undefined' ? undefined : types.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) {
      setError('Este navegador no puede grabar el video. Usa Safari actualizado.');
      return;
    }
    try {
      // Todo lo que pide permiso del navegador va primero, dentro del toque.
      if (!audio.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const src = ctx.createMediaElementSource(v);
        const dest = ctx.createMediaStreamDestination();
        src.connect(dest);
        src.connect(ctx.destination);
        audio.current = { ctx, dest };
      }
      await audio.current.ctx.resume();
      c.width = W;
      c.height = H;
      const stream = c.captureStream(30);
      audio.current.dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16_000_000, audioBitsPerSecond: 192_000 });
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        cancelAnimationFrame(raf.current);
        setExporting(false);
        const blob = new Blob(chunks, { type: mime.split(';')[0] });
        setOutExt(mime.includes('mp4') ? 'mp4' : 'webm');
        setOutUrl(URL.createObjectURL(blob));
        setMsg(`Listo: ${(blob.size / 1048576).toFixed(1)} MB. Toca "Guardar video".`);
      };
      recorder.current = mr;
      setExporting(true);
      mr.start(1000);
      drawFrame();
      playAll();
    } catch (e) {
      cancelAnimationFrame(raf.current);
      setExporting(false);
      setError((e as Error).message);
    }
  }

  async function saveOut() {
    const blob = await (await fetch(outUrl)).blob();
    const file = new File([blob], `${project || 'montaje'}.${outExt}`, { type: blob.type });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch {
      return; // la persona cerró el menú de compartir
    }
    const a = document.createElement('a');
    a.href = outUrl;
    a.download = file.name;
    a.click();
  }

  function srt() {
    let off = 0;
    let n = 0;
    const lines: string[] = [];
    for (const it of items)
      for (const s of keptOf(it)) {
        const a = off;
        off += s.end - s.start;
        lines.push(`${++n}\n${stamp(a)} --> ${stamp(off)}\n${s.text}\n`);
      }
    return lines.join('\n');
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Copiado.');
    } catch {
      setError('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }

  async function save() {
    setError('');
    const row = {
      title: `Montaje ${project}`,
      kind: 'edit',
      status: 'editing',
      timeline: { montage: true, project, items: items.map((it) => ({ asset_id: it.asset.id, segments: it.segs })) },
      subtitles: items.flatMap((it) => keptOf(it).map((s) => ({ text: s.text })))
    };
    const { data: prev } = await supabase.from('video_projects').select('id').eq('timeline->>montage', 'true').eq('timeline->>project', project).maybeSingle();
    const { error: e } = prev?.id ? await supabase.from('video_projects').update(row).eq('id', prev.id) : await supabase.from('video_projects').insert(row);
    if (e) setError(e.message);
    else setMsg('Montaje guardado.');
  }

  const patch = (i: number, k: number, keep: boolean) =>
    setItems((its) => its.map((it, a) => (a === i ? { ...it, segs: it.segs.map((s, b) => (b === k ? { ...s, keep } : s)) } : it)));

  return (
    <>
      <h1 className="h1">Montaje</h1>
      <p className="lead">Junta varios clips de un proyecto en el orden que quieras. Cada clip conserva sus cortes automáticos.</p>
      {error && <div className="error">{error}</div>}
      {assets?.length === 0 && <div className="empty">Primero sube y transcribe tus clips en la Biblioteca.</div>}

      {assets && assets.length > 0 && (
        <div className="card form">
          <label>
            Proyecto
            <select
              value={project}
              onChange={(e) => {
                setProject(e.target.value);
                setOrder([]);
                setItems([]);
              }}
            >
              <option value="">Elige un proyecto…</option>
              {projects.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          {project && (
            <div className="list">
              {inProject.map((a) => {
                const pos = order.indexOf(a.id);
                return (
                  <div className="row" key={a.id}>
                    <input type="checkbox" checked={pos >= 0} onChange={() => toggle(a.id)} aria-label="Incluir" style={{ width: 24, height: 24 }} />
                    <span>
                      {pos >= 0 && <b>{pos + 1}. </b>}
                      {a.filename}
                    </span>
                    <small>{fmtDur(a.duration_seconds)}</small>
                    {pos >= 0 && (
                      <>
                        <button className="btn ghost small" onClick={() => move(a.id, -1)} aria-label="Subir">
                          ▲
                        </button>
                        <button className="btn ghost small" onClick={() => move(a.id, 1)} aria-label="Bajar">
                          ▼
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {project && inProject.length === 0 && <p className="muted">Este proyecto no tiene clips transcritos.</p>}
          {order.length > 0 && (
            <button className="btn dark" onClick={() => void prepare()}>
              Preparar montaje ({order.length} clips)
            </button>
          )}
          {status && <p className="muted">{status}</p>}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ position: 'relative' }}>
              <video ref={video} controls playsInline onTimeUpdate={onTime} style={{ width: '100%', maxHeight: '60vh', borderRadius: 16, background: '#000' }} />
              {caption && (
                <div style={{ position: 'absolute', left: 8, right: 8, bottom: 56, textAlign: 'center', pointerEvents: 'none' }}>
                  <span style={{ background: 'rgba(20,17,14,.75)', color: '#fff', padding: '4px 10px', borderRadius: 10, fontWeight: 700, fontSize: 16 }}>{caption}</span>
                </div>
              )}
            </div>
            <p className="muted">Montaje total: {fmtDur(total)} · {items.length} clips</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" onClick={playAll}>
                Ver el montaje
              </button>
              <button className="btn dark small" onClick={() => void save()}>
                Guardar
              </button>
              <button className="btn ghost small" onClick={() => void copy(srt())}>
                Copiar .srt del montaje
              </button>
              <button className="btn pink small" disabled={exporting} onClick={() => void exportMp4()}>
                {exporting ? 'Grabando…' : 'Exportar video (MP4)'}
              </button>
              {outUrl && (
                <button className="btn dark small" onClick={() => void saveOut()}>
                  Guardar video
                </button>
              )}
            </div>
            {exporting && <p className="muted">Grabando el montaje con subtítulos. Dura lo mismo que el video. Deja la pantalla abierta y no cambies de app.</p>}
            <canvas ref={canvas} style={{ width: 90, height: 160, borderRadius: 10, background: '#000', display: exporting ? 'block' : 'none', marginTop: 8 }} />
            {msg && <p className="muted">{msg}</p>}
          </div>

          {items.map((it, i) => (
            <details className="card" key={it.asset.id} open={items.length === 1}>
              <summary style={{ fontWeight: 700 }}>
                {i + 1}. {it.asset.filename}
              </summary>
              <div className="list" style={{ marginTop: 8 }}>
                {it.segs.map((s, k) => (
                  <div className="row" key={k} style={{ opacity: s.keep ? 1 : 0.45 }}>
                    <input type="checkbox" checked={s.keep} onChange={(e) => patch(i, k, e.target.checked)} aria-label="Conservar" style={{ width: 24, height: 24 }} />
                    <small style={{ margin: 0 }}>{fmtDur(s.start)}</small>
                    <span>{s.text}</span>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </>
      )}
    </>
  );
}

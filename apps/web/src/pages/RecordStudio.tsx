import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { recorded } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { connectDrive, driveConnected } from '../lib/drive';
import { saveClipToDrive } from '../lib/ingest';
import { fmtSize } from '../lib/clipmeta';
import { useToast } from '../lib/toast';
import { findSlots } from '../lib/slots';
import { promptText } from '../lib/record';

type Script = { id: string; idea_id: string | null; title: string; hook: string | null; body: string; teleprompter_wpm: number };
type Job = { name: string; state: 'working' | 'done' | 'error'; progress: number; message?: string };
type Mode = 'record' | 'upload';

const MIMES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const canRecordHere = () =>
  typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
const pickMime = () => MIMES.find((t) => MediaRecorder.isTypeSupported(t));

function readProject(): string {
  try {
    return localStorage.getItem('ugc:project') || 'grabacion';
  } catch {
    return 'grabacion';
  }
}

/** Dentro de una sesión: el guion ya viene elegido y cada toma se entrega a la cola en vez de subirse aquí. */
type Session = { script: Script; first: boolean; onClip: (f: File) => void };

export function RecordStudio({ onSaved, initialScriptId, session }: { onSaved: () => void; initialScriptId?: string; session?: Session }) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('record');
  const [project, setProject] = useState(readProject);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [scriptId, setScriptId] = useState(initialScriptId ?? '');
  const [wpm, setWpm] = useState(140);
  const [size, setSize] = useState(34);
  const [error, setError] = useState('');

  // Cámara y grabación
  const [camOn, setCamOn] = useState(false);
  const [count, setCount] = useState(0);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [clip, setClip] = useState<File | null>(null);
  const [clipUrl, setClipUrl] = useState('');
  const [saving, setSaving] = useState(0);
  const [savingNow, setSavingNow] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const prompter = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const countRef = useRef<number | undefined>(undefined);

  const current = session ? session.script : scripts.find((s) => s.id === scriptId);
  const [showText, setShowText] = useState(true);
  const sesId = session?.script.id;
  const sesFirst = session?.first;
  const slots = findSlots(current ? `${current.hook ?? ''}\n${current.body}` : '');

  // La primera toma lleva el guion; las demás (detalles, manos, producto) empiezan sin texto.
  useEffect(() => {
    if (sesFirst !== undefined) setShowText(sesFirst);
  }, [sesId, sesFirst]);

  useEffect(() => {
    if (sesId) return;
    void supabase
      .from('scripts')
      .select('id,idea_id,title,hook,body,teleprompter_wpm')
      .order('created_at', { ascending: false })
      .then(({ data }) => setScripts((data as Script[] | null) ?? []));
  }, [sesId]);

  useEffect(() => {
    if (current) setWpm(current.teleprompter_wpm);
    prompter.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  useEffect(() => {
    try {
      localStorage.setItem('ugc:project', project);
    } catch {
      /* el almacenamiento puede no estar disponible; no es crítico */
    }
  }, [project]);

  // Conecta la cámara al <video> cuando el video ya existe en pantalla (antes quedaba negro en iPhone)
  useEffect(() => {
    const v = videoRef.current;
    const stream = streamRef.current;
    if (camOn && v && stream) {
      v.srcObject = stream;
      void v.play().catch(() => undefined);
    }
  }, [camOn]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  }, []);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      window.clearInterval(timer.current);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (clipUrl) URL.revokeObjectURL(clipUrl);
    };
  }, [clipUrl]);

  // El teleprompter avanza solo mientras grabas
  useEffect(() => {
    if (!recording) return;
    const pxPerSec = (wpm / 60 / 5) * size * 1.5;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const el = prompter.current;
      if (el) el.scrollTop += (pxPerSec * (now - last)) / 1000;
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [recording, wpm, size]);

  async function openCamera() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: true
      });
      streamRef.current = stream;
      setCamOn(true);
    } catch (e) {
      setError(`No pude abrir la cámara: ${(e as Error).message}. Revisa el permiso de cámara y micrófono del navegador.`);
    }
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    setError('');
    chunks.current = [];
    setCount(3);
    let n = 3;
    const cd = window.setInterval(() => {
      n -= 1;
      setCount(n);
      if (n > 0) return;
      window.clearInterval(cd);
      if (!streamRef.current) return;
      try {
        const mime = pickMime();
        const mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000 } : undefined);
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.current.push(ev.data);
        };
        mr.onstop = () => {
          const type = mr.mimeType || mime || 'video/mp4';
          const ext = type.includes('mp4') ? 'mp4' : 'webm';
          const file = new File(chunks.current, `grabacion.${ext}`, { type, lastModified: Date.now() });
          setClip(file);
          setClipUrl(URL.createObjectURL(file));
          stopCamera();
        };
        recRef.current = mr;
        mr.start(1000);
        setSecs(0);
        timer.current = window.setInterval(() => setSecs((s) => s + 1), 1000);
        prompter.current?.scrollTo({ top: 0 });
        setRecording(true);
      } catch (e) {
        setError(`No pude empezar a grabar: ${(e as Error).message}`);
      }
    }, 1000);
    countRef.current = cd;
  }

  function stopRecording() {
    window.clearInterval(timer.current);
    setRecording(false);
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
  }

  // Al cambiar de video en la sesión se cierra la cámara y se descarta lo que no se aceptó.
  useEffect(() => {
    if (!sesId) return undefined;
    return () => {
      window.clearInterval(countRef.current);
      window.clearInterval(timer.current);
      setCount(0);
      setRecording(false);
      if (recRef.current && recRef.current.state !== 'inactive') {
        recRef.current.onstop = null;
        recRef.current.stop();
      }
      stopCamera();
      setClip(null);
      setClipUrl('');
    };
  }, [sesId, stopCamera]);

  function acceptTake() {
    if (!clip || !session) return;
    session.onClip(clip);
    discard();
  }

  function discard() {
    setClip(null);
    setClipUrl('');
    setSaving(0);
  }

  async function connect() {
    setError('');
    try {
      await connectDrive();
      toast('Drive conectado.');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveRecorded() {
    if (!clip) return;
    setError('');
    setSavingNow(true);
    try {
      const name = await saveClipToDrive(clip, project, setSaving, current ? `Guion: ${current.title}` : undefined);
      if (current) {
        // El clip queda ligado a su pieza por el guion; la pieza pasa a Edición.
        await supabase.from('studio_pieces').update({ status: 'edit' }).eq('title', current.title).in('status', ['script', 'shoot']);
        recorded();
      }
      if (current?.idea_id) {
        await supabase.from('content_ideas').update({ status: 'filmed' }).eq('id', current.idea_id).eq('status', 'scripted');
      }
      toast(`Guardado en Drive: ${name}`);
      discard();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSavingNow(false);
    }
  }

  // Fallback: cámara nativa del teléfono, o clips que ya tienes
  async function onFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setError('');
    const files = Array.from(list).sort((a, b) => a.lastModified - b.lastModified);
    setJobs(files.map((f) => ({ name: f.name, state: 'working', progress: 0 })));
    const set = (i: number, patch: Partial<Job>) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...patch } : j)));
    for (let i = 0; i < files.length; i++) {
      try {
        const name = await saveClipToDrive(files[i], project, (p) => set(i, { progress: p }));
        set(i, { state: 'done', progress: 1, message: name });
      } catch (e) {
        set(i, { state: 'error', message: (e as Error).message });
        if (!driveConnected()) break;
      }
    }
    onSaved();
  }

  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  // En una sesión la cámara ocupa toda la pantalla; fuera de ella va dentro de la tarjeta.
  const camera = (
    <>
      <div className="cam-box" style={session ? undefined : { position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#14110E', aspectRatio: '9 / 16', maxHeight: '70vh', margin: '0 auto' }}>
              <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              {current && showText && (
                <div
                  ref={prompter}
                  aria-label="Teleprompter"
                  style={{
                    position: 'absolute', inset: '0 0 35% 0', overflowY: 'hidden', pointerEvents: 'none',
                    background: 'linear-gradient(rgba(20,17,14,.65), rgba(20,17,14,.2))', color: '#FAF3E3',
                    padding: session ? 'calc(env(safe-area-inset-top, 0px) + 64px) 20px 30%' : '30% 20px 30%', fontSize: size, lineHeight: 1.45, whiteSpace: 'pre-wrap', fontWeight: 600
                  }}
                >
                  {promptText(current)}
                </div>
              )}
              {count > 0 && (
                <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 120, fontWeight: 800, color: '#fff', textShadow: '0 2px 20px rgba(0,0,0,.6)' }}>{count}</div>
              )}
              {recording && (
                <div style={{ position: 'absolute', top: 'calc(env(safe-area-inset-top, 0px) + 12px)', right: 12, background: '#D7263D', color: '#fff', borderRadius: 999, padding: '6px 12px', fontWeight: 700 }}>● {mm}</div>
              )}
            </div>
            <div className="actions" style={{ marginTop: 12, justifyContent: 'center' }}>
              {!recording ? (
                <>
                  <button className="btn pink" disabled={count > 0} onClick={startRecording}>
                    Empezar a grabar
                  </button>
                  <button className={`btn ghost${session ? ' light' : ''}`} disabled={count > 0} onClick={stopCamera}>
                    Cerrar cámara
                  </button>
                </>
              ) : (
                <button className="btn dark" onClick={stopRecording}>
                  Terminar
                </button>
              )}
            </div>
    </>
  );

  return (
    <section className="card">
      {!session && <h2>Grabar o subir</h2>}
      {!session && <div className="actions" role="tablist" style={{ marginBottom: 10 }}>
        <button role="tab" aria-selected={mode === 'record'} className={`btn small ${mode === 'record' ? 'dark' : 'ghost'}`} onClick={() => setMode('record')}>
          Grabar aquí
        </button>
        <button role="tab" aria-selected={mode === 'upload'} className={`btn small ${mode === 'upload' ? 'dark' : 'ghost'}`} onClick={() => setMode('upload')}>
          Subir clips
        </button>
      </div>}

      {!session && <div className="form">
        <label>
          Proyecto (carpeta en Drive)
          <input value={project} onChange={(e) => setProject(e.target.value)} placeholder="microfono" />
        </label>
        {!driveConnected() && (
          <button className="btn ghost small" onClick={() => void connect()}>
            Conectar Drive
          </button>
        )}
      </div>}
      {error && <div className="error">{error}</div>}

      {mode === 'record' && (
        <>
          {!clip && (
            <div className="form">
              {!session && <label>
                Guion para el teleprompter
                <select value={scriptId} onChange={(e) => setScriptId(e.target.value)} disabled={recording}>
                  <option value="">Sin guion</option>
                  {scripts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>}
              {session && !sesFirst && !recording && (
                <label>
                  <span>
                    <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} /> Mostrar el guion en esta toma
                  </span>
                </label>
              )}
              {slots.length > 0 && <div className="error">Faltan por rellenar: {slots.join(', ')}. Edítalos en Guiones.</div>}
              {current && showText && (
                <>
                  <label>
                    Velocidad: {wpm} palabras por minuto
                    <input type="range" min={60} max={300} step={10} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} />
                  </label>
                  <label>
                    Tamaño del texto: {size}px
                    <input type="range" min={20} max={56} step={2} value={size} onChange={(e) => setSize(Number(e.target.value))} />
                  </label>
                </>
              )}
            </div>
          )}

          {!canRecordHere() && !clip && (
            <div className="empty">
              Este navegador no deja grabar dentro de la página. Usa la cámara del teléfono:
              <label className="btn pink" style={{ cursor: 'pointer', width: '100%', marginTop: 10 }}>
                Abrir cámara del teléfono
                <input type="file" accept="video/*" capture="user" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setClip(f); setClipUrl(URL.createObjectURL(f)); } e.target.value = ''; }} />
              </label>
            </div>
          )}

          {canRecordHere() && !clip && !camOn && (
            <button className="btn pink" style={{ width: '100%' }} onClick={() => void openCamera()}>
              {session && !sesFirst ? 'Grabar otra toma' : 'Abrir cámara'}
            </button>
          )}

          {camOn && !clip && (session ? createPortal(<div className="ses-cam" role="dialog" aria-label={`Grabando: ${session.script.title}`}>{camera}</div>, document.body) : camera)}

          {clip && (
            <>
              <video src={clipUrl} controls playsInline style={{ width: '100%', maxHeight: '60vh', borderRadius: 24, background: '#14110E' }} />
              <p className="muted">
                {fmtSize(clip.size)} · se guardará en Drive &gt; Dailin Creates UGC &gt; 01 Material{session ? '' : <> &gt; {project.trim() || '…'}</>}
              </p>
              {savingNow && <progress value={saving} max={1} style={{ width: '100%' }} />}
              <div className="actions" style={{ marginTop: 8 }}>
                <button className="btn pink" disabled={savingNow} onClick={() => (session ? acceptTake() : void saveRecorded())}>
                  {session ? 'Usar esta toma' : savingNow ? 'Guardando…' : 'Guardar en Drive'}
                </button>
                <button className="btn ghost" disabled={savingNow} onClick={discard}>
                  Repetir
                </button>
              </div>
            </>
          )}
        </>
      )}

      {mode === 'upload' && (
        <>
          <label className="btn pink" style={{ cursor: 'pointer', width: '100%' }}>
            Elegir videos o fotos
            <input
              type="file"
              accept="video/*,image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                void onFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <p className="muted">Se guardan en el Drive del proyecto UGC y se renombran solos con fecha, hora y duración.</p>
        </>
      )}

      {jobs.length > 0 && (
        <ul className="list">
          {jobs.map((j, i) => (
            <li key={i}>
              {j.state === 'done' ? '✓ ' : j.state === 'error' ? '✕ ' : ''}
              {j.message ?? j.name}
              {j.state === 'working' && <progress value={j.progress} max={1} style={{ width: '100%' }} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

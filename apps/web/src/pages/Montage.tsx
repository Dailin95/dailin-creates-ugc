import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { connectDrive, downloadDriveFile, driveConnected } from '../lib/drive';
import { transcribeAudio, type Transcript } from '../lib/transcribe';
import { fmtDur } from '../lib/clipmeta';
import { autoSegments, stamp, wholeClip, type Seg } from '../lib/segments';
import { loadPrefs, pushPrefs } from '../lib/prefs';
import { useToast } from '../lib/toast';
import { autoEdit, drawHeadline, montageTime, type Check } from '../lib/autoedit';
import { CUSTOM_FONTS, DEFAULT_STYLE, FONT_LABELS, FORMATS, PRESETS, drawCaption, loadStyle, registerCustomFont, saveStyle, type SubStyle } from '../lib/substyle';
import { VideoCutout } from '../lib/segment';
import { LOOKS, loadBrand, saveBrand, withLook, type Brand, type Look } from '../lib/design';
import { captionForLook, drawLookHeadline } from '../lib/videolook';
import { decodeVoice, loadVoice, removeVoice, startMic, storeVoice, storeVoiceText, type Voice } from '../lib/voiceover';
import { deleteFile, listFiles, putFile } from '../lib/mediastore';

type Asset = { id: string; filename: string | null; drive_file_id: string | null; project_name: string | null; duration_seconds: number | null; thumbnail: string | null; transcript: Transcript | null };
type Item = { asset: Asset; url: string; segs: Seg[] };

/** Recorte de un clip sin voz: desde y hasta. Se aplica al soltar el dedo. */
function Trim({ seg, max, disabled, onDone }: { seg: Seg; max: number; disabled: boolean; onDone: (start: number, end: number, shown: number) => void }) {
  const [a, setA] = useState(seg.start);
  const [b, setB] = useState(seg.end);
  const GAP = 0.3;
  const doneA = () => a !== seg.start && onDone(a, b, a);
  const doneB = () => b !== seg.end && onDone(a, b, Math.max(a, b - 0.05));
  return (
    <div className="form">
      <label>
        Empieza en {a.toFixed(1)} s
        <input type="range" min={0} max={max} step={0.1} value={a} disabled={disabled} onChange={(e) => setA(Math.max(0, Math.min(Number(e.target.value), b - GAP)))} onPointerUp={doneA} onTouchEnd={doneA} onKeyUp={doneA} onBlur={doneA} />
      </label>
      <label>
        Termina en {b.toFixed(1)} s
        <input type="range" min={0} max={max} step={0.1} value={b} disabled={disabled} onChange={(e) => setB(Math.min(max, Math.max(Number(e.target.value), a + GAP)))} onPointerUp={doneB} onTouchEnd={doneB} onKeyUp={doneB} onBlur={doneB} />
      </label>
    </div>
  );
}

/** Duración real de un video ya bajado (para clips que se guardaron sin ese dato). */
function probeDuration(url: string): Promise<number> {
  return new Promise((res) => {
    const v = document.createElement('video');
    const end = (n: number) => {
      clearTimeout(timer);
      res(n);
    };
    const timer = setTimeout(() => end(0), 8000);
    v.preload = 'metadata';
    v.onloadedmetadata = () => end(Number.isFinite(v.duration) ? v.duration : 0);
    v.onerror = () => end(0);
    v.src = url;
  });
}

export function Montage() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [project, setProject] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const setMsg = (t: string) => {
    if (t) toast(t);
  };
  const [style, setStyle] = useState<SubStyle>(loadStyle);
  const [fmtId, setFmtId] = useState(() => loadPrefs().fmtId);
  const [fit, setFit] = useState<'cover' | 'contain'>(() => loadPrefs().fit);
  const [exporting, setExporting] = useState(false);
  const [outUrl, setOutUrl] = useState('');
  const [outName, setOutName] = useState('montaje.mp4');
  // Versiones del mismo video, cada una con otro gancho en pantalla.
  const [hooks, setHooks] = useState(['', '', '']);
  const [versions, setVersions] = useState<{ hook: string; url: string; name: string }[]>([]);
  const [verStep, setVerStep] = useState('');
  const [pieces, setPieces] = useState<{ id: string; title: string; hook: string | null; hooks_alt: string | null }[]>([]);
  const verHook = useRef<string | null>(null);
  const cancelled = useRef(false);
  const [headline, setHeadline] = useState('');
  const [brand, setBrandState] = useState<Brand>(loadBrand);
  const [headLook, setHeadLook] = useState<'look' | 'classic'>('look');
  const brandRef = useRef(brand);
  brandRef.current = brand;
  const headLookRef = useRef(headLook);
  headLookRef.current = headLook;
  function pickLook(k: Look) {
    const b = withLook(brand, k);
    setBrandState(b);
    saveBrand(b);
    setStyle(captionForLook(b));
    setHeadLook('look');
  }
  const [report, setReport] = useState<Check[]>([]);

  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const idx = useRef(-1);
  const showAt = useRef<{ i: number; t: number } | null>(null);
  const playing = useRef(false);
  const audio = useRef<{ el: HTMLVideoElement; ctx: AudioContext; dest: MediaStreamAudioDestinationNode; gain: GainNode } | null>(null);
  // Voz encima del montaje.
  const [params] = useSearchParams();
  const [voice, setVoice] = useState<Voice | null>(null);
  const [voiceMsg, setVoiceMsg] = useState('');
  const [voiceLang, setVoiceLang] = useState<'spanish' | 'english'>('spanish');
  const [recVoice, setRecVoice] = useState(false);
  const [clipVol, setClipVol] = useState(1);
  const voiceRef = useRef<Voice | null>(null);
  const voiceSegs = useRef<Seg[]>([]);
  const voicePlay = useRef<{ node: AudioBufferSourceNode; at: number } | null>(null);
  const mic = useRef<{ stop: () => Promise<Blob> } | null>(null);
  const recVoiceRef = useRef(false);
  const projectRef = useRef('');
  voiceRef.current = voice;
  projectRef.current = project;
  const recorder = useRef<MediaRecorder | null>(null);
  // Copias vivas para el bucle de dibujo (que no se vuelve a crear en cada cambio).
  const itemsRef = useRef<Item[]>([]);
  const styleRef = useRef(style);
  const fmtRef = useRef(FORMATS[0]);
  const fitRef = useRef(fit);
  const headlineRef = useRef('');
  const fmt = FORMATS.find((f) => f.id === fmtId) ?? FORMATS[0];
  itemsRef.current = items;
  styleRef.current = style;
  fmtRef.current = fmt;
  fitRef.current = fit;
  headlineRef.current = verHook.current ?? headline;

  // Letras que subiste (se guardan en este dispositivo) y recorte de persona para el texto detrás de ti.
  const [fontTick, setFontTick] = useState(0);
  const [moveText, setMoveText] = useState(false);
  const [cutMsg, setCutMsg] = useState('');
  const cutout = useRef<VideoCutout | null>(null);
  useEffect(() => {
    void listFiles('font').then(async (fs) => {
      for (const f of fs) await registerCustomFont(f.id, f.name, f.blob).catch(() => undefined);
      setFontTick((n) => n + 1);
    });
  }, []);
  useEffect(() => {
    if (style.layer !== 'behind' || cutout.current) return;
    const c = new VideoCutout();
    cutout.current = c;
    setCutMsg('Preparando el recorte de tu figura (la primera vez baja un archivo pequeño)…');
    void c.init().then(() => {
      if (c.failed) {
        cutout.current = null;
        setCutMsg('No se pudo preparar el recorte. Revisa tu internet y vuelve a elegir «Detrás de mí».');
      } else setCutMsg('Listo: el texto va detrás de ti.');
    });
  }, [style.layer]);
  async function addFont(file: File) {
    try {
      const f = await putFile('font', file.name.replace(/\.[^.]+$/, ''), file);
      await registerCustomFont(f.id, f.name, f.blob);
      up({ font: `custom:${f.id}` });
      setFontTick((n) => n + 1);
      toast('Letra agregada.');
    } catch {
      toast('Ese archivo de letra no se pudo leer. Usa .ttf, .otf o .woff.');
    }
  }
  async function removeFont(key: string) {
    const id = key.replace('custom:', '');
    await deleteFile(id).catch(() => undefined);
    delete CUSTOM_FONTS[key];
    if (style.font === key) up({ font: 'moderna' });
    setFontTick((n) => n + 1);
  }
  function dragText(e: RPointerEvent<HTMLCanvasElement>) {
    if (!moveText || (e.type === 'pointermove' && e.buttons === 0)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(96, Math.max(4, ((e.clientY - r.top) / r.height) * 100));
    up({ x: Math.round(x), y: Math.round(y) });
  }

  useEffect(() => {
    void supabase
      .from('media_assets')
      .select('id,filename,drive_file_id,project_name,duration_seconds,thumbnail,transcript')
      .eq('kind', 'video')
      .not('drive_file_id', 'is', null)
      .order('shot_at', { ascending: true })
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        const list = (data as Asset[] | null) ?? [];
        setAssets(list);
        // Viene de la Biblioteca con un proyecto elegido: deja todos sus clips marcados.
        const want = params.get('p');
        const ids = want ? list.filter((a) => a.project_name === want).map((a) => a.id) : [];
        if (want && ids.length) {
          setProject(want);
          setOrder(ids);
        }
      });
  }, []);

  useEffect(() => {
    void supabase.from('studio_pieces').select('id,title,hook,hooks_alt').not('hook', 'is', null).order('updated_at', { ascending: false }).limit(60).then(({ data }) => setPieces((data ?? []) as typeof pieces));
  }, []);

  // Solo se sueltan los videos que ya no se usan: al quitar una frase o recortar, los demás siguen vivos.
  useEffect(
    () => () => {
      const live = new Set(itemsRef.current.map((i) => i.url));
      items.forEach((i) => !live.has(i.url) && URL.revokeObjectURL(i.url));
    },
    [items]
  );
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);
  useEffect(() => saveStyle(style), [style]);

  useEffect(() => {
    voiceSegs.current = voice?.transcript ? autoSegments(voice.transcript, voice.buffer.duration) : [];
  }, [voice]);
  useEffect(() => {
    setVoice(null);
    setVoiceMsg('');
    setClipVol(1);
    if (!project) return undefined;
    let live = true;
    loadVoice(project)
      .then((v) => {
        if (!live || !v) return;
        setVoice(v);
        setClipVol(0);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [project]);
  useEffect(() => {
    if (audio.current) audio.current.gain.gain.value = clipVol;
  }, [clipVol]);
  // Al salir de la pantalla se sueltan el micrófono y el audio.
  useEffect(
    () => () => {
      void mic.current?.stop();
      void audio.current?.ctx.close();
      audio.current = null;
    },
    []
  );

  const projects = Array.from(new Set((assets ?? []).map((a) => a.project_name).filter((p): p is string => Boolean(p))));
  const inProject = (assets ?? []).filter((a) => a.project_name === project);
  const byId = (id: string) => assets?.find((a) => a.id === id);
  const keptOf = (it: Item) => it.segs.filter((s) => s.keep);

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

  async function prepare(ids: string[] = order, auto = false) {
    setError('');
    setReport([]);
    setMsg('');
    setOutUrl('');
    setItems([]);
    try {
      if (!driveConnected()) await connectDrive();
      const out: Item[] = [];
      // Lo que guardaste con «Guardar» en este proyecto: recortes, frases quitadas y titular.
      type Saved = { headline?: string; items?: { asset_id: string; segments: Seg[] }[] };
      const { data: old } = await supabase.from('video_projects').select('timeline').eq('timeline->>montage', 'true').eq('timeline->>project', project).maybeSingle();
      const saved = auto ? null : (old?.timeline as Saved | undefined);
      if (saved?.headline) setHeadline(saved.headline);
      let skipped = 0;
      for (let n = 0; n < ids.length; n++) {
        const a = byId(ids[n]);
        if (!a?.drive_file_id) {
          skipped++;
          continue;
        }
        setStatus(`Bajando clip ${n + 1} de ${ids.length}…`);
        const { data: prev } = await supabase.from('video_projects').select('timeline').eq('timeline->>asset_id', a.id).maybeSingle();
        const stored = saved?.items?.find((x) => x.asset_id === a.id)?.segments ?? (prev?.timeline as { segments?: Seg[] } | undefined)?.segments;
        const buf = await downloadDriveFile(a.drive_file_id);
        const url = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' }));
        let segs = stored && stored.length ? stored : a.transcript ? autoSegments(a.transcript, a.duration_seconds) : [];
        // Sin voz no hay frases que cortar: el clip entra completo.
        if (!segs.length) segs = wholeClip(a.duration_seconds ?? (await probeDuration(url)));
        out.push({ asset: a.duration_seconds ? a : { ...a, duration_seconds: await probeDuration(url) }, url, segs });
      }
      if (auto && out.length) {
        const res = autoEdit({ segs: out.map((it) => it.segs), durations: out.map((it) => it.asset.duration_seconds), fmt: FORMATS[0], skipped, base: captionForLook(brandRef.current) });
        out.forEach((it, i) => {
          it.segs = res.segs[i];
        });
        setStyle(res.style);
        setFmtId(FORMATS[0].id);
        setFit('cover');
        setHeadline(res.headline);
        setReport(res.checks);
      }
      setItems(out);
      setStatus('');
    } catch (e) {
      setStatus('');
      setError((e as Error).message);
    }
  }

  const total = items.reduce((a, it) => a + keptOf(it).reduce((x, s) => x + (s.end - s.start), 0), 0);

  // --- reproducción en secuencia (usa solo refs) ---
  function startClip(i: number) {
    const v = video.current;
    const it = itemsRef.current[i];
    if (!v || !it) return;
    const first = keptOf(it)[0];
    idx.current = i;
    const go = () => {
      v.currentTime = first ? first.start : 0;
      if (playing.current) void v.play();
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

  /** Conecta el sonido del video (y la voz) a los parlantes y a la exportación. Llamar desde un toque. */
  function ensureAudio() {
    const v = video.current;
    if (!v) return null;
    if (audio.current && audio.current.el !== v) {
      void audio.current.ctx.close();
      audio.current = null;
    }
    if (!audio.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaElementSource(v);
      const dest = ctx.createMediaStreamDestination();
      const gain = ctx.createGain();
      gain.gain.value = clipVol;
      src.connect(gain);
      gain.connect(dest);
      gain.connect(ctx.destination);
      audio.current = { el: v, ctx, dest, gain };
    }
    return audio.current;
  }

  function stopVoice() {
    const p = voicePlay.current;
    voicePlay.current = null;
    try {
      p?.node.stop();
    } catch { /* ya había terminado */ }
  }
  function startVoice() {
    const a = audio.current;
    if (!a || !voiceRef.current) return;
    const node = a.ctx.createBufferSource();
    node.buffer = voiceRef.current.buffer;
    node.connect(a.dest);
    node.connect(a.ctx.destination);
    node.start();
    voicePlay.current = { node, at: a.ctx.currentTime };
  }
  /** Segundo de la voz que suena ahora, o null si no está sonando. */
  function voiceTime(): number | null {
    return voicePlay.current && audio.current ? audio.current.ctx.currentTime - voicePlay.current.at : null;
  }

  function playAll() {
    stopVoice();
    if (video.current) video.current.muted = recVoiceRef.current;
    if (voiceRef.current || clipVol < 1 || audio.current) void ensureAudio()?.ctx.resume();
    playing.current = true;
    startClip(0);
  }

  async function takeVoice(blob: Blob) {
    const p = projectRef.current;
    const buffer = await decodeVoice(blob);
    setVoice({ blob, buffer, transcript: null });
    setClipVol(0);
    await storeVoice(p, blob).catch(() => setVoiceMsg('La voz quedó puesta, pero no se pudo guardar en este dispositivo. Exporta antes de salir.'));
  }
  async function recordVoice() {
    setError('');
    setVoiceMsg('');
    stopAll();
    try {
      mic.current = await startMic();
      recVoiceRef.current = true;
      setRecVoice(true);
      playAll();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function finishVoice() {
    const m = mic.current;
    if (!m) return;
    mic.current = null;
    stopAll();
    recVoiceRef.current = false;
    setRecVoice(false);
    if (video.current) video.current.muted = false;
    try {
      await takeVoice(await m.stop());
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function voiceFile(f: File) {
    setError('');
    setVoiceMsg('');
    stopAll();
    try {
      await takeVoice(f);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function dropVoice() {
    stopAll();
    setVoice(null);
    setClipVol(1);
    setVoiceMsg('');
    await removeVoice(project).catch(() => undefined);
  }
  async function captionVoice() {
    const v = voice;
    const p = project;
    if (!v) return;
    setError('');
    try {
      const t = await transcribeAudio(await v.blob.arrayBuffer(), voiceLang, setVoiceMsg);
      storeVoiceText(p, t);
      setVoice((cur) => (cur && cur.blob === v.blob ? { ...cur, transcript: t } : cur));
      setVoiceMsg(t.text ? 'Subtítulos listos.' : 'No se escuchó voz en el audio.');
    } catch (e) {
      setVoiceMsg('');
      setError((e as Error).message);
    }
  }

  function stopAll() {
    cancelled.current = true;
    playing.current = false;
    stopVoice();
    video.current?.pause();
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  }

  function tick() {
    const v = video.current;
    const it = itemsRef.current[idx.current];
    if (!v || !it || !playing.current || v.seeking || v.readyState < 2) return;
    if (voiceRef.current && !recVoiceRef.current && !voicePlay.current && !v.paused) startVoice();
    const t = v.currentTime;
    const inside = it.segs.find((s) => t >= s.start && t < s.end);
    if (inside && inside.keep && !v.ended) return;
    const next = it.segs.find((s) => s.keep && s.start > t);
    if (next) v.currentTime = next.start;
    else if (idx.current + 1 < itemsRef.current.length) startClip(idx.current + 1);
    else {
      if (!v.paused) v.pause();
      // Si la voz es más larga que los clips, se queda la última imagen hasta que termine.
      const vt = voiceTime();
      if (vt != null && voiceRef.current && vt < voiceRef.current.buffer.duration) return;
      playing.current = false;
      if (recorder.current && recorder.current.state !== 'inactive') setTimeout(() => recorder.current?.stop(), 500);
    }
  }

  function draw() {
    const c = canvas.current;
    const v = video.current;
    const g = c?.getContext('2d');
    if (!c || !v || !g) return;
    const { w: W, h: H } = fmtRef.current;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    g.fillStyle = '#0b0b0b';
    g.fillRect(0, 0, W, H);
    let vr: { x: number; y: number; w: number; h: number } | null = null;
    if (v.videoWidth) {
      const sx = W / v.videoWidth;
      const sy = H / v.videoHeight;
      const sc = fitRef.current === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
      const w = v.videoWidth * sc;
      const h = v.videoHeight * sc;
      g.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
      vr = { x: (W - w) / 2, y: (H - h) / 2, w, h };
    }
    const it = itemsRef.current[idx.current];
    if (it) {
      const t = v.currentTime;
      const seg = it.segs.find((s) => s.keep && t >= s.start && t < s.end);
      const vt = voiceTime();
      const said = vt == null ? undefined : voiceSegs.current.find((s) => vt >= s.start && vt < s.end);
      // Con voz encima, los subtítulos son los de la voz.
      if (said && vt != null) drawCaption(g, styleRef.current, said, vt, W, H);
      else if (seg && !voiceRef.current) drawCaption(g, styleRef.current, seg, t, W, H);
      if (seg && styleRef.current.layer === 'behind' && cutout.current && vr) {
        const person = cutout.current.frame(v, W, H, vr.x, vr.y, vr.w, vr.h);
        if (person) g.drawImage(person, 0, 0);
      }
      if (headlineRef.current.trim()) {
        const ht = montageTime(itemsRef.current, idx.current, t);
        if (headLookRef.current === 'look') drawLookHeadline(g, headlineRef.current, ht, W, H, brandRef.current);
        else drawHeadline(g, headlineRef.current, ht, W, H);
      }
    }
  }

  // Bucle: dibuja el cuadro con subtítulos y vigila los cortes en cada cuadro (no solo 4 veces por segundo).
  useEffect(() => {
    if (!items.length) return undefined;
    // Tras un recorte se muestra ese punto del clip; si no, el inicio del montaje.
    const at = showAt.current;
    showAt.current = null;
    const i0 = at && items[at.i] ? at.i : 0;
    idx.current = i0;
    const v = video.current;
    if (v) {
      v.src = items[i0].url;
      v.onloadedmetadata = () => {
        v.onloadedmetadata = null;
        const first = items[i0].segs.find((s) => s.keep);
        v.currentTime = at ? at.t : first ? first.start : 0;
      };
      v.load();
    }
    let id = 0;
    const loop = () => {
      tick();
      draw();
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [items]);

  async function saveDefaults() {
    const err = await pushPrefs({ ...loadPrefs(), fmtId, fit }, style);
    setMsg(err ? 'No se pudo guardar.' : 'Guardado: se usará siempre que abras Montaje.');
  }

  /** Deja el video quieto en el primer cuadro del montaje antes de grabar. */
  function cueStart(): Promise<void> {
    const v = video.current;
    playing.current = false;
    stopVoice();
    v?.pause();
    return new Promise((res) => {
      if (!v) return res();
      let done = false;
      const ok = () => {
        if (done) return;
        done = true;
        v.removeEventListener('seeked', ok);
        res();
      };
      v.addEventListener('seeked', ok);
      setTimeout(ok, 1500);
      startClip(0);
    });
  }

  /** Graba el montaje una vez. Devuelve null si se paró a la mitad. */
  async function record(suffix: string): Promise<{ url: string; name: string; mb: string } | null> {
    const v = video.current;
    const c = canvas.current;
    if (!v || !c) return null;
    const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const mime = typeof MediaRecorder === 'undefined' ? undefined : types.find((x) => MediaRecorder.isTypeSupported(x));
    if (!mime) throw new Error('Este navegador no puede grabar el video. Usa Safari actualizado.');
    // Lo que pide permiso del navegador va primero, dentro del toque.
    v.muted = false;
    const snd = ensureAudio();
    if (!snd) return null;
    await snd.ctx.resume();
    await cueStart();
    if (cancelled.current) return null;
    const stream = c.captureStream(30);
    snd.dest.stream.getAudioTracks().forEach((x) => stream.addTrack(x));
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: fmt.w >= 1920 ? 20_000_000 : 16_000_000, audioBitsPerSecond: 192_000 });
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    recorder.current = mr;
    return new Promise((res, rej) => {
      mr.onerror = () => rej(new Error('La grabación se detuvo. Intenta de nuevo.'));
      mr.onstop = () => {
        stream.getVideoTracks().forEach((x) => x.stop());
        if (cancelled.current) return res(null);
        const blob = new Blob(chunks, { type: mime.split(';')[0] });
        res({ url: URL.createObjectURL(blob), name: `${project || 'montaje'}_${fmt.id}${suffix}.${ext}`, mb: (blob.size / 1048576).toFixed(1) });
      };
      mr.start(1000);
      playing.current = true;
      v.play().catch((e: Error) => {
        cancelled.current = true;
        if (mr.state !== 'inactive') mr.stop();
        rej(e);
      });
    });
  }

  async function exportMp4() {
    if (!items.length || exporting) return;
    setError('');
    setOutUrl('');
    cancelled.current = false;
    setExporting(true);
    try {
      const out = await record('');
      if (out) {
        setOutName(out.name);
        setOutUrl(out.url);
        setMsg(`Listo (${fmt.note}): ${out.mb} MB. Toca "Guardar video".`);
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setExporting(false);
  }

  /** Exporta una versión por cada gancho escrito, una después de otra. */
  async function exportVersions() {
    const list = hooks.map((h) => h.trim()).filter(Boolean);
    if (!items.length || exporting || !list.length) return;
    setError('');
    versions.forEach((x) => URL.revokeObjectURL(x.url));
    setVersions([]);
    cancelled.current = false;
    setExporting(true);
    try {
      for (let i = 0; i < list.length; i++) {
        setVerStep(`Grabando versión ${i + 1} de ${list.length}…`);
        verHook.current = list[i];
        headlineRef.current = list[i];
        const out = await record(`_v${i + 1}`);
        if (!out) break;
        setVersions((x) => [...x, { hook: list[i], url: out.url, name: out.name }]);
      }
      if (!cancelled.current) setMsg('Tus versiones están listas para guardar.');
    } catch (e) {
      setError((e as Error).message);
    }
    verHook.current = null;
    headlineRef.current = headline;
    setVerStep('');
    setExporting(false);
  }

  function useHooksFrom(id: string) {
    const p = pieces.find((x) => x.id === id);
    if (!p) return;
    const alt = (p.hooks_alt ?? '').split('\n').map((x) => x.replace(/^[-•\d.\s]+/, '').trim()).filter(Boolean);
    const all = Array.from(new Set([p.hook?.trim() ?? '', ...alt])).filter(Boolean).slice(0, 3);
    setHooks([0, 1, 2].map((i) => all[i] ?? ''));
  }

  async function saveOut(url = outUrl, name = outName) {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], name, { type: blob.type });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch {
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
  }

  function srt() {
    if (voice) return voiceSegs.current.map((s, i) => `${i + 1}\n${stamp(s.start)} --> ${stamp(s.end)}\n${s.text}\n`).join('\n');
    let off = 0;
    let n = 0;
    const lines: string[] = [];
    for (const it of items)
      for (const s of keptOf(it)) {
        const a = off;
        off += s.end - s.start;
        if (s.text.trim()) lines.push(`${++n}\n${stamp(a)} --> ${stamp(off)}\n${s.text}\n`);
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
      timeline: { montage: true, project, items: items.map((it) => ({ asset_id: it.asset.id, segments: it.segs })), style, headline },
      subtitles: (voice ? voiceSegs.current : items.flatMap(keptOf)).filter((s) => s.text.trim()).map((s) => ({ text: s.text }))
    };
    const { data: prev } = await supabase.from('video_projects').select('id').eq('timeline->>montage', 'true').eq('timeline->>project', project).maybeSingle();
    const { error: e } = prev?.id ? await supabase.from('video_projects').update(row).eq('id', prev.id) : await supabase.from('video_projects').insert(row);
    if (e) setError(e.message);
    else setMsg('Montaje guardado.');
  }

  const patch = (i: number, k: number, keep: boolean) =>
    setItems((its) => its.map((it, a) => (a === i ? { ...it, segs: it.segs.map((s, b) => (b === k ? { ...s, keep } : s)) } : it)));
  function trim(i: number, start: number, end: number, shown: number) {
    stopAll();
    showAt.current = { i, t: shown };
    setItems((its) => its.map((it, a) => (a === i ? { ...it, segs: [{ ...it.segs[0], start, end }] } : it)));
  }
  const up = (p: Partial<SubStyle>) => setStyle((s) => ({ ...s, ...p }));
  function autoEditAll() {
    const ids = inProject.map((a) => a.id);
    setOrder(ids);
    void prepare(ids, true);
  }
  const chip = (on: boolean) => (on ? 'btn dark small' : 'btn ghost small');

  return (
    <>
      <h1 className="h1">Montaje</h1>
      <p className="lead">Toca “Editar por mí” y se encarga: junta los clips, quita silencios y muletillas, pone subtítulos y titular, y revisa todo. Los clips sin voz entran completos y les puedes poner tu voz encima. Luego lo ajustas a tu gusto.</p>
      {error && <div className="error">{error}</div>}
      {assets === null && !error && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
      {assets?.length === 0 && <div className="empty">Primero sube tus clips en la Biblioteca.</div>}

      {assets && assets.length > 0 && (
        <div className="card form">
          <label>
            Proyecto
            <select
              value={project}
              disabled={recVoice || exporting}
              onChange={(e) => {
                stopAll();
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
                    {a.thumbnail && <img src={a.thumbnail} alt="" style={{ width: 44, height: 60, objectFit: 'cover', borderRadius: 8 }} />}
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
          {project && inProject.length === 0 && <p className="muted">Este proyecto no tiene videos.</p>}
          {project && inProject.length > 0 && (
            <button className="btn pink" disabled={exporting || recVoice} onClick={autoEditAll}>
              Editar por mí ({inProject.length} clips)
            </button>
          )}
          {order.length > 0 && (
            <button className="btn dark" disabled={exporting || recVoice} onClick={() => void prepare()}>
              Preparar montaje ({order.length} clips)
            </button>
          )}
          {status && <p className="muted">{status}</p>}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="card" style={{ padding: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>Tamaño del video</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {FORMATS.map((f) => (
                <button key={f.id} className={chip(f.id === fmtId)} disabled={exporting} onClick={() => setFmtId(f.id)}>
                  {f.label}
                  <br />
                  <small>{f.note}</small>
                </button>
              ))}
            </div>
            <div className="actions" style={{ flexWrap: 'wrap', marginTop: 8 }}>
              <button className={chip(fit === 'cover')} disabled={exporting} onClick={() => setFit('cover')}>
                Llenar el cuadro
              </button>
              <button className={chip(fit === 'contain')} disabled={exporting} onClick={() => setFit('contain')}>
                Ajustar (con barras)
              </button>
            </div>
          </div>

          <div className="card sticky-preview" style={{ padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <canvas
                ref={canvas}
                onPointerDown={(e) => {
                  if (moveText) e.currentTarget.setPointerCapture(e.pointerId);
                  dragText(e);
                }}
                onPointerMove={dragText}
                style={{ maxWidth: '100%', maxHeight: 'min(40vh, 460px)', borderRadius: 14, background: '#000', touchAction: moveText ? 'none' : 'auto', outline: moveText ? '3px solid #e6247c' : 'none' }}
              />
            </div>
            <video ref={video} playsInline preload="auto" style={{ position: 'absolute', width: 2, height: 2, opacity: 0, pointerEvents: 'none' }} />
            <p className="muted">Montaje total: {fmtDur(total)} · {items.length} clips</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" disabled={exporting || recVoice} onClick={playAll}>
                Ver el montaje
              </button>
              <button className="btn ghost small" disabled={recVoice} onClick={stopAll}>
                Parar
              </button>
              <button className="btn dark small" onClick={() => void save()}>
                Guardar
              </button>
              <button className="btn ghost small" onClick={() => void copy(srt())}>
                Copiar .srt
              </button>
            </div>
          </div>

          <div className="card form">
            <h2>Tu voz encima</h2>
            <p className="muted">Toca Grabar y habla mientras ves el montaje, o sube una nota de voz. El sonido de los clips se apaga solo.</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {recVoice ? (
                <button className="btn dark small" onClick={() => void finishVoice()}>
                  Terminar grabación
                </button>
              ) : (
                <>
                  <button className="btn pink small" disabled={exporting} onClick={() => void recordVoice()}>
                    {voice ? 'Grabar otra vez' : 'Grabar mi voz'}
                  </button>
                  <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                    Subir audio
                    <input type="file" accept="audio/*,.m4a,.mp3,.wav" style={{ display: 'none' }} disabled={exporting} onChange={(e) => { const f = e.target.files?.[0]; if (f) void voiceFile(f); e.target.value = ''; }} />
                  </label>
                  {voice && (
                    <button className="btn ghost small" disabled={exporting} onClick={() => void dropVoice()}>
                      Quitar voz
                    </button>
                  )}
                </>
              )}
            </div>
            {recVoice && <p className="muted">Grabando. El video va sin sonido para que solo entre tu voz.</p>}
            {voice && !recVoice && (
              <>
                <p className="muted">
                  Tu voz dura {fmtDur(voice.buffer.duration)} y los clips {fmtDur(total)}. Toca «Ver el montaje» para oírla con el video.
                  {voice.buffer.duration > total + 1 && ' La última imagen se queda fija hasta que termines de hablar; agrega otro clip si no lo quieres así.'}
                </p>
                <label>
                  Idioma de tu voz
                  <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value as 'spanish' | 'english')}>
                    <option value="spanish">Español</option>
                    <option value="english">English</option>
                  </select>
                </label>
                <button className="btn dark small" disabled={exporting} onClick={() => void captionVoice()}>
                  {voice.transcript ? 'Volver a hacer los subtítulos' : 'Poner subtítulos de mi voz'}
                </button>
              </>
            )}
            {voiceMsg && <p className="muted">{voiceMsg}</p>}
            <label>
              Sonido original de los clips: {Math.round(clipVol * 100)}%
              <input type="range" min={0} max={1} step={0.05} value={clipVol} onChange={(e) => setClipVol(Number(e.target.value))} />
            </label>
          </div>

          {report.length > 0 && (
            <div className="card">
              <h2 className="ov-h">Revisión final</h2>
              {report.map((c) => (
                <p key={c.text} style={{ margin: '6px 0' }}>
                  {c.ok ? '✓' : '!'} {c.text}
                </p>
              ))}
              <p className="muted">Todo se puede cambiar abajo antes de exportar.</p>
            </div>
          )}

          <div className="card form">
            <label>
              Titular grande (primeros 3 segundos)
              <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Déjalo vacío para no poner titular" />
            </label>
            <p className="muted">Estilo del video (titular y subtítulos), sacado de tus referencias</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {(Object.keys(LOOKS) as Look[]).map((k) => (
                <button key={k} className={headLook === 'look' && brand.look === k ? 'btn dark small' : 'btn ghost small'} onClick={() => pickLook(k)}>
                  {LOOKS[k].label}
                </button>
              ))}
              <button className={headLook === 'classic' ? 'btn dark small' : 'btn ghost small'} onClick={() => setHeadLook('classic')}>
                Titular clásico
              </button>
            </div>
            <p className="muted">Es el mismo estilo de tus portadas y carruseles. «Editar por mí» ya lo usa.</p>
          </div>

          <details className="card form" open>
            <summary style={{ fontWeight: 700 }}>Estilo de subtítulos</summary>
            <p className="muted">Se ve al instante en el cuadro de arriba.</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <button key={p.name} className="btn ghost small" onClick={() => setStyle(p.style)}>
                  {p.name}
                </button>
              ))}
              <button className="btn ghost small" onClick={() => setStyle(DEFAULT_STYLE)}>
                Restablecer
              </button>
            </div>
            <label>
              Letra
              <select value={style.font} onChange={(e) => up({ font: e.target.value as SubStyle['font'] })}>
                {Object.entries(FONT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
                {Object.entries(CUSTOM_FONTS).map(([k, v]) => (
                  <option key={k} value={k} data-t={fontTick}>
                    Mía: {v.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                Subir mi letra
                <input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void addFont(f); e.target.value = ''; }} />
              </label>
              {style.font.startsWith('custom:') && (
                <button className="btn ghost small" onClick={() => void removeFont(style.font)}>
                  Quitar esta letra
                </button>
              )}
            </div>
            <label>
              Tamaño
              <input type="range" min={3} max={10} step={0.2} value={style.size} onChange={(e) => up({ size: Number(e.target.value) })} />
            </label>
            <label>
              Posición (arriba ↔ abajo)
              <input type="range" min={8} max={94} step={1} value={style.y} onChange={(e) => up({ y: Number(e.target.value) })} />
            </label>
            <label>
              Capa
              <select value={style.layer} onChange={(e) => up({ layer: e.target.value as SubStyle['layer'] })}>
                <option value="front">Delante de mí</option>
                <option value="behind">Detrás de mí</option>
              </select>
            </label>
            {style.layer === 'behind' && cutMsg && <p className="muted">{cutMsg} Funciona mejor con una sola persona al frente. Si el celular va lento, prueba primero con un clip corto.</p>}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={chip(moveText)} onClick={() => setMoveText((m) => !m)}>
                {moveText ? 'Listo, dejar de mover' : 'Mover texto con el dedo'}
              </button>
              <button className="btn ghost small" onClick={() => up({ x: 50 })}>
                Centrar
              </button>
            </div>
            {moveText && <p className="muted">Arrastra sobre el cuadro de arriba: el texto va donde pongas el dedo.</p>}
            <label>
              Efecto
              <select value={style.effect} onChange={(e) => up({ effect: e.target.value as SubStyle['effect'] })}>
                <option value="none">Ninguno</option>
                <option value="pop">Pop (aparece con rebote)</option>
                <option value="karaoke">Karaoke (palabra por palabra)</option>
                <option value="fade">Aparece suave</option>
                <option value="type">Máquina (palabra a palabra)</option>
                <option value="marker">Marcador (resalta la palabra)</option>
              </select>
            </label>
            <div className="row">
              <label style={{ flex: 1 }}>
                Color del texto
                <input type="color" value={style.color} onChange={(e) => up({ color: e.target.value })} style={{ width: '100%', height: 44 }} />
              </label>
              <label style={{ flex: 1 }}>
                Color de la palabra activa
                <input type="color" value={style.hl} onChange={(e) => up({ hl: e.target.value })} style={{ width: '100%', height: 44 }} />
              </label>
            </div>
            <label>
              Fondo
              <select value={style.bgMode} onChange={(e) => up({ bgMode: e.target.value as SubStyle['bgMode'], bgOp: e.target.value !== 'none' && style.bgOp === 0 ? 0.8 : style.bgOp })}>
                <option value="none">Sin fondo</option>
                <option value="pill">Burbuja</option>
                <option value="bar">Barra de lado a lado</option>
                <option value="box">Caja recta</option>
              </select>
            </label>
            {style.bgMode !== 'none' && (
              <>
                <label>
                  Color del fondo
                  <input type="color" value={style.bgColor} onChange={(e) => up({ bgColor: e.target.value })} style={{ width: '100%', height: 44 }} />
                </label>
                <label>
                  Transparencia del fondo
                  <input type="range" min={0.1} max={1} step={0.05} value={style.bgOp} onChange={(e) => up({ bgOp: Number(e.target.value) })} />
                </label>
              </>
            )}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={chip(style.outline)} onClick={() => up({ outline: !style.outline })}>
                Contorno negro
              </button>
              <button className={chip(style.shadow)} onClick={() => up({ shadow: !style.shadow })}>
                Sombra
              </button>
              <button className={chip(style.upper)} onClick={() => up({ upper: !style.upper })}>
                MAYÚSCULAS
              </button>
            </div>
            <div className="actions" style={{ marginTop: 14 }}>
              <button className="btn dark small" onClick={() => void saveDefaults()}>
                Usar como mi tamaño y estilo de siempre
              </button>
            </div>
          </details>

          <div className="card" style={{ padding: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>Descargar: {fmt.label} ({fmt.note})</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={`btn pink small${exporting ? ' busy' : ''}`} disabled={exporting || recVoice} onClick={() => void exportMp4()}>
                {exporting ? 'Grabando…' : 'Exportar video (MP4)'}
              </button>
              {outUrl && (
                <button className="btn dark small" onClick={() => void saveOut()}>
                  Guardar video
                </button>
              )}
            </div>
            {exporting && <p className="muted">Grabando con subtítulos. Dura lo mismo que el video. Deja la pantalla abierta y no cambies de app.</p>}
            <p className="muted">Para otro tamaño: elígelo arriba y vuelve a exportar.</p>
          </div>

          <div className="card form">
            <h2>3 versiones, 3 ganchos</h2>
            <p className="muted">El mismo video con otro titular al inicio. Publica cada una y mira cuál funciona mejor.</p>
            {pieces.length > 0 && (
              <label>
                Traer los ganchos de una pieza
                <select defaultValue="" disabled={exporting} onChange={(e) => useHooksFrom(e.target.value)}>
                  <option value="">Elige una pieza…</option>
                  {pieces.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </label>
            )}
            {hooks.map((h, i) => (
              <label key={i}>
                Gancho {i + 1}
                <input value={h} maxLength={70} disabled={exporting} onChange={(e) => setHooks((x) => x.map((y, k) => (k === i ? e.target.value : y)))} />
              </label>
            ))}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={`btn pink small${verStep ? ' busy' : ''}`} disabled={exporting || recVoice || !hooks.some((h) => h.trim())} onClick={() => void exportVersions()}>
                {verStep || `Crear ${hooks.filter((h) => h.trim()).length || 3} versiones`}
              </button>
              {verStep && <button type="button" className="btn ghost small" onClick={stopAll}>Parar</button>}
            </div>
            {verStep && <p className="muted">Cada versión tarda lo que dura el video. Deja la pantalla abierta.</p>}
            {versions.map((x, i) => (
              <div className="row" key={x.url}>
                <span style={{ wordBreak: 'normal' }}><b>Versión {i + 1}</b><br />{x.hook}</span>
                <button type="button" className="btn dark small" onClick={() => void saveOut(x.url, x.name)}>Guardar video</button>
              </div>
            ))}
          </div>

          {items.map((it, i) => (
            <details className="card" key={it.asset.id}>
              <summary style={{ fontWeight: 700 }}>
                {i + 1}. {it.asset.filename}
              </summary>
              <div className="list" style={{ marginTop: 8 }}>
                {it.segs.map((s, k) => (
                  <div className="row" key={k} style={{ opacity: s.keep ? 1 : 0.45 }}>
                    <input type="checkbox" checked={s.keep} onChange={(e) => patch(i, k, e.target.checked)} aria-label="Conservar" style={{ width: 24, height: 24 }} />
                    <small style={{ margin: 0 }}>{fmtDur(s.start)}</small>
                    <span>{s.text || 'Clip sin voz'}</span>
                  </div>
                ))}
              </div>
              {it.segs.length === 1 && !it.segs[0].text && (
                <Trim key={`${it.url}-${it.segs[0].start}-${it.segs[0].end}`} seg={it.segs[0]} max={it.asset.duration_seconds ?? it.segs[0].end} disabled={exporting || recVoice} onDone={(a, b, shown) => trim(i, a, b, shown)} />
              )}
            </details>
          ))}
        </>
      )}
    </>
  );
}

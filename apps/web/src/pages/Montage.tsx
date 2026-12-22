import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import './montage.css';
import './terminados.css';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ensureFinalsFolder, ensureProjectFolder, uploadFile } from '../lib/drive';
import { NEEDS_DRIVE, ensureDrive, getClip, inPool, putClip } from '../lib/clipcache';
import { FINAL_COLS, draftOf, editOfFinal, saveEdit, type Edit, type Final } from '../lib/edits';
import { transcribeAudio, type Transcript } from '../lib/transcribe';
import { fmtDur, isLowRes } from '../lib/clipmeta';
import { autoSegments, giveTime, readSecs, segLen, speedOf, splitWords, stamp, wholeClip, type Seg } from '../lib/segments';
import { ShotEditor, type ShotRef } from '../components/ShotEditor';
import { sharpen } from '../lib/sharpen';
import { loadPrefs, pushPrefs } from '../lib/prefs';
import { useToast } from '../lib/toast';
import { autoEdit, drawHeadline, montageTime, type Check } from '../lib/autoedit';
import { CUSTOM_FONTS, DEFAULT_STYLE, FONT_LABELS, FORMATS, HOLD, PACES, PRESETS, drawCaption, loadStyle, registerCustomFont, saveStyle, type SubStyle } from '../lib/substyle';
import { renderMontage } from '../lib/render';
import { VideoCutout } from '../lib/segment';
import { LOOKS, loadBrand, saveBrand, withLook, type Brand, type Look } from '../lib/design';
import { captionForLook, drawLookHeadline } from '../lib/videolook';
import { decodeVoice, loadVoice, removeVoice, startMic, storeVoice, storeVoiceText, type Voice } from '../lib/voiceover';
import { deleteFile, listFiles, putFile } from '../lib/mediastore';
import { drawWithFx, frameFx, shotAt, type FxMode, type Kind } from '../lib/motion';
import { dropRetakes, loudness, snapToSound, trimBroll } from '../lib/cleancut';
import { openClip } from '../lib/render';
import { LAYOUTS, journalGeom, decorate, isStep, keepsPerson, listTotal, newMem, placeFrame, stepLabel, type Layout, type Mem } from '../lib/layouts';
import { OUTRO, TEXTURES, TRANSITIONS, newMotionMem, outro, texture, transition, type MotionMem, type Texture, type Transition } from '../lib/vmotion';
import { LH, LW, drawScan, drawVoice } from '../lib/livehud';
import { bestMoment, speakSecs, type Moment } from '../lib/bestshots';
import { TALK, timeline, type ScriptLine } from '../lib/prompter';
import { VoiceCoach } from '../components/VoiceCoach';
import { VoiceScript } from '../components/VoiceScript';
import { RECIPES, detectType, recipeOf, type Recipe, type VideoType } from '../lib/recipes';
import { PIECE_COLS, createPieceFor, hooksOf, linkPiece, pieceFor, scriptLines, type LinkPiece } from '../lib/projectLink';

type Asset = { id: string; filename: string | null; drive_file_id: string | null; project_name: string | null; duration_seconds: number | null; thumbnail: string | null; transcript: Transcript | null; clip_type?: string | null; width?: number | null; height?: number | null };
type Item = { asset: Asset; blob: Blob; url: string; segs: Seg[]; bestT?: number; still?: HTMLCanvasElement };
type Out = { file: File; url: string };
const ASSET_COLS = 'id,filename,drive_file_id,project_name,duration_seconds,thumbnail,transcript,clip_type,width,height';

/** Foto de la mejor toma de una escena (para el diario y la portada del video terminado). */
async function stillOf(it: Item): Promise<HTMLCanvasElement | undefined> {
  const k = it.segs.find((sg) => sg.keep);
  const t = it.bestT ?? (k ? (k.start + k.end) / 2 : 0.5);
  let still: HTMLCanvasElement | undefined;
  try {
    const src = await openClip({ blob: it.blob, url: it.url, name: it.asset.filename ?? '', segs: [] }, 360, 450, 'cover');
    try {
      for await (const fr of src.at([t])) {
        if (!fr) continue;
        still = document.createElement('canvas');
        still.width = 360;
        still.height = 450;
        still.getContext('2d')!.drawImage(fr, 0, 0);
      }
    } finally {
      src.close();
    }
  } catch { /* sin foto para esa escena */ }
  return still;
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

const PACE_KEY = 'dc_sub_pace_v1';
function loadPace(): number {
  try {
    const n = Number(localStorage.getItem(PACE_KEY));
    if (n >= 0.2 && n <= 5) return n;
  } catch { /* sin almacenamiento */ }
  return HOLD;
}
/** Nitidez de una toma: la que elegiste, o un toque leve (más si el clip llegó en baja calidad). */
const sharpOf = (it: Item, s: Seg | undefined) => s?.sharp ?? (isLowRes(it.asset) ? 0.6 : 0.25);

const pickLookStyle = (b: SubStyle): Partial<SubStyle> => ({ font: b.font, color: b.color, hl: b.hl, bgMode: b.bgMode, bgColor: b.bgColor, bgOp: b.bgOp, outline: b.outline, shadow: b.shadow });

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
  // Ritmo de los subtítulos: cuánto se queda cada grupo de palabras.
  const [pace, setPace] = useState(loadPace);
  const paceRef = useRef(pace);
  paceRef.current = pace;
  useEffect(() => {
    try {
      localStorage.setItem(PACE_KEY, String(pace));
    } catch { /* sin almacenamiento */ }
  }, [pace]);
  // Editor toma por toma.
  const [sel, setSel] = useState<ShotRef | null>(null);
  const soft = useRef(false);
  const solo = useRef<ShotRef | null>(null);
  const past = useRef<{ items: Item[]; what: string; at: number }[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [fmtId, setFmtId] = useState(() => loadPrefs().fmtId);
  const [fit, setFit] = useState<'cover' | 'contain'>(() => loadPrefs().fit);
  const [exporting, setExporting] = useState(false);
  const [out, setOut] = useState<Out | null>(null);
  const [prog, setProg] = useState(0);
  const exportingRef = useRef(false);
  // Versiones del mismo video, cada una con otro gancho en pantalla.
  const [hooks, setHooks] = useState(['', '', '']);
  const [versions, setVersions] = useState<(Out & { hook: string })[]>([]);
  const [verStep, setVerStep] = useState('');
  const [pieces, setPieces] = useState<LinkPiece[]>([]);
  const [fx, setFx] = useState<FxMode>('auto');
  const fxRef = useRef(fx);
  fxRef.current = fx;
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
  // Edición abierta desde «Videos terminados» (o lo que dejaste a medias) y guardado automático.
  const openedRef = useRef<Edit | null>(null);
  const fromFinal = useRef<string | null>(null);
  const voiceSaved = useRef<Blob | null>(null);
  const baseline = useRef('');
  const [editing, setEditing] = useState<{ title: string; final: boolean; flat: boolean } | null>(null);
  const [draft, setDraft] = useState<{ edit: Edit; at: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const [autoMsg, setAutoMsg] = useState('');
  // Guion para grabar tu voz (null = las frases de tus tomas) y qué tan rápido hablas (palabras por segundo).
  const [script, setScript] = useState<ScriptLine[] | null>(null);
  const [talk, setTalk] = useState(TALK);
  // Teleprompter abierto: la hora en que empezó manda sobre el video, así la voz cae en su lugar.
  const [coach, setCoach] = useState<'practice' | 'record' | null>(null);
  const coachAt = useRef<number | null>(null);
  const ready = useRef(-1);
  // Sala de edición en vivo: lo que «Editar por mí» va mirando y decidiendo, clip por clip.
  type LiveClip = { name: string; thumb: string | null; state: 'wait' | 'work' | 'ok' | 'voice' | 'out'; note: string; len: number };
  const [live, setLive] = useState<LiveClip[] | null>(null);
  const [liveDone, setLiveDone] = useState(false);
  const liveCanvas = useRef<HTMLCanvasElement>(null);
  const liveUp = (i: number, patch: Partial<LiveClip>) => setLive((l) => l && l.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  // Tipo de video: decide qué Skills sigue «Editar por mí» (ver lib/recipes.ts).
  const [vtype, setVtype] = useState<VideoType | null>(null);
  // Diseño del cuadro (pantalla dividida, cristal, diario, producto, datos).
  const [layout, setLayout] = useState<Layout>('full');
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const viewMem = useRef<Mem>(newMem());
  const renderMem = useRef<Mem>(newMem());
  // Movimiento de la Biblioteca de Motion: transición entre tomas, textura y cierre con tu usuario.
  const [trans, setTrans] = useState<Transition>('none');
  const [tex, setTex] = useState<Texture>('none');
  const [withOutro, setWithOutro] = useState(false);
  const transRef = useRef(trans);
  transRef.current = trans;
  const texRef = useRef(tex);
  texRef.current = tex;
  const outroRef = useRef(withOutro);
  outroRef.current = withOutro;
  const viewMotion = useRef<MotionMem>(newMotionMem());
  const totalRef = useRef(0);
  const renderMotion = useRef<MotionMem>(newMotionMem());
  /** Aplica la receta a lo que ya está en pantalla: efectos, subtítulos y estilo (sin cambiar tu estilo guardado). */
  function applyRecipe(r: Recipe) {
    setVtype(r.id);
    setFx(r.fx);
    setLayout(r.layout);
    setTrans(r.transition);
    setTex(r.texture);
    viewMem.current = newMem();
    viewMotion.current = newMotionMem();
    setStyle((st) => {
      return { ...st, ...(r.look ? pickLookStyle(captionForLook(withLook(brandRef.current, r.look))) : {}), effect: r.effect };
    });
    if (r.look) {
      setBrandState((b) => withLook(b, r.look as Look));
      setHeadLook('look');
    }
  }

  // Dos reproductores: mientras uno suena, el otro ya tiene listo el clip que sigue.
  const vids = useRef<(HTMLVideoElement | null)[]>([null, null]);
  const act = useRef(0);
  const cur = () => vids.current[act.current];
  const drawn = useRef(false);
  const clean = useRef(document.createElement('canvas'));
  const canvas = useRef<HTMLCanvasElement>(null);
  const idx = useRef(-1);
  const showAt = useRef<{ i: number; t: number } | null>(null);
  const playing = useRef(false);
  const audio = useRef<{ el: HTMLVideoElement; ctx: AudioContext; gain: GainNode } | null>(null);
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
  const mic = useRef<{ begin: () => void; stop: () => Promise<Blob> } | null>(null);
  const recVoiceRef = useRef(false);
  const projectRef = useRef('');
  voiceRef.current = voice;
  projectRef.current = project;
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
  // Stickers y fotos para el diario: los subes tú y quedan guardados en este dispositivo.
  const [stickers, setStickers] = useState<{ id: string; url: string; img: HTMLImageElement }[]>([]);
  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;
  useEffect(() => {
    void listFiles('img').then(async (fs) => {
      const mine = fs.filter((f) => f.name.startsWith('diario:'));
      const out: { id: string; url: string; img: HTMLImageElement }[] = [];
      for (const f of mine) {
        const url = URL.createObjectURL(f.blob);
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => undefined);
        out.push({ id: f.id, url, img });
      }
      setStickers(out);
    });
  }, []);
  async function addStickers(files: File[]) {
    const added: { id: string; url: string; img: HTMLImageElement }[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const f = await putFile('img', `diario:${file.name}`, file);
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => undefined);
      added.push({ id: f.id, url, img });
    }
    setStickers((s) => [...added, ...s]);
    if (added.length) toast(added.length === 1 ? 'Sticker agregado.' : `${added.length} stickers agregados.`);
  }
  async function removeSticker(id: string) {
    await deleteFile(id);
    setStickers((s) => s.filter((x) => x.id !== id));
  }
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
      .select(ASSET_COLS)
      .eq('is_final', false)
      .eq('kind', 'video')
      .not('drive_file_id', 'is', null)
      .is('archived_at', null)
      .order('shot_at', { ascending: true })
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        const list = (data as Asset[] | null) ?? [];
        setAssets(list);
        // Viene de la Biblioteca con un proyecto elegido: deja todos sus clips marcados.
        const want = params.get('v') ? null : params.get('p');
        const ids = want ? list.filter((a) => a.project_name === want).map((a) => a.id) : [];
        if (want && ids.length) {
          setProject(want);
          setOrder(ids);
        }
      });
  }, []);

  useEffect(() => {
    void loadPieces();
  }, []);
  async function loadPieces() {
    const { data } = await supabase.from('studio_pieces').select(PIECE_COLS).neq('status', 'published').order('updated_at', { ascending: false }).limit(120);
    setPieces((data ?? []) as LinkPiece[]);
  }
  const linked = pieceFor(project, pieces);
  const linkedRef = useRef(linked);
  linkedRef.current = linked;
  // Al elegir un proyecto con pieza conectada, sus ganchos llegan solos.
  useEffect(() => {
    const h = hooksOf(linked);
    if (h.length && !openedRef.current) setHooks([0, 1, 2].map((i) => h[i] ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked?.id]);
  async function connectPiece(id: string) {
    try {
      if (id === 'new') await createPieceFor(project);
      else if (id) await linkPiece(id, project);
      await loadPieces();
      toast(id === 'new' ? `Creé la pieza «${project}». Escribe sus ganchos en Publicaciones.` : 'Pieza conectada: sus ganchos y su guion ya están aquí.');
    } catch {
      toast('No se pudo conectar.', 'error');
    }
  }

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
    // Al abrir una edición guardada, su voz viene con ella.
    if (project && openedRef.current?.project === project) return undefined;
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
    dropOut();
    setItems([]);
    clearShots();
    // Empezar de nuevo con «Editar por mí» es otro video, no un arreglo del que tenías abierto.
    if (auto) closeOpened();
    try {
      await ensureDrive();
      const list: Item[] = [];
      // Lo que guardaste con «Guardar» en este proyecto: recortes, frases quitadas y titular.
      const saved = auto ? null : (openedRef.current ?? (await draftOf(project))?.edit);
      if (saved?.headline) setHeadline(saved.headline);
      let skipped = 0;
      // Para «Editar por mí»: cuánto debe durar cada toma sin voz para que quepa el guion de la voz.
      const lines0 = auto ? scriptLines(pieceFor(project, pieces)) : [];
      const nBroll = ids.filter((id) => !byId(id)?.transcript).length;
      const voTotal = lines0.reduce((a, l) => a + speakSecs(l) + 0.25, 0.4);
      const shotLen = nBroll && lines0.length ? Math.min(4.5, Math.max(2.6, voTotal / nBroll)) : 3.2;
      const moments: { i: number; n: number; m: Moment; name: string }[] = [];
      const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
      if (auto) {
        setScript(null);
        setLiveDone(false);
        setLive(ids.map((id) => ({ name: byId(id)?.filename ?? 'clip', thumb: byId(id)?.thumbnail ?? null, state: 'wait', note: '', len: 0 })));
      }
      // Los clips que faltan se bajan de dos en dos (los 4K pesan hasta 100 MB); los que ya estaban en este dispositivo no se bajan.
      let got = 0;
      const blobs = new Map<string, Promise<Blob>>();
      const drives = ids.map((id) => byId(id)?.drive_file_id).filter((x): x is string => Boolean(x));
      void inPool(drives, 2, (d) => {
        const job = getClip(d);
        blobs.set(d, job);
        return job.then(() => { got++; }, () => undefined);
      });
      for (let n = 0; n < ids.length; n++) {
        const a = byId(ids[n]);
        let bestT: number | undefined;
        if (!a?.drive_file_id) {
          if (auto) liveUp(n, { state: 'out', note: 'no está en Drive' });
          skipped++;
          continue;
        }
        setStatus(`Preparando clip ${n + 1} de ${ids.length} (${got} listos)…`);
        const { data: prev } = await supabase.from('video_projects').select('timeline').eq('timeline->>asset_id', a.id).maybeSingle();
        const stored = (saved?.items?.some((x) => x.asset_id === a.id) ? saved.items.filter((x) => x.asset_id === a.id).flatMap((x) => x.segments).sort((x, y) => x.start - y.start) : undefined) ?? (prev?.timeline as { segments?: Seg[] } | undefined)?.segments;
        const blob = await (blobs.get(a.drive_file_id) ?? getClip(a.drive_file_id));
        const url = URL.createObjectURL(blob);
        let segs = stored && stored.length && !auto ? stored : a.transcript ? autoSegments(a.transcript, a.duration_seconds) : [];
        if (auto) liveUp(n, { state: 'work' });
        if (auto && segs.some((s) => s.text.trim())) {
          setStatus(`Limpiando los cortes del clip ${n + 1}…`);
          segs = snapToSound(segs, await loudness(blob).catch(() => null));
          const kept = segs.filter((sg) => sg.keep && sg.text.trim());
          const g = liveCanvas.current?.getContext('2d');
          if (g) {
            let img: HTMLImageElement | null = null;
            if (a.thumbnail) {
              img = new Image();
              img.src = a.thumbnail;
              await img.decode().catch(() => undefined);
            }
            drawVoice(g, img, a.filename ?? `clip ${n + 1}`, kept.map((sg) => sg.text.trim()));
          }
          liveUp(n, { state: 'voice', note: `${kept.length} frases`, len: kept.reduce((x, sg) => x + sg.end - sg.start, 0) });
          await nap(900);
        }
        // Sin voz no hay frases que cortar: entra completo, o su mejor parte si es «Editar por mí».
        if (!segs.length) {
          const d = a.duration_seconds ?? (await probeDuration(url));
          if (auto) {
            setStatus(`Buscando el mejor momento del clip ${n + 1} de ${ids.length}…`);
            const shown = document.createElement('canvas');
            let last: { look: Parameters<typeof drawScan>[3]; all: Parameters<typeof drawScan>[4] } | null = null;
            const nm = a.filename ?? `clip ${n + 1}`;
            const m = await bestMoment({ blob, url, name: a.filename ?? '' }, d, shotLen, async (frame, look, all) => {
              const g = liveCanvas.current?.getContext('2d');
              if (!g) return;
              drawScan(g, frame, nm, look, all, d);
              shown.width = 270;
              shown.height = 480;
              shown.getContext('2d')!.drawImage(frame, 0, 0, 270, 480);
              last = { look, all };
              await nap(25);
            }).catch(() => null);
            segs = m ? [{ start: m.start, end: m.end, text: '', keep: true }] : trimBroll(d);
            if (m) moments.push({ i: list.length, n, m, name: nm });
            if (m) bestT = (m.start + m.end) / 2;
            const g = liveCanvas.current?.getContext('2d');
            const l = last as { look: Parameters<typeof drawScan>[3]; all: Parameters<typeof drawScan>[4] } | null;
            if (g && l && m) {
              drawScan(g, shown, nm, l.look, l.all, d, { from: m.start, to: m.end });
              await nap(600);
            }
            liveUp(n, { state: 'ok', note: m ? m.why : 'inicio de la toma', len: segs[0].end - segs[0].start });
          } else segs = wholeClip(d);
        }
        list.push({ asset: a.duration_seconds ? a : { ...a, duration_seconds: await probeDuration(url) }, blob, url, segs, bestT });
      }
      // Se quitan las tomas borrosas, oscuras o movidas, y las que sobran para el guion (siempre quedan 3).
      const dropped: string[] = [];
      // Clips en baja calidad: si hay suficientes tomas nítidas sin voz, se dejan fuera (se estiran y se ven borrosos).
      if (auto) {
        const low = moments.filter((x) => isLowRes(list[x.i].asset));
        if (low.length && moments.length - low.length >= 3) {
          for (const x of low) {
            list[x.i].segs = list[x.i].segs.map((sg) => ({ ...sg, keep: false }));
            dropped.push(`${x.name} (baja calidad)`);
            liveUp(x.n, { state: 'out', note: 'baja calidad', len: 0 });
          }
          for (const x of low) moments.splice(moments.indexOf(x), 1);
        }
        // Clips de menos de un segundo pasan volando: fuera si hay otras tomas.
        for (const x of [...moments]) {
          if (moments.length <= 3 || (list[x.i].asset.duration_seconds ?? 9) >= 1.1) continue;
          list[x.i].segs = list[x.i].segs.map((sg) => ({ ...sg, keep: false }));
          dropped.push(`${x.name} (muy corta)`);
          liveUp(x.n, { state: 'out', note: 'muy corta', len: 0 });
          moments.splice(moments.indexOf(x), 1);
        }
      }
      const spare: { i: number; n: number; note: string; msg: string }[] = [];
      if (auto && moments.length > 3) {
        const byQ = [...moments].sort((x, y) => x.m.quality - y.m.quality);
        let left = moments.length;
        let len = moments.reduce((a, x) => a + (x.m.end - x.m.start), 0);
        for (const x of byQ) {
          if (left <= 3) break;
          const tooMuch = lines0.length > 0 && len - (x.m.end - x.m.start) >= voTotal + 1;
          if (x.m.quality >= 0.3 && !tooMuch) continue;
          list[x.i].segs = list[x.i].segs.map((sg) => ({ ...sg, keep: false }));
          const msg = `${x.name} (${x.m.why})`;
          dropped.push(msg);
          if (x.m.quality >= 0.3) spare.push({ i: x.i, n: x.n, note: x.m.why, msg });
          liveUp(x.n, { state: 'out', note: x.m.quality < 0.3 ? x.m.why : 'sobraba para el guion', len: 0 });
          left--;
          len -= x.m.end - x.m.start;
        }
      }
      if (auto && list.length) {
        // Tomas sin voz: llevan las frases del guion de su pieza como texto en pantalla.
        const piece = pieceFor(project, pieces);
        const lines = scriptLines(piece);
        // Cada toma recibe solo el texto que se alcanza a leer mientras dura; lo que no cabe pasa a la siguiente.
        const fill = () => {
          const queue = [...lines];
          const out = list.map((it) => {
            if (it.asset.transcript) return it.segs;
            const d = it.asset.duration_seconds ?? it.segs[0]?.end ?? 0;
            return it.segs.map((sg) => {
              if (!sg.keep || sg.text) return sg;
              let text = '';
              if (queue.length) {
                const [head, rest] = splitWords(queue[0], Math.max(3, Math.floor((d / 0.85 - 0.5) * 2.6)));
                text = head;
                if (rest) queue[0] = rest;
                else queue.shift();
              }
              return giveTime({ ...sg, text }, Math.max(2.2, readSecs(text)), 0, d);
            });
          });
          return { out, left: queue.length };
        };
        let filled = fill();
        // Si faltó espacio para el guion, vuelven las tomas buenas que había dejado fuera por sobrar.
        while (filled.left && spare.length) {
          const x = spare.pop()!;
          list[x.i].segs = list[x.i].segs.map((sg) => ({ ...sg, keep: true }));
          dropped.splice(dropped.indexOf(x.msg), 1);
          filled = fill();
        }
        list.forEach((it, i) => {
          it.segs = filled.out[i];
          const n = ids.indexOf(it.asset.id);
          const kept = it.segs.filter((sg) => sg.keep);
          if (!it.asset.transcript && kept.length) liveUp(n, { state: 'ok', note: 'elegida', len: kept.reduce((x, sg) => x + segLen(sg), 0) });
        });
        const res = autoEdit({ segs: list.map((it) => it.segs), durations: list.map((it) => it.asset.duration_seconds), fmt: FORMATS[0], skipped, base: captionForLook(brandRef.current) });
        const retakes = dropRetakes(res.segs);
        const kept = res.segs.flat().filter((s) => s.keep);
        const shots = kept.filter((s, k) => k === 0 || Math.abs(kept[k - 1].end - s.start) > 0.02).length;
        const len = kept.reduce((x, s) => x + segLen(s), 0);
        if (moments.length) res.checks.push({ ok: true, text: `Elegí el mejor momento de ${moments.length} tomas sin voz: la parte más nítida, con mejor luz y sin temblor` });
        if (dropped.length) res.checks.push({ ok: true, text: `Dejé fuera ${dropped.length} tomas: ${dropped.slice(0, 4).join('; ')}${dropped.length > 4 ? '…' : ''}. Puedes volver a ponerlas en «Toma por toma»` });
        res.checks.push({ ok: true, text: retakes ? `Quité ${retakes} tomas repetidas (dejé la última)` : 'Cortes ajustados al sonido, sin aire al inicio ni al final' });
        res.checks.push({ ok: len / Math.max(1, shots) <= 6, text: `Una toma nueva cada ${(len / Math.max(1, shots)).toFixed(1)} s${len / Math.max(1, shots) > 6 ? ': agrega más tomas para que no se caiga la atención' : ''}` });
        res.checks.push({ ok: true, text: 'Efectos de pantalla según cada toma y subtítulos que destacan la palabra clave' });
        if (lines.length) res.checks.push(filled.left ? { ok: false, text: `Al guion de «${piece?.title}» le faltan ${filled.left} frases en pantalla: no hay tomas para leerlas con calma. Agrega más tomas o acorta el guion` } : { ok: true, text: `El guion de «${piece?.title}» va sobre las tomas sin voz, con tiempo para leerlo` });
        if (piece?.cover_text || piece?.hook) res.headline = (piece.cover_text || piece.hook || '').trim();
        const r = recipeOf(vtype ?? detectType(list.map(kindOf), list.map((it) => it.asset.clip_type), `${piece?.title ?? ''} ${lines.join(' ')} ${project}`));
        res.checks.push({ ok: true, text: `Tipo de video: ${r.label}. Seguí ${r.skills.join(', ')}` });
        if (r.look) {
          res.style = { ...res.style, ...pickLookStyle(captionForLook(withLook(brandRef.current, r.look))) };
          setBrandState((b) => withLook(b, r.look as Look));
          setHeadLook('look');
        }
        res.style = { ...res.style, effect: r.effect };
        setVtype(r.id);
        setFx(r.fx);
        setLayout(r.layout);
        setTrans(r.transition);
        setTex(r.texture);
        setWithOutro(true);
        viewMem.current = newMem();
        viewMotion.current = newMotionMem();
        list.forEach((it, i) => {
          it.segs = res.segs[i];
        });
        setStyle(res.style);
        setFmtId(FORMATS[0].id);
        setFit('cover');
        setHeadline(res.headline);
        setReport(res.checks);
      }
      // Foto de la mejor toma de cada escena (para el diario): un solo cuadro por clip.
      setStatus('Eligiendo la foto de cada escena…');
      for (const it of list) it.still = await stillOf(it);
      baseline.current = '';
      setItems(list);
      if (auto) setLiveDone(true);
      setStatus('');
    } catch (e) {
      setStatus('');
      setError((e as Error).message);
    }
  }

  // ── Abrir y guardar la edición completa ──────────────────────────────────
  /** Todo lo que hace falta para volver a este punto. */
  function snapshot(): Edit {
    const o = openedRef.current;
    return {
      project,
      items: itemsRef.current.map((it) => ({ asset_id: it.asset.id, segments: it.segs, bestT: it.bestT })),
      headline: verHook.current ?? headline,
      style, fmtId, fit, fx, layout, trans, tex, withOutro, clipVol, pace, script, talk, brand, headLook, vtype, hooks,
      voice: voice && o?.voice && voiceSaved.current === voice.blob ? { ...o.voice, transcript: voice.transcript } : null,
      localVoice: Boolean(voice && voiceSaved.current !== voice.blob)
    };
  }
  function closeOpened() {
    openedRef.current = null;
    fromFinal.current = null;
    setEditing(null);
  }

  /** Pone en pantalla una edición guardada: baja solo las tomas que usa y deja todo como estaba. */
  async function openEdit(edit: Edit, final: Final | null, ask: boolean) {
    setError('');
    setReport([]);
    setLive(null);
    dropOut();
    setItems([]);
    clearShots();
    const used = edit.items.filter((x) => x.segments.some((sg) => sg.keep));
    const { data, error: e } = await supabase.from('media_assets').select(ASSET_COLS).in('id', used.map((x) => x.asset_id));
    if (e) throw new Error(e.message);
    const by = new Map(((data ?? []) as Asset[]).map((a) => [a.id, a]));
    const list0 = used.filter((x) => by.get(x.asset_id)?.drive_file_id);
    if (!list0.length) throw new Error('Las tomas de este video ya no están en tu Biblioteca.');
    let done = 0;
    setStatus(`Abriendo tu video… 0 de ${list0.length} tomas`);
    const list = await inPool(list0, 2, async (x): Promise<Item> => {
      const a = by.get(x.asset_id)!;
      const blob = await getClip(a.drive_file_id!, 'video/mp4', ask);
      const url = URL.createObjectURL(blob);
      const it: Item = { asset: a.duration_seconds ? a : { ...a, duration_seconds: await probeDuration(url) }, blob, url, segs: x.segments, bestT: x.bestT };
      setStatus(`Abriendo tu video… ${++done} de ${list0.length} tomas`);
      return it;
    });
    for (const it of list) it.still = await stillOf(it);
    let v: Voice | null = null;
    if (edit.voice) {
      const vb = await getClip(edit.voice.drive, edit.voice.type, ask);
      v = { blob: vb, buffer: await decodeVoice(vb), transcript: edit.voice.transcript };
      voiceSaved.current = vb;
    } else if ((!final || edit.localVoice) && edit.project) v = await loadVoice(edit.project).catch(() => null);
    openedRef.current = edit;
    fromFinal.current = final?.id ?? null;
    baseline.current = 'abrir';
    setProject(edit.project);
    setOrder([...new Set(list0.map((x) => x.asset_id))].filter((x) => x !== final?.id));
    setHeadline(edit.headline ?? '');
    if (edit.style) setStyle(edit.style);
    if (edit.pace) setPace(edit.pace);
    setScript(edit.script ?? null);
    setTalk(edit.talk ?? TALK);
    if (edit.fmtId) setFmtId(edit.fmtId);
    if (edit.fit) setFit(edit.fit);
    if (edit.fx) setFx(edit.fx);
    if (edit.brand) setBrandState(edit.brand);
    if (edit.headLook) setHeadLook(edit.headLook);
    if (edit.hooks) setHooks(edit.hooks);
    setVtype(edit.vtype ?? null);
    setLayout(edit.layout ?? 'full');
    setTrans(edit.trans ?? 'none');
    setTex(edit.tex ?? 'none');
    setWithOutro(edit.withOutro ?? false);
    setVoice(v);
    setClipVol(edit.clipVol ?? (v ? 0 : 1));
    viewMem.current = newMem();
    viewMotion.current = newMotionMem();
    setEditing({ title: final?.title || final?.filename || edit.project, final: Boolean(final), flat: false });
    setItems(list);
    setStatus('');
    if (list.length < used.length) toast(`Faltan ${used.length - list.length} tomas que ya no están en la Biblioteca.`, 'error');
  }

  /** Desde «Videos terminados»: abre su edición. Si se hizo antes de que se guardaran, abre el video ya hecho. */
  async function openFinal(id: string, ask: boolean) {
    setRetry(null);
    setError('');
    setOpening(true);
    try {
      setStatus('Abriendo tu video…');
      const { data, error: e } = await supabase.from('media_assets').select(FINAL_COLS).eq('id', id).maybeSingle();
      if (e) throw new Error(e.message);
      const f = data as Final | null;
      if (!f?.drive_file_id) throw new Error('No encontré ese video.');
      const edit = await editOfFinal(id);
      if (ask) await ensureDrive();
      if (edit) await openEdit({ ...edit, project: f.project_name ?? edit.project }, f, ask);
      else {
        await openEdit({ project: f.project_name ?? '', items: [{ asset_id: f.id, segments: wholeClip(f.duration_seconds ?? 0) }], fx: 'none', fmtId: FORMATS.find((x) => x.w === f.width && x.h === f.height)?.id }, f, ask);
        setEditing({ title: f.title || f.filename || 'tu video', final: true, flat: true });
      }
    } catch (err) {
      setStatus('');
      if ((err as Error).message === NEEDS_DRIVE) setRetry(() => () => void openFinal(id, true));
      else setError((err as Error).message);
    }
    setOpening(false);
  }
  async function resume(ask = false) {
    if (!draft) return;
    setRetry(null);
    setOpening(true);
    try {
      if (ask) await ensureDrive();
      await openEdit(draft.edit, null, ask);
    } catch (e) {
      setStatus('');
      if ((e as Error).message === NEEDS_DRIVE) setRetry(() => () => void resume(true));
      else setError((e as Error).message);
    }
    setOpening(false);
  }
  useEffect(() => {
    const v = params.get('v');
    if (v) void openFinal(v, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ¿Hay algo a medias en este proyecto? Se ofrece seguir donde lo dejaste.
  useEffect(() => {
    setDraft(null);
    if (!project) return undefined;
    let live = true;
    void draftOf(project).then((d) => live && setDraft(d));
    return () => {
      live = false;
    };
  }, [project]);
  // Guardado automático: cada cambio se guarda solo, unos segundos después.
  useEffect(() => {
    if (!items.length || !project || exporting) return undefined;
    const now = JSON.stringify(snapshot());
    if (baseline.current === 'abrir' || baseline.current === now) {
      baseline.current = now;
      return undefined;
    }
    setAutoMsg('Guardando…');
    const timer = setTimeout(() => {
      const edit = JSON.parse(now) as Edit;
      saveEdit(edit, fromFinal.current)
        .then(() => {
          baseline.current = now;
          setAutoMsg('✓ Tus cambios se guardan solos');
        })
        .catch(() => setAutoMsg('No se pudo guardar. Revisa tu internet y toca «Guardar».'));
    }, 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, project, exporting, headline, style, fmtId, fit, fx, layout, trans, tex, withOutro, clipVol, pace, script, talk, brand, headLook, vtype, hooks, voice]);

  const total = items.reduce((a, it) => a + keptOf(it).reduce((x, s) => x + segLen(s), 0), 0);
  totalRef.current = total;

  // --- reproducción en secuencia (usa solo refs) ---
  function run(v: HTMLVideoElement) {
    v.muted = recVoiceRef.current;
    v.play().catch((e: Error) => {
      if (!playing.current || e.name === 'AbortError') return;
      stopAll();
      setError('Se detuvo la reproducción. Toca «Ver el montaje» otra vez.');
    });
  }
  /** Pone un clip en su primer cuadro útil; con `play`, además arranca. */
  function cue(v: HTMLVideoElement, it: Item, play: boolean, start = keptOf(it)[0]?.start ?? 0) {
    const go = () => {
      v.onloadedmetadata = null;
      // El salto mínimo obliga al iPhone a preparar la imagen desde ya.
      if (Math.abs(v.currentTime - start) > 0.05 || !play) v.currentTime = start + 0.01;
      if (play && playing.current) run(v);
    };
    if (v.src !== it.url) {
      v.onloadedmetadata = go;
      v.src = it.url;
      v.load();
    } else if (v.readyState >= 1) go();
    else v.onloadedmetadata = go;
  }
  const nextKept = (i: number) => itemsRef.current.findIndex((it, k) => k >= i && keptOf(it).length > 0);
  function startClip(i: number) {
    const it = itemsRef.current[i];
    const old = cur();
    const other = vids.current[1 - act.current];
    if (!it || !old || !other) return;
    if (other.src === it.url && (old.src !== it.url || ready.current === i)) {
      old.pause();
      act.current = 1 - act.current;
    }
    idx.current = i;
    cue(cur()!, it, true);
    const n = nextKept(i + 1);
    ready.current = n;
    if (n > 0) cue(vids.current[1 - act.current]!, itemsRef.current[n], false);
  }

  /** Conecta el sonido del video (y la voz) a los parlantes. Llamar desde un toque. */
  function ensureAudio() {
    const [a, b] = vids.current;
    if (!a || !b) return null;
    if (audio.current && audio.current.el !== a) {
      void audio.current.ctx.close();
      audio.current = null;
    }
    if (!audio.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = clipVol;
      ctx.createMediaElementSource(a).connect(gain);
      ctx.createMediaElementSource(b).connect(gain);
      gain.connect(ctx.destination);
      audio.current = { el: a, ctx, gain };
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
    solo.current = null;
    if (voiceRef.current || clipVol < 1 || audio.current) void ensureAudio()?.ctx.resume();
    const first = nextKept(0);
    if (first < 0) return;
    playing.current = true;
    startClip(first);
  }

  async function takeVoice(blob: Blob) {
    const p = projectRef.current;
    const buffer = await decodeVoice(blob);
    setVoice({ blob, buffer, transcript: null });
    setClipVol(0);
    await storeVoice(p, blob).catch(() => setVoiceMsg('La voz quedó puesta, pero no se pudo guardar en este dispositivo. Exporta antes de salir.'));
  }
  /** Abre el teleprompter. Para grabar pide el micrófono primero: la cuenta 3, 2, 1 empieza con el permiso dado. */
  async function openCoach(mode: 'practice' | 'record') {
    setError('');
    setVoiceMsg('');
    stopAll();
    try {
      mic.current = mode === 'record' ? await startMic() : null;
      recVoiceRef.current = true;
      setRecVoice(true);
      const first = nextKept(0);
      const v = cur();
      if (first >= 0 && v) {
        idx.current = first;
        ready.current = -1;
        cue(v, itemsRef.current[first], false);
      }
      setCoach(mode);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function coachGo() {
    const first = nextKept(0);
    if (first < 0) return;
    playing.current = true;
    mic.current?.begin();
    coachAt.current = performance.now();
    startClip(first);
  }
  async function coachEnd(keep: boolean) {
    const m = mic.current;
    mic.current = null;
    coachAt.current = null;
    stopAll();
    recVoiceRef.current = false;
    setRecVoice(false);
    setCoach(null);
    try {
      const blob = await m?.stop();
      if (!keep || !blob?.size) return;
      await takeVoice(blob);
      // Seguiste el teleprompter: sus tiempos sirven de subtítulos desde ya.
      const t: Transcript = { language: voiceLang, text: voLines.map((l) => l.text).join(' '), chunks: voLines.map((l) => ({ start: l.from, end: l.to, text: l.text })) };
      if (voLines.length) {
        storeVoiceText(projectRef.current, t);
        setVoice((x) => (x && x.blob === blob ? { ...x, transcript: t } : x));
      }
      setVoiceMsg(voLines.length ? 'Tu voz quedó puesta, con los subtítulos del guion. Si te adelantaste o te atrasaste, toca «Ajustar subtítulos a mi voz».' : 'Tu voz quedó puesta.');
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
    solo.current = null;
    stopVoice();
    vids.current.forEach((v) => v?.pause());
  }

  // ── Toma por toma ───────────────────────────────────────────────────────
  /** Punto de la toma que se enseña al tocarla: ya sin transición y con su texto puesto. */
  const shownAt = (s: Seg) => Math.min((s.start + s.end) / 2, s.start + 0.9 * speedOf(s));
  function clearShots() {
    setSel(null);
    past.current = [];
    setCanUndo(false);
  }
  /** Recuerda cómo estaba para «Deshacer». Mover el mismo control seguido cuenta como un solo cambio. */
  function remember(what: string) {
    const last = past.current[past.current.length - 1];
    const now = Date.now();
    if (last && last.what === what && now - last.at < 1500) {
      last.at = now;
      return;
    }
    past.current = [...past.current.slice(-29), { items: itemsRef.current, what, at: now }];
    setCanUndo(true);
  }
  function selectShot({ i, k }: ShotRef) {
    const it = itemsRef.current[i];
    const v = cur();
    if (!it?.segs[k]) return;
    stopAll();
    setSel({ i, k });
    if (!v) return;
    idx.current = i;
    cue(v, it, false, shownAt(it.segs[k]));
  }
  function playShot({ i, k }: ShotRef) {
    const it = itemsRef.current[i];
    const v = cur();
    if (!it?.segs[k] || !v) return;
    stopAll();
    if (clipVol < 1 || audio.current) void ensureAudio()?.ctx.resume();
    solo.current = { i, k };
    playing.current = true;
    idx.current = i;
    cue(v, it, true, it.segs[k].start);
  }
  const editSegs = (i: number, f: (segs: Seg[]) => Seg[]) => setItems((its) => its.map((it, a) => (a === i ? { ...it, segs: f(it.segs) } : it)));
  /** Cambio que no mueve el corte: se ve sin volver a cargar el video. */
  function patchShot({ i, k }: ShotRef, p: Partial<Seg>, what: string) {
    remember(`${what}-${i}-${k}`);
    soft.current = true;
    editSegs(i, (l) => l.map((sg, b) => (b === k ? { ...sg, ...p } : sg)));
  }
  function trimShot({ i, k }: ShotRef, start: number, end: number, shown: number) {
    stopAll();
    remember(`cut-${i}-${k}`);
    showAt.current = { i, t: shown };
    editSegs(i, (l) => l.map((sg, b) => (b === k ? { ...sg, start, end } : sg)));
  }
  function splitShot({ i, k }: ShotRef) {
    const sg = itemsRef.current[i]?.segs[k];
    if (!sg) return;
    // Donde está el video si cae dentro de la toma; si no, por la mitad.
    const t = cur()?.currentTime ?? 0;
    const at = idx.current === i && t > sg.start + 0.35 && t < sg.end - 0.35 ? t : (sg.start + sg.end) / 2;
    const words = sg.text.split(/\s+/).filter(Boolean).length;
    const [one, two] = words > 1 ? splitWords(sg.text, Math.max(1, Math.round((words * (at - sg.start)) / (sg.end - sg.start)))) : [sg.text, ''];
    stopAll();
    remember(`split-${i}-${k}-${Date.now()}`);
    showAt.current = { i, t: Math.min(at + 0.1, sg.end) };
    editSegs(i, (l) => [...l.slice(0, k), { ...sg, end: at, text: one }, { ...sg, start: at, text: two, trans: undefined }, ...l.slice(k + 1)]);
    setSel({ i, k: k + 1 });
    toast('Dividida. Ahora puedes cambiar cada parte por separado.');
  }
  /** Lleva una toma a cualquier lugar del video (`to` = posición en la fila de tomas). */
  function moveShot({ i, k }: ShotRef, to: number) {
    const flat = itemsRef.current.flatMap((it, a) => it.segs.map((seg, b) => ({ it, seg, me: a === i && b === k })));
    const from = flat.findIndex((x) => x.me);
    const dest = Math.max(0, Math.min(flat.length - 1, to));
    if (from < 0 || dest === from) return;
    flat.splice(dest, 0, ...flat.splice(from, 1));
    // Las tomas seguidas del mismo clip y en su orden viajan juntas; las demás van por separado.
    const next: Item[] = [];
    let at: ShotRef = { i: 0, k: 0 };
    for (const x of flat) {
      const last = next[next.length - 1];
      if (last && last.asset.id === x.it.asset.id && last.segs[last.segs.length - 1].end <= x.seg.start + 0.001) last.segs = [...last.segs, x.seg];
      else next.push({ ...x.it, segs: [x.seg] });
      if (x.me) at = { i: next.length - 1, k: next[next.length - 1].segs.length - 1 };
    }
    stopAll();
    remember(`move-${Date.now()}`);
    showAt.current = { i: at.i, t: shownAt(next[at.i].segs[at.k]) };
    setItems(next);
    setOrder([...new Set(next.map((it) => it.asset.id))]);
    setSel(at);
  }
  /** Hasta dónde se puede alargar una toma sin pisar las otras partes del mismo clip. */
  const room = (it: Item, k: number) => ({ min: it.segs[k - 1]?.end ?? 0, max: it.segs[k + 1]?.start ?? Math.max(it.asset.duration_seconds ?? 0, it.segs[k].end) });
  function fitText({ i, k }: ShotRef) {
    const it = itemsRef.current[i];
    const sg = it?.segs[k];
    if (!sg) return;
    const { min, max } = room(it, k);
    const next = giveTime(sg, readSecs(sg.text), min, max);
    stopAll();
    remember(`fit-${i}-${k}`);
    showAt.current = { i, t: shownAt(next) };
    editSegs(i, (l) => l.map((x, b) => (b === k ? next : x)));
    toast(segLen(next) + 0.15 < readSecs(sg.text) ? 'La alargué todo lo que da el clip. Acorta un poco el texto para que se lea con calma.' : 'Listo: ahora da tiempo de leerlo.');
  }
  function shotToAll({ i, k }: ShotRef) {
    const sg = itemsRef.current[i]?.segs[k];
    if (!sg) return;
    remember(`all-${Date.now()}`);
    soft.current = true;
    const { speed, fx: move, trans: enter, capFx, hold, sharp } = sg;
    setItems((its) => its.map((it) => ({ ...it, segs: it.segs.map((x) => ({ ...x, speed, fx: move, trans: enter, capFx, hold, sharp })) })));
    toast('Aplicado a todas las tomas. El texto y el corte de cada una no cambian.');
  }
  /** Todo más despacio: subtítulos tranquilos y tomas sin voz con tiempo para verse y leerse. */
  function calmAll() {
    stopAll();
    remember(`calm-${Date.now()}`);
    const next = itemsRef.current.map((it) => {
      if (kindOf(it) === 'talk') return { ...it, segs: it.segs.map((x) => (speedOf(x) > 1 ? { ...x, speed: undefined } : x)) };
      const segs = [...it.segs];
      segs.forEach((x, k) => {
        if (!x.keep) return;
        const { min, max } = room({ ...it, segs }, k);
        segs[k] = giveTime({ ...x, speed: speedOf(x) > 1 ? undefined : x.speed }, Math.max(2.6, readSecs(x.text)), min, max);
      });
      return { ...it, segs };
    });
    setItems(next);
    setPace(2.3);
    toast('Listo: tomas más largas y subtítulos más tranquilos. Toca «Ver el montaje».');
  }
  function undoShot() {
    const last = past.current.pop();
    if (!last) return;
    stopAll();
    setCanUndo(past.current.length > 0);
    setSel((x) => (x && last.items[x.i]?.segs[x.k] ? x : null));
    setItems(last.items);
    setOrder((o) => (o.length ? [...new Set(last.items.map((it) => it.asset.id))] : o));
  }

  /** Qué clip y qué segundo tocan en el instante `el` del video final. */
  function locate(el: number): { i: number; t: number } | null {
    let sum = 0;
    for (let i = 0; i < itemsRef.current.length; i++)
      for (const s of itemsRef.current[i].segs) {
        if (!s.keep) continue;
        const d = segLen(s);
        if (el < sum + d) return { i, t: s.start + (el - sum) * speedOf(s) };
        sum += d;
      }
    return null;
  }
  /** Mientras grabas, el reloj manda: si un clip tarda en cargar, el video se adelanta solo y tu voz no se corre. */
  function followClock(v: HTMLVideoElement, at: number) {
    const to = locate((performance.now() - at) / 1000);
    if (!to) {
      if (!v.paused) v.pause();
      return;
    }
    if (to.i !== idx.current) {
      startClip(to.i);
      return;
    }
    if (v.seeking || v.readyState < 2) return;
    const s = itemsRef.current[to.i].segs.find((x) => x.keep && to.t >= x.start && to.t < x.end);
    if (s && v.playbackRate !== speedOf(s)) v.playbackRate = speedOf(s);
    if (Math.abs(v.currentTime - to.t) > 0.3) v.currentTime = to.t + 0.05;
    else if (v.paused && !v.ended) run(v);
  }

  function tick() {
    const v = cur();
    if (v && playing.current && coachAt.current != null) {
      followClock(v, coachAt.current);
      return;
    }
    const it = itemsRef.current[idx.current];
    if (!v || !it || !playing.current || v.seeking || v.readyState < 2) return;
    const t = v.currentTime;
    const inside = it.segs.find((s) => t >= s.start && t < s.end);
    if (inside && v.playbackRate !== speedOf(inside)) v.playbackRate = speedOf(inside);
    const one = solo.current;
    if (one) {
      const sg = it.segs[one.k];
      if (sg && t < sg.end - 0.02 && !v.ended) return;
      // Terminó la toma: se queda lista para verla otra vez.
      v.pause();
      playing.current = false;
      solo.current = null;
      if (sg) v.currentTime = shownAt(sg);
      return;
    }
    if (voiceRef.current && !recVoiceRef.current && !voicePlay.current && !v.paused) startVoice();
    if (inside && inside.keep && !v.ended) return;
    const next = it.segs.find((s) => s.keep && s.start > t);
    if (next) v.currentTime = next.start;
    else if (nextKept(idx.current + 1) > 0) startClip(nextKept(idx.current + 1));
    else {
      if (!v.paused) v.pause();
      // Si la voz es más larga que los clips, se queda la última imagen hasta que termine.
      const vt = voiceTime();
      if (vt != null && voiceRef.current && vt < voiceRef.current.buffer.duration) return;
      playing.current = false;
    }
  }

  const kindOf = (it: Item): Kind => (it.asset.clip_type === 'pantalla' ? 'screen' : it.asset.transcript && it.segs.some((s) => s.keep && s.text.trim()) ? 'talk' : 'broll');
  const shotOf = (i: number, t: number) => shotAt(itemsRef.current.map((it) => ({ segs: it.segs, kind: kindOf(it) })), i, t);
  const fxAt = (i: number, t: number, W: number, H: number) => {
    const f = frameFx(shotOf(i, t), fxRef.current, W, H);
    // Con una transición elegida, el destello entre tomas sobra.
    return transRef.current === 'none' ? f : { ...f, flash: 0 };
  };
  /** Cuadro completo: diseño, transición desde la toma anterior y textura. */
  function placeAll(g: CanvasRenderingContext2D, src: CanvasImageSource, rect: { x: number; y: number; w: number; h: number }, i: number, t: number, W: number, H: number, render: boolean) {
    const c = ctxAt(i, t, W, H, render ? renderMem.current : viewMem.current);
    const it = itemsRef.current[i];
    const a = it?.asset;
    if (it) src = sharpen(src, sharpOf(it, it.segs.find((s) => s.keep && t >= s.start - 0.001 && t < s.end)), a?.width && a.height ? Math.min(a.width, a.height) : 1080, Math.min(W, H) * (render ? 1.25 : 1));
    placeFrame(g, src, rect, fxAt(i, t, W, H), c);
    transition(g, render ? renderMotion.current : viewMotion.current, c.shot, transRef.current, W, H);
    texture(g, texRef.current, c.now, W, H, brandRef.current);
  }
  const ctxAt = (i: number, t: number, W: number, H: number, mem: Mem) => ({
    layout: layoutRef.current,
    shot: shotOf(i, t),
    W,
    H,
    brand: brandRef.current,
    mem,
    now: montageTime(itemsRef.current, i, t),
    still: itemsRef.current[i]?.still ?? null,
    stickers: stickersRef.current.map((x) => x.img),
    label: (headlineRef.current || projectRef.current).slice(0, 40)
  });
  /** En el diario los subtítulos van dentro de la foto, no sobre la libreta. */
  const capStyle = (W: number, H: number): SubStyle => {
    const st = styleRef.current;
    if (layoutRef.current !== 'journal') return st;
    const J = journalGeom(W, H);
    return { ...st, x: 50, y: ((J.photo.y + J.photo.h * 0.84) / H) * 100, size: Math.min(st.size, 5.2) };
  };
  /** Paso de la lista que va sonando: cuenta las frases que empiezan con «primero», «número dos», «3.»… */
  function stepAt(i: number, t: number) {
    let n = 0;
    let label = '';
    for (let a = 0; a <= i && a < itemsRef.current.length; a++)
      for (const sg of itemsRef.current[a].segs) {
        if (!sg.keep || (a === i && sg.start > t)) continue;
        if (isStep(sg.text)) {
          n++;
          label = stepLabel(sg.text);
        }
      }
    const total = listTotal(`${linkedRef.current?.title ?? ''} ${linkedRef.current?.hook ?? ''} ${headlineRef.current}`);
    return { n: total ? Math.min(n, total) : n, total, label };
  }

  /** Subtítulos, persona delante del texto y titular, igual en la vista previa y en el video final. */
  function overlay(g: CanvasRenderingContext2D, src: HTMLVideoElement | HTMLCanvasElement, vr: { x: number; y: number; w: number; h: number }, i: number, t: number, vt: number | null, W: number, H: number) {
    const it = itemsRef.current[i];
    if (!it) return;
    const shot = it.segs.find((s) => s.keep && t >= s.start && t < s.end);
    const seg = shot?.capOff ? undefined : shot;
    const said = vt == null ? undefined : voiceSegs.current.find((s) => vt >= s.start && vt < s.end);
    if (layoutRef.current !== 'full') {
      const text = (said && vt != null ? said.text : seg && !voiceRef.current ? seg.text : '') ?? '';
      decorate(g, ctxAt(i, t, W, H, exportingRef.current ? renderMem.current : viewMem.current), { text, style: styleRef.current, step: layoutRef.current === 'data' ? stepAt(i, t) : null });
    }
    // Con voz encima, los subtítulos son los de la voz.
    if (said && vt != null) drawCaption(g, capStyle(W, H), said, vt, W, H, paceRef.current);
    else if (seg && !voiceRef.current) {
      // El texto corre en segundos del video final: si la toma va lenta, el subtítulo también.
      const st = capStyle(W, H);
      drawCaption(g, seg.capFx ? { ...st, effect: seg.capFx } : st, { ...seg, start: 0, end: segLen(seg) }, (t - seg.start) / speedOf(seg), W, H, seg.hold ?? paceRef.current);
    }
    if ((said || seg) && styleRef.current.layer === 'behind' && cutout.current && keepsPerson(layoutRef.current)) {
      const person = cutout.current.frame(src, W, H, vr.x, vr.y, vr.w, vr.h);
      if (person) g.drawImage(person, 0, 0);
    }
    if (headlineRef.current.trim()) {
      const ht = montageTime(itemsRef.current, i, t);
      if (headLookRef.current === 'look') drawLookHeadline(g, headlineRef.current, ht, W, H, brandRef.current);
      else drawHeadline(g, headlineRef.current, ht, W, H);
    }
    if (outroRef.current && totalRef.current > OUTRO + 1) outro(g, totalRef.current - montageTime(itemsRef.current, i, t), W, H, brandRef.current);
  }

  function draw() {
    const c = canvas.current;
    const v = cur();
    const g = c?.getContext('2d');
    if (!c || !v || !g) return;
    const { w: W, h: H } = fmtRef.current;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
      drawn.current = false;
    }
    const ready = v.videoWidth > 0 && v.readyState >= 2 && !v.seeking;
    // Mientras llega el siguiente clip se queda la última imagen, nunca negro.
    if (!ready && drawn.current) return;
    g.fillStyle = '#0b0b0b';
    g.fillRect(0, 0, W, H);
    if (!ready) return;
    const sc = (fitRef.current === 'cover' ? Math.max : Math.min)(W / v.videoWidth, H / v.videoHeight);
    const w = v.videoWidth * sc;
    const h = v.videoHeight * sc;
    const vr = { x: (W - w) / 2, y: (H - h) / 2, w, h };
    const f = fxAt(idx.current, v.currentTime, W, H);
    const behind = styleRef.current.layer === 'behind' && keepsPerson(layoutRef.current);
    if (behind) {
      // El recorte de la persona se hace sobre el cuadro ya con zoom, para que coincida.
      const cl = clean.current;
      if (cl.width !== W || cl.height !== H) {
        cl.width = W;
        cl.height = H;
      }
      const cg = cl.getContext('2d')!;
      cg.fillStyle = '#0b0b0b';
      cg.fillRect(0, 0, W, H);
      placeAll(cg, v, vr, idx.current, v.currentTime, W, H, false);
      g.drawImage(cl, 0, 0);
    } else placeAll(g, v, vr, idx.current, v.currentTime, W, H, false);
    drawn.current = true;
    overlay(g, behind ? clean.current : v, behind ? { x: 0, y: 0, w: W, h: H } : vr, idx.current, v.currentTime, voiceTime(), W, H);
  }

  // Bucle: dibuja el cuadro con subtítulos y vigila los cortes en cada cuadro (no solo 4 veces por segundo).
  useEffect(() => {
    if (!items.length) return undefined;
    // Tras un recorte se muestra ese punto del clip; si no, el inicio del montaje.
    const at = showAt.current;
    showAt.current = null;
    if (!soft.current) ready.current = -1;
    const v0 = cur();
    if (soft.current && v0?.src) soft.current = false;
    else {
      soft.current = false;
      const i0 = at && items[at.i] ? at.i : Math.max(0, nextKept(0));
      const it0 = items[i0];
      idx.current = i0;
      if (v0) {
        const go = () => {
          v0.onloadedmetadata = null;
          v0.currentTime = at ? at.t : (it0.segs.find((s) => s.keep)?.start ?? 0) + 0.01;
        };
        // El mismo clip ya cargado solo cambia de punto: sin parpadeo.
        if (v0.src === it0.url && v0.readyState >= 1) go();
        else {
          drawn.current = false;
          v0.onloadedmetadata = go;
          v0.src = it0.url;
          v0.load();
        }
      }
    }
    let id = 0;
    const loop = () => {
      if (!exportingRef.current) {
        tick();
        draw();
      }
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [items]);

  async function askVo() {
    const shots = items.filter((it) => !it.asset.transcript && it.segs.some((sg) => sg.keep)).map((it) => it.asset.filename).filter(Boolean);
    const { error: e } = await supabase.from('agent_packages').insert({ title: `Guion de voz para «${project}»: ${shots.length} tomas, unos ${Math.round(total)} s`.slice(0, 200), status: 'requested' });
    toast(e ? 'No se pudo pedir' : 'Pedido. Maya lo escribe en el próximo turno del equipo.', e ? 'error' : 'ok');
  }

  async function saveDefaults() {
    const err = await pushPrefs({ ...loadPrefs(), fmtId, fit }, style);
    setMsg(err ? 'No se pudo guardar.' : 'Guardado: se usará siempre que abras Montaje.');
  }

  function dropOut() {
    setOut((o) => {
      if (o) URL.revokeObjectURL(o.url);
      return null;
    });
  }

  /** Crea el MP4 una vez. Devuelve null si se canceló. */
  async function render(suffix: string): Promise<Out | null> {
    const { w: W, h: H } = fmt;
    setProg(0);
    renderMem.current = newMem();
    renderMotion.current = newMotionMem();
    const blob = await renderMontage({
      items: itemsRef.current.map((it) => ({ blob: it.blob, url: it.url, name: it.asset.filename ?? '', segs: it.segs })),
      W,
      H,
      fit,
      voice: voiceRef.current?.buffer ?? null,
      clipVol,
      overlay: (g, frame, i, t, vt) => overlay(g, frame, { x: 0, y: 0, w: W, h: H }, i, t, vt, W, H),
      place: (g, src, i, t) => placeAll(g, src, { x: 0, y: 0, w: W, h: H }, i, t, W, H, true),
      onProgress: (p) => setProg(Math.round(p * 100)),
      isCancelled: () => cancelled.current
    });
    if (!blob) return null;
    const file = new File([blob], `${project || 'montaje'}_${fmt.id}${suffix}.mp4`, { type: 'video/mp4' });
    return { file, url: URL.createObjectURL(file) };
  }

  /** Prepara la pantalla para exportar y la deja como estaba al terminar, pase lo que pase. */
  async function withExport(work: () => Promise<void>) {
    if (!items.length || exporting) return;
    setError('');
    stopAll();
    cancelled.current = false;
    exportingRef.current = true;
    setExporting(true);
    // Pide que la pantalla no se apague mientras trabaja.
    const lock = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      await work();
    } catch (e) {
      setError(`No se pudo crear el video. ${(e as Error).message}`);
      setMsg('No se pudo crear el video. El motivo está arriba.');
    }
    void lock?.release().catch(() => undefined);
    exportingRef.current = false;
    setExporting(false);
  }

  const exportMp4 = () =>
    withExport(async () => {
      dropOut();
      const made = await render('');
      if (!made) return;
      setOut(made);
      setMsg('Listo. Se está guardando en Videos terminados.');
      void keepInDrive(made);
    });

  /** Exporta una versión por cada gancho escrito, una después de otra. */
  const exportVersions = () =>
    withExport(async () => {
      const list = hooks.map((h) => h.trim()).filter(Boolean);
      versions.forEach((x) => URL.revokeObjectURL(x.url));
      setVersions([]);
      try {
        for (let i = 0; i < list.length; i++) {
          setVerStep(`Creando versión ${i + 1} de ${list.length}…`);
          verHook.current = list[i];
          headlineRef.current = list[i];
          const made = await render(`_v${i + 1}`);
          if (!made) return;
          setVersions((x) => [...x, { ...made, hook: list[i] }]);
          void keepInDrive(made, list[i]);
        }
        setMsg('Tus versiones están listas para guardar.');
      } finally {
        verHook.current = null;
        headlineRef.current = headline;
        setVerStep('');
      }
    });

  function useHooksFrom(id: string) {
    const all = hooksOf(pieces.find((x) => x.id === id));
    if (all.length) setHooks([0, 1, 2].map((i) => all[i] ?? ''));
  }

  // Cada video exportado se guarda solo en tu Drive (04 Videos listos) y queda conectado a su pieza.
  const [kept, setKept] = useState<Record<string, { pct: number; link?: string; error?: string }>>({});
  // Lo que se guardó con cada video (para «Reintentar» sin perder su edición).
  const packs = useRef(new Map<string, { edit: Edit; hook?: string; secs: number; w: number; h: number; thumb: string | null; voice: Voice | null; replaces: string | null; piece?: string }>());
  async function keepInDrive(made: Out, hook?: string) {
    if (!packs.current.has(made.url)) {
      packs.current.set(made.url, { edit: snapshot(), hook, secs: Math.round(totalRef.current * 10) / 10, w: fmt.w, h: fmt.h, thumb: itemsRef.current.find((it) => it.still)?.still?.toDataURL('image/jpeg', 0.7) ?? null, voice: voiceRef.current, replaces: hook ? null : fromFinal.current, piece: linkedRef.current?.id });
    }
    const pack = packs.current.get(made.url)!;
    const project = pack.edit.project;
    hook = pack.hook;
    const mark = (v: { pct: number; link?: string; error?: string }) => setKept((k) => ({ ...k, [made.url]: v }));
    mark({ pct: 0 });
    try {
      await ensureDrive();
      const folder = await ensureFinalsFolder();
      const day = new Date().toISOString().slice(0, 10);
      const name = `${day}_${(project || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim()}${hook ? `_${hook.slice(0, 30).replace(/[^\p{L}\p{N} _-]/gu, '').trim()}` : ''}.mp4`;
      const up = await uploadFile(made.file, name, folder, (p) => mark({ pct: Math.round(p * 100) }));
      void putClip(up.id, made.file);
      const { data: row, error: e } = await supabase
        .from('media_assets')
        .insert({
          kind: 'video',
          bucket: 'deliverables',
          path: `drive:${up.id}`,
          filename: name,
          mime_type: 'video/mp4',
          size_bytes: made.file.size,
          duration_seconds: pack.secs,
          width: pack.w,
          height: pack.h,
          drive_file_id: up.id,
          drive_web_link: up.webViewLink,
          thumbnail: pack.thumb,
          project_name: project || null,
          title: hook ? `${project} · ${hook}` : project || name,
          notes: 'Video terminado en Montaje',
          is_final: true
        })
        .select('id')
        .single();
      if (e) throw new Error(e.message);
      const id = (row as { id: string }).id;
      if (pack.piece) await supabase.from('studio_pieces').update({ final_asset_id: id }).eq('id', pack.piece);
      // Arreglo de un video que ya tenías: el nuevo queda en su lugar y el de antes pasa a «Versiones anteriores».
      if (pack.replaces) await supabase.from('media_assets').update({ archived_at: new Date().toISOString() }).eq('id', pack.replaces);
      if (pack.replaces) await supabase.from('studio_pieces').update({ final_asset_id: id }).eq('final_asset_id', pack.replaces);
      let warn = '';
      try {
        if (pack.voice && !pack.edit.voice) {
          const type = pack.voice.blob.type || 'audio/mp4';
          const va = await uploadFile(new File([pack.voice.blob], 'voz', { type }), `voz_${name.replace(/\.mp4$/, '')}`, await ensureProjectFolder(project || 'video'), () => undefined);
          void putClip(va.id, pack.voice.blob);
          pack.edit.voice = { drive: va.id, type, transcript: pack.voice.transcript };
        }
        await saveEdit(pack.edit, id);
      } catch {
        warn = 'El video se guardó, pero su edición no. Toca «Guardar» antes de salir.';
      }
      // Si sigues cambiando cosas, los cambios van a este mismo video.
      if (!hook && projectRef.current === project && fromFinal.current === pack.replaces) {
        fromFinal.current = id;
        if (!warn) openedRef.current = pack.edit;
        if (pack.voice && !warn) voiceSaved.current = pack.voice.blob;
        setEditing({ title: project || name, final: true, flat: false });
      }
      mark({ pct: 100, link: up.webViewLink });
      if (warn) setError(warn);
    } catch (err) {
      mark({ pct: 0, error: (err as Error).message });
    }
  }
  const keptLine = (o: Out) => {
    const k = kept[o.url];
    if (!k) return null;
    if (k.error) return <p className="error" style={{ margin: '6px 0 0' }}>No se guardó en Drive: {k.error} <button type="button" className="btn ghost small" onClick={() => void keepInDrive(o)}>Reintentar</button></p>;
    if (k.pct < 100) return <p className="muted" style={{ margin: '6px 0 0' }}>Guardando en Videos terminados… {k.pct}%</p>;
    return <p className="muted" style={{ margin: '6px 0 0' }}>✓ Guardado en <Link to="/centro/terminados"><b>Videos terminados</b></Link>. También está en tu Drive{k.link && <> (<a href={k.link} target="_blank" rel="noreferrer">abrir</a>)</>}.</p>;
  };

  async function saveOut({ file, url }: Out) {
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        // Cerró la ventana de compartir: no hay nada más que hacer.
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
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
        off += segLen(s);
        if (s.text.trim() && !s.capOff) lines.push(`${++n}\n${stamp(a)} --> ${stamp(off)}\n${s.text}\n`);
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
    try {
      const edit = snapshot();
      await saveEdit(edit, fromFinal.current);
      baseline.current = JSON.stringify(edit);
      setAutoMsg('✓ Tus cambios se guardan solos');
      setMsg('Montaje guardado.');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const shotRows = items.flatMap((it, i) => it.segs.map((seg, k) => ({ i, k, seg, name: it.asset.filename ?? `Clip ${i + 1}`, thumb: it.asset.thumbnail, voice: kindOf(it) === 'talk', low: isLowRes(it.asset), sharp: sharpOf(it, seg), ...room(it, k) })));
  const up = (p: Partial<SubStyle>) => setStyle((s) => ({ ...s, ...p }));
  function autoEditAll() {
    const ids = inProject.map((a) => a.id);
    setOrder(ids);
    void prepare(ids, true);
  }
  // Frases del teleprompter con sus tiempos: por defecto, cada una cae sobre su toma.
  const shotLines: ScriptLine[] = [];
  let shotFrom = 0;
  for (const it of items)
    for (const sg of keptOf(it)) {
      if (sg.text.trim()) shotLines.push({ text: sg.text.trim(), at: Math.round(shotFrom * 100) / 100 });
      shotFrom += segLen(sg);
    }
  const pieceLines: ScriptLine[] = scriptLines(linked).map((text) => ({ text }));
  const baseLines = shotLines.length ? shotLines : pieceLines;
  const voLines = timeline(script ?? baseLines, total, talk);
  const lowUsed = items.filter((it) => isLowRes(it.asset) && keptOf(it).length > 0);
  const chip = (on: boolean) => (on ? 'btn dark small' : 'btn ghost small');

  return (
    <>
      {coach && <VoiceCoach mode={coach} lines={voLines} total={total} source={canvas} startedAt={coachAt} onGo={coachGo} onEnd={(keep) => void coachEnd(keep)} />}
      <h1 className="h1">Montaje</h1>
      {!editing && !opening && <p className="lead">Toca “Editar por mí” y se encarga: junta los clips, ajusta cada corte al sonido, quita silencios, muletillas y tomas repetidas, pone efectos de pantalla, subtítulos que destacan las palabras clave y titular, y revisa todo. Los clips sin voz entran completos y les puedes poner tu voz encima. Luego lo ajustas a tu gusto.</p>}
      {error && <div className="error">{error}</div>}
      {assets === null && !error && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
      {assets?.length === 0 && <div className="empty">Primero sube tus clips en la Biblioteca.</div>}

      <Link className="btn ghost small mt-finals" to="/centro/terminados">★ Mis videos terminados</Link>
      {(opening || retry) && (
        <div className="card mt-open" role="status">
          {retry ? (
            <>
              <p style={{ margin: 0 }}><b>Conecta tu Drive para abrir el video.</b></p>
              <button type="button" className="btn pink" onClick={retry}>Conectar y abrir</button>
            </>
          ) : (
            <p style={{ margin: 0 }}><b>{status || 'Abriendo tu video…'}</b></p>
          )}
        </div>
      )}
      {editing && !opening && (
        <div className="card mt-open">
          <p style={{ margin: 0 }}><b>{editing.final ? 'Estás arreglando' : 'Sigues con'}: {editing.title}</b></p>
          <p className="muted" style={{ margin: 0 }}>
            {editing.flat
              ? 'Este video se hizo antes de que se guardaran las ediciones, así que se abre ya unido: puedes recortarlo y ponerle voz, titular o efectos, pero no mover sus tomas ni cambiar el texto que ya trae.'
              : editing.final
                ? 'Cambia lo que quieras y toca «Exportar video». El nuevo queda en su lugar y el anterior se guarda en Versiones anteriores.'
                : 'Está todo como lo dejaste.'}
          </p>
          {editing.flat && project && <button type="button" className="btn ghost small" onClick={() => { closeOpened(); stopAll(); setItems([]); setOrder((assets ?? []).filter((a) => a.project_name === project).map((a) => a.id)); }}>Mejor volver a sus tomas</button>}
        </div>
      )}

      {assets && assets.length > 0 && !opening && (
        <details className="card form" open={!editing}>
          <summary style={{ fontWeight: 700 }}>{editing ? 'Cambiar de proyecto o de tomas' : 'Elige qué editar'}</summary>
          <label>
            Proyecto
            <select
              value={project}
              disabled={recVoice || exporting}
              onChange={(e) => {
                stopAll();
                closeOpened();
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
                      {isLowRes(a) && <em className="low-tag">Baja calidad</em>}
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
          {project && (
            <label>
              Pieza de este video (ganchos, guion y caption)
              <select value={linked?.id ?? ''} disabled={exporting} onChange={(e) => void connectPiece(e.target.value)}>
                <option value="">{linked ? linked.title : 'Sin conectar: elige una…'}</option>
                <option value="new">+ Crear pieza «{project}»</option>
                {pieces.filter((p) => p.id !== linked?.id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </label>
          )}
          {project && linked && <p className="muted">Conectado a «{linked.title}»: sus ganchos van en «3 versiones» y su guion sale en pantalla sobre las tomas sin voz.</p>}
          {project && inProject.length === 0 && <p className="muted">Este proyecto no tiene videos.</p>}
          {project && draft && !items.length && !editing && (
            <button type="button" className="btn dark" disabled={exporting || recVoice} onClick={() => void resume()}>
              Seguir donde lo dejé ({new Date(draft.at).toLocaleDateString('es', { day: 'numeric', month: 'long' })})
            </button>
          )}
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
        </details>
      )}

      {live && (
        <div className="card live-room">
          <div className="live-head">
            <h2 style={{ margin: 0 }}>Sala de edición en vivo</h2>
            <button className="btn ghost small" onClick={() => setLive(null)}>Cerrar</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <canvas ref={liveCanvas} width={LW} height={LH} className="live-canvas" />
          </div>
          <p className="muted" style={{ margin: '8px 0' }}>{liveDone ? 'Listo: así quedó cada toma.' : status || 'Preparando…'}</p>
          <div className="live-strip">
            {live.map((c, k) => (
              <div key={k} className={`live-clip ${c.state}`} title={c.note}>
                {c.thumb ? <img src={c.thumb} alt="" /> : <i />}
                <span>{c.state === 'ok' ? `✓ ${c.len.toFixed(1)} s` : c.state === 'voice' ? `🎙 ${c.len.toFixed(1)} s` : c.state === 'out' ? '✕' : c.state === 'work' ? '…' : ''}</span>
              </div>
            ))}
          </div>
          <div className="live-line" aria-label="Así se va armando el video">
            {live.filter((c) => (c.state === 'ok' || c.state === 'voice') && c.len > 0).map((c, k) => (
              <b key={k} className={c.state} style={{ flexGrow: c.len }} />
            ))}
          </div>
          {live.some((c) => c.state === 'out') && (
            <p className="muted" style={{ margin: '8px 0 0' }}>Fuera: {live.filter((c) => c.state === 'out').map((c) => `${c.name} (${c.note})`).join('; ')}</p>
          )}
          {liveDone && items.length > 0 && (
            <button className="btn pink" style={{ marginTop: 12, width: '100%' }} onClick={() => { document.querySelector('.sticky-preview')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); playAll(); }}>
              Ver el resultado
            </button>
          )}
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
            <div className="sp-frame">
              <canvas
                ref={canvas}
                onPointerDown={(e) => {
                  if (moveText) e.currentTarget.setPointerCapture(e.pointerId);
                  dragText(e);
                }}
                onPointerMove={dragText}
                style={{ borderRadius: 14, background: '#000', touchAction: moveText ? 'none' : 'auto', outline: moveText ? '3px solid #e6247c' : 'none' }}
              />
            </div>
            {[0, 1].map((k) => (
              <video key={k} ref={(el) => { vids.current[k] = el; }} playsInline preload="auto" style={{ position: 'absolute', width: 2, height: 2, opacity: 0, pointerEvents: 'none' }} />
            ))}
            <p className="muted">Dura {fmtDur(total)} · {shotRows.filter((x) => x.seg.keep).length} tomas{autoMsg && <><br />{autoMsg}</>}</p>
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

          <ShotEditor
            rows={shotRows}
            sel={sel}
            disabled={exporting || recVoice}
            hasVoice={Boolean(voice)}
            canUndo={canUndo}
            onSelect={selectShot}
            onScrub={(t) => {
              const v = cur();
              playing.current = false;
              v?.pause();
              if (v) v.currentTime = t;
            }}
            onPatch={patchShot}
            onTrim={trimShot}
            onPlay={playShot}
            onStop={stopAll}
            onSplit={splitShot}
            onMove={moveShot}
            onFitText={fitText}
            onAll={shotToAll}
            onCalm={calmAll}
            onUndo={undoShot}
          />

          <div className="card form">
            <h2>Tu voz encima</h2>
            <p className="muted">Graba con el teleprompter: ves tu video, las palabras se pintan cuando toca decirlas y te marca las pausas. O sube un audio que ya tengas.</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn pink small" disabled={exporting || recVoice} onClick={() => void openCoach('record')}>
                {voice ? 'Grabar otra vez' : 'Grabar mi voz'}
              </button>
              <button type="button" className="btn dark small" disabled={exporting || recVoice || !voLines.length} onClick={() => void openCoach('practice')}>
                Practicar sin grabar
              </button>
              <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                Subir audio
                <input type="file" accept="audio/*,.m4a,.mp3,.wav" style={{ display: 'none' }} disabled={exporting || recVoice} onChange={(e) => { const f = e.target.files?.[0]; if (f) void voiceFile(f); e.target.value = ''; }} />
              </label>
              {voice && (
                <button type="button" className="btn ghost small" disabled={exporting || recVoice} onClick={() => void dropVoice()}>
                  Quitar voz
                </button>
              )}
            </div>
            <VoiceScript lines={script ?? baseLines} timed={voLines} total={total} talk={talk} custom={script != null} canFollow={shotLines.length > 0} disabled={exporting || recVoice} onLines={setScript} onTalk={setTalk} onAsk={() => void askVo()} />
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
                  {voice.transcript ? 'Ajustar subtítulos a mi voz' : 'Poner subtítulos de mi voz'}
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
              <p className="muted">Todo se puede cambiar en «Toma por toma» antes de exportar.</p>
            </div>
          )}

          {items.length > 0 && (() => {
            const cur = recipeOf(vtype ?? detectType(items.map(kindOf), items.map((it) => it.asset.clip_type), `${linked?.title ?? ''} ${project}`));
            return (
              <div className="card form">
                <p style={{ margin: 0, fontWeight: 700 }}>Tipo de video</p>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {RECIPES.map((r) => (
                    <button key={r.id} className={cur.id === r.id ? 'btn dark small' : 'btn ghost small'} disabled={exporting} onClick={() => applyRecipe(r)}>
                      {r.label}
                    </button>
                  ))}
                </div>
                <p className="muted" style={{ margin: 0 }}>{vtype ? cur.hint : `Lo detecté por tus tomas: ${cur.hint.toLowerCase()}`} Sigue las Skills {cur.skills.join(', ')}.</p>
                <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
                  {cur.does.map((d) => <li key={d}>{d}</li>)}
                  {cur.soon && <li>Próximamente: {cur.soon}</li>}
                </ul>
              </div>
            );
          })()}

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
              Efectos de pantalla
              <select value={fx} onChange={(e) => setFx(e.target.value as FxMode)}>
                <option value="auto">Automáticos (según cada toma)</option>
                <option value="suave">Suaves (solo zoom lento)</option>
                <option value="none">Ninguno</option>
              </select>
            </label>
            <label>
              Diseño del cuadro
              <select value={layout} onChange={(e) => { setLayout(e.target.value as Layout); viewMem.current = newMem(); }}>
                {LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </label>
            <label>
              Transición entre tomas
              <select value={trans} onChange={(e) => { setTrans(e.target.value as Transition); viewMotion.current = newMotionMem(); }}>
                {TRANSITIONS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            <label>
              Textura
              <select value={tex} onChange={(e) => setTex(e.target.value as Texture)}>
                {TEXTURES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            <label className="row" style={{ alignItems: 'center', gap: 10 }}>
              <input type="checkbox" checked={withOutro} onChange={(e) => setWithOutro(e.target.checked)} style={{ width: 24, height: 24 }} />
              Cierre con tu usuario (últimos {OUTRO} s)
            </label>
            <p className="muted">Transiciones, texturas, efectos de texto y cierre sacados de tu Biblioteca de Motion.</p>
            {!keepsPerson(layout) && style.layer === 'behind' && <p className="muted">Con este diseño el texto va delante de ti.</p>}
            {layout === 'journal' && (
              <div className="sticker-box">
                <p style={{ margin: 0, fontWeight: 700 }}>Tus stickers y fotos para el diario</p>
                <p className="muted" style={{ margin: '2px 0 8px' }}>Sube PNG de tu colección (mejor con fondo transparente) o fotos. Van alrededor de la polaroid y cambian en cada escena.</p>
                <div className="sticker-row">
                  {stickers.map((x) => (
                    <div key={x.id} className="sticker">
                      <img src={x.url} alt="" />
                      <button type="button" aria-label="Quitar sticker" onClick={() => void removeSticker(x.id)}>×</button>
                    </div>
                  ))}
                  <label className="sticker add">
                    +
                    <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void addStickers(f); }} />
                  </label>
                </div>
              </div>
            )}
            <label>
              Ritmo de los subtítulos
              <select value={pace} onChange={(e) => setPace(Number(e.target.value))}>
                {PACES.map((x) => <option key={x.hold} value={x.hold}>{x.label}</option>)}
              </select>
            </label>
            <label>
              Efecto de los subtítulos
              <select value={style.effect} onChange={(e) => up({ effect: e.target.value as SubStyle['effect'] })}>
                <option value="destacar">Destacar palabras clave</option>
                <option value="none">Ninguno</option>
                <option value="pop">Pop (aparece con rebote)</option>
                <option value="karaoke">Karaoke (palabra por palabra)</option>
                <option value="fade">Aparece suave</option>
                <option value="type">Máquina (palabra a palabra)</option>
                <option value="marker">Marcador (resalta la palabra)</option>
                <option value="rise">Suben palabra por palabra</option>
                <option value="blur">Aparecen desde borroso</option>
                <option value="scramble">Letras que se descifran</option>
                <option value="shine">Brillo que cruza el texto</option>
                <option value="wave">Ola suave</option>
                <option value="underline">Subrayado que se dibuja</option>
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
                {exporting ? `Creando video… ${prog}%` : 'Exportar video (MP4)'}
              </button>
              {exporting && (
                <button className="btn ghost small" onClick={stopAll}>
                  Cancelar
                </button>
              )}
              {out && !exporting && (
                <button className="btn dark small" onClick={() => void saveOut(out)}>
                  Guardar en el teléfono
                </button>
              )}
            </div>
            {lowUsed.length > 0 && !exporting && (
              <div className="low-note" role="note">
                <p style={{ margin: 0 }}><b>{lowUsed.length === 1 ? '1 toma se va a ver borrosa' : `${lowUsed.length} tomas se van a ver borrosas`}.</b> El archivo que subiste ya viene en baja calidad: {lowUsed.slice(0, 3).map((it) => it.asset.filename).join(', ')}{lowUsed.length > 3 ? '…' : ''}. Sube el original desde Fotos, no el que llegó por mensaje.</p>
                {lowUsed.length < items.filter((it) => keptOf(it).length > 0).length && <button type="button" className="btn dark small" onClick={() => { stopAll(); setItems((its) => its.map((it) => (isLowRes(it.asset) ? { ...it, segs: it.segs.map((s) => ({ ...s, keep: false })) } : it))); }}>Quitarlas del video</button>}
              </div>
            )}
            {exporting && <p className="muted">Deja la pantalla abierta y no cambies de app hasta que llegue a 100%.</p>}
            {out && !exporting && (
              <>
                {keptLine(out)}
                <p className="muted">Para tenerlo también en Fotos: «Guardar en el teléfono» y elige «Guardar video» en la ventana del iPhone.</p>
                <video src={out.url} controls playsInline style={{ width: '100%', maxHeight: '50vh', borderRadius: 14, background: '#000' }} />
              </>
            )}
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
                {verStep ? `${verStep} ${prog}%` : `Crear ${hooks.filter((h) => h.trim()).length || 3} versiones`}
              </button>
              {verStep && <button type="button" className="btn ghost small" onClick={stopAll}>Parar</button>}
            </div>
            {verStep && <p className="muted">Deja la pantalla abierta y no cambies de app.</p>}
            {versions.map((x, i) => (
              <div className="row" key={x.url}>
                <span style={{ wordBreak: 'normal' }}><b>Versión {i + 1}</b><br />{x.hook}{keptLine(x)}</span>
                <button type="button" className="btn dark small" onClick={() => void saveOut(x)}>Guardar en el teléfono</button>
              </div>
            ))}
          </div>

        </>
      )}
    </>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import './montage.css';
import './terminados.css';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ensureFinalsFolder, ensureProjectFolder, uploadFile, widenDrive } from '../lib/drive';
import { GONE, NO_PERMISSION } from '../lib/drivemsg';
import { SALE } from '../lib/edicion';
import { NEEDS_DRIVE, ensureDrive, getClip, inPool, putClip } from '../lib/clipcache';
import { FINAL_COLS, draftOf, editOfFinal, saveEdit, type Edit, type Final } from '../lib/edits';
import { openEar, transcribeAudio, type Transcript } from '../lib/transcribe';
import { fmtDur, isLowRes } from '../lib/clipmeta';
import { autoSegments, captionSpan, giveTime, readSecs, segLen, speedOf, splitWords, stamp, wholeClip, type Seg } from '../lib/segments';
import { ShotEditor, type ShotRef } from '../components/ShotEditor';
import { sharpen } from '../lib/sharpen';
import { toneOf, type Tone } from '../lib/tone';
import { planCuts } from '../lib/cutplan';
import { findBeat, nearBeat } from '../lib/beats';
import { loadPrefs, pushPrefs } from '../lib/prefs';
import { useToast } from '../lib/toast';
import { HEADLINE_SECS, autoEdit, drawHeadline, montageTime, type Check } from '../lib/autoedit';
import { CUSTOM_FONTS, DEFAULT_STYLE, FONT_GROUPS, FONT_LABELS, FORMATS, HOLD, PACES, PRESETS, drawCaption, loadStyle, registerCustomFont, saveStyle, type SubStyle } from '../lib/substyle';
import { DUCK, loadSound, mono, renderMontage, voiceMix } from '../lib/render';
import { NEW_SFX, RATE, buildLayer, toWav, type Cue, type Ev, type SfxCfg } from '../lib/sfx';
import { calmSpan, chosen, sfxEvents } from '../lib/sfxplan';
import { checkVoice, type VoiceReport } from '../lib/voicecheck';
import { COVERED, editBrief } from '../lib/brief';
import { SfxPanel, VoiceNote, cueList } from '../components/editor/SfxPanel';
import { BriefPanel } from '../components/editor/BriefPanel';
import { fillThumbs, thumbOf } from '../lib/thumbs';
import { VideoCutout } from '../lib/segment';
import { LOOKS, brandText, loadBrand, newSlide, photoBg, queueOpen, saveBrand, withLook, type Brand, type Look } from '../lib/design';
import { captionForLook, drawFixedHeadline, drawLookHeadline } from '../lib/videolook';
import { decodeVoice, loadVoice, removeVoice, startMic, storeVoice, storeVoiceText, type Voice } from '../lib/voiceover';
import { getFile, listFiles, putFile } from '../lib/mediastore';
import { forgetMine, mineChanged } from '../lib/mirror';
import { Icon } from '../components/Icon';
import { drawWithFx, frameFx, shotAt, type FxMode, type Kind } from '../lib/motion';
import { cutSilences, dropRetakes, loudness, snapToSound, trimBroll } from '../lib/cleancut';
import { inLen, styleFx, type FxStyle } from '../lib/fx';
import { activeAt, drawEl, fetchMedia, innerTime, loadMedia, popSound, stash, toDrive, type El, type Loaded, type MediaRef } from '../lib/elements';
import { readPace } from '../lib/pacing';
import { parseOrder } from '../lib/askedit';
import { VARIANTS, applyVariant, type Variant } from '../lib/variants';
import { Timeline, type Block } from '../components/editor/Timeline';
import { PlayBar } from '../components/editor/PlayBar';
import { ScriptList } from '../components/editor/ScriptList';
import { gfxOf, type Gfx } from '../lib/gfx';
import { AskPanel, CoverPanel, ElementsPanel, PacePanel, SoundPanel } from '../components/editor/panels';
import '../components/editor/editor.css';
import { openClip } from '../lib/render';
import { LAYOUTS, journalGeom, decorate, isStep, keepsPerson, listTotal, newMem, placeFrame, stepLabel, type Layout, type Mem } from '../lib/layouts';
import { OUTRO, TEXTURES, TRANSITIONS, newMotionMem, outro, texture, transition, type MotionMem, type Texture, type Transition } from '../lib/vmotion';
import { LH, LW, drawScan, drawVoice } from '../lib/livehud';
import { bestMoment, speakSecs, type Moment } from '../lib/bestshots';
import { isAnimName, isAnimNote } from '../lib/reel';
import { TALK, timeline, type ScriptLine } from '../lib/prompter';
import { VoiceCoach } from '../components/VoiceCoach';
import { VoiceScript } from '../components/VoiceScript';
import { formulaOf } from '../lib/formulas';
import { autoTitle, demoAt, phoneBox, screenTitles, scriptTitles, tapFrom } from '../lib/demo';
import { screenCuts } from '../lib/screencuts';
import { RECIPES, detectType, recipeOf, type Recipe, type VideoType } from '../lib/recipes';
import { ClipSheet } from '../components/ClipWall';
import { PIECE_COLS, createPieceFor, hooksOf, linkPiece, pieceFor, scriptLines, type LinkPiece } from '../lib/projectLink';

type Asset = { id: string; filename: string | null; drive_file_id: string | null; project_name: string | null; duration_seconds: number | null; thumbnail: string | null; transcript: Transcript | null; theme?: string | null; shot_at?: string | null; clip_type?: string | null; width?: number | null; height?: number | null; notes?: string | null };
/** Animación ya terminada (del Centro o de Drive): entra completa y sin texto encima. */
const madeAnim = (a: Asset) => isAnimNote(a.notes) || isAnimName(a.filename);
type Item = { asset: Asset; blob: Blob; url: string; segs: Seg[]; bestT?: number; still?: HTMLCanvasElement };
type Out = { file: File; url: string };
const ASSET_COLS = 'id,filename,drive_file_id,project_name,duration_seconds,thumbnail,transcript,clip_type,width,height,notes,theme,shot_at';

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

async function smallCover(url: string): Promise<string | null> {
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => undefined);
  if (!img.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = 270;
  c.height = 480;
  c.getContext('2d')!.drawImage(img, 0, 0, 270, 480);
  return c.toDataURL('image/jpeg', 0.7);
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

/** Lo que también se regresa cuando el cambio fue de subtítulos o de música. */
type Extra = { style?: SubStyle; music?: { media: MediaRef; vol: number } | null };
type Tool = 'guion' | 'toma' | 'elementos' | 'texto' | 'sonido' | 'estilo' | 'pedir';
const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: 'toma', label: 'Tomas', icon: 'M3 5h18v14H3zM8 5v14M16 5v14' },
  { id: 'elementos', label: 'Elementos', icon: 'M4 4h11v11H4zM9 18h11V8' },
  { id: 'texto', label: 'Texto', icon: 'M5 6V4h14v2M12 4v16M9 20h6' },
  { id: 'sonido', label: 'Sonido', icon: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4' },
  { id: 'estilo', label: 'Estilo', icon: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z' },
  { id: 'pedir', label: 'Pedir', icon: 'M4 5h16v11H9l-5 4z' },
  { id: 'guion', label: 'Guion', icon: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5' }
];
/** Tamaño de la vista previa respecto al video final. */
const VIEW = typeof window !== 'undefined' && window.innerWidth < 1180 ? 0.5 : 0.75;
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

const creator = (st: SubStyle): SubStyle => ({ ...(PRESETS.find((p) => p.style.effect === 'pila')?.style ?? st), layer: st.layer });
const pickLookStyle = (b: SubStyle): Partial<SubStyle> => ({ font: b.font, color: b.color, hl: b.hl, bgMode: b.bgMode, bgColor: b.bgColor, bgOp: b.bgOp, outline: b.outline, shadow: b.shadow });

export function Montage() {
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [project, setProject] = useState('');
  // Tomas de otros días o proyectos que sumaste a este video desde la Galería.
  const [mixed, setMixed] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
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
  const past = useRef<{ items: Item[]; els: El[]; what: string; at: number; more?: Extra }[]>([]);
  const nav = useNavigate();
  const [expErr, setExpErr] = useState('');
  useEffect(() => void loadSound().catch(() => undefined), []);
  // Mesa de edición: pestaña de arriba y herramienta abierta.
  const [tab, setTab] = useState<'editar' | 'portada' | 'exportar'>('editar');
  const [tool, setTool] = useState<Tool>('toma');
  const [els, setEls] = useState<El[]>([]);
  const elsRef = useRef<El[]>([]);
  elsRef.current = els;
  const [selEl, setSelEl] = useState<string | null>(null);
  const loaded = useRef(new Map<string, Loaded>());
  const loading = useRef(new Set<string>());
  const elFrame = useRef(new Map<string, CanvasImageSource>());
  const [elBusy, setElBusy] = useState('');
  const [music, setMusic] = useState<{ media: MediaRef; vol: number } | null>(null);
  const musicRef = useRef(music);
  musicRef.current = music;
  const musicBuf = useRef<AudioBuffer | null>(null);
  const musicPlay = useRef<{ node: AudioBufferSourceNode; gain: GainNode } | null>(null);
  // Efectos de sonido: qué suena, la capa ya hecha para la vista previa y lo que se revisó de la voz.
  const [sfx, setSfx] = useState<SfxCfg>(NEW_SFX);
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const [cues, setCues] = useState<Cue[]>([]);
  const [sfxBusy, setSfxBusy] = useState('');
  const [voiceOk, setVoiceOk] = useState<{ key: string; report: VoiceReport } | null>(null);
  const [autoCheck, setAutoCheck] = useState(true);
  const [does, setDoes] = useState<Record<string, string>>({});
  const [zones, setZones] = useState(false);
  const zonesRef = useRef(zones);
  zonesRef.current = zones;
  const sfxLayer = useRef<AudioBuffer | null>(null);
  const sfxPlay = useRef<{ node: AudioBufferSourceNode; at: number } | null>(null);
  const dryVoice = useRef<{ key: string; data: Float32Array } | null>(null);
  const [soundBusy, setSoundBusy] = useState('');
  const lastNow = useRef(0);
  const [refLens, setRefLens] = useState<number[] | null>(null);
  const [paceBusy, setPaceBusy] = useState('');
  const [log, setLog] = useState<{ me: string; it: string; ok: boolean }[]>([]);
  const [levels, setLevels] = useState<Map<Blob, Float32Array>>(new Map());
  const [frames, setFrames] = useState<{ url: string; why: string; big: HTMLCanvasElement }[]>([]);
  const [pick, setPick] = useState(0);
  const [coverText, setCoverText] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState('');
  const coverUsed = useRef(false);
  /** Hay un análisis largo en marcha: la vista previa espera. */
  const heavy = useRef(false);
  const lastDrawn = useRef({ t: -1, i: -1 });
  const cuedAt = useRef(0);
  const stillShown = useRef(-1);
  const primed = useRef(false);
  const variant = useRef<Variant | null>(null);
  const [vars, setVars] = useState<string[]>(['igual']);
  const [canUndo, setCanUndo] = useState(false);
  const [fmtId, setFmtId] = useState(() => loadPrefs().fmtId);
  const [fit, setFit] = useState<'cover' | 'contain'>(() => loadPrefs().fit);
  const [exporting, setExporting] = useState(false);
  const [out, setOut] = useState<Out | null>(null);
  const [prog, setProg] = useState(0);
  /** Lo que se ve abajo es la prueba de 10 segundos, no el video completo. */
  const [test, setTest] = useState(false);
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
  const [headHold, setHeadHold] = useState(false);
  const headHoldRef = useRef(headHold);
  headHoldRef.current = headHold;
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
  // Clips que subiste directo a Drive: falta tu permiso para verlos. Guarda lo que se repite al darlo.
  const [permit, setPermit] = useState<(() => void) | null>(null);
  const [asking, setAsking] = useState(false);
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
  /** Esperando que ella toque el botón en el video. */
  const [tapping, setTapping] = useState(false);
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
  // Luz y color automáticos: cada toma trae su corrección (`Seg.tone`); esto la muestra o la quita en todo el video.
  const [grade, setGrade] = useState(true);
  const [toning, setToning] = useState('');
  const gradeRef = useRef(grade);
  gradeRef.current = grade;
  /** Si el equipo no alcanza a corregir en vivo, se ve corregido en pausa y en el video final. */
  const liveTone = useRef({ n: 0, ms: 0, off: false });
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
    setHeadHold(Boolean(r.hold));
    viewMem.current = newMem();
    viewMotion.current = newMotionMem();
    setStyle((st) => {
      return { ...st, ...(r.look ? pickLookStyle(captionForLook(withLook(brandRef.current, r.look))) : {}), effect: r.effect, ...r.caption };
    });
    if (r.effect === 'pila') {
      setStyle(creator);
      setHeadline('');
    }
    // «Cine» ya pone tu gancho en grande: un titular encima lo repetiría.
    if (r.effect === 'cine' || r.effect === 'demo') setHeadline('');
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
  const tryStop = useRef(0);
  const audio = useRef<{ el: HTMLVideoElement; ctx: AudioContext; gain: GainNode } | null>(null);
  // Voz encima del montaje.
  const [params] = useSearchParams();
  const [voice, setVoice] = useState<Voice | null>(null);
  const [voiceMsg, setVoiceMsg] = useState('');
  const [voiceLang, setVoiceLang] = useState<'spanish' | 'english'>('spanish');
  const [recVoice, setRecVoice] = useState(false);
  const [clipVol, setClipVol] = useState(1);
  const clipVolRef = useRef(1);
  clipVolRef.current = clipVol;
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
    if (added.length) mineChanged();
    if (added.length) toast(added.length === 1 ? 'Sticker agregado.' : `${added.length} stickers agregados.`);
  }
  async function removeSticker(id: string) {
    await forgetMine('img', id);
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
      mineChanged();
      toast('Letra agregada.');
    } catch {
      toast('Ese archivo de letra no se pudo leer. Usa .ttf, .otf o .woff.');
    }
  }
  async function removeFont(key: string) {
    const id = key.replace('custom:', '');
    await forgetMine('font', id).catch(() => undefined);
    delete CUSTOM_FONTS[key];
    if (style.font === key) up({ font: 'moderna' });
    setFontTick((n) => n + 1);
  }
  function dragText(e: RPointerEvent<HTMLCanvasElement>) {
    if ((!moveText && !selEl) || (e.type === 'pointermove' && e.buttons === 0)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(96, Math.max(4, ((e.clientY - r.top) / r.height) * 100));
    if (moveText) up({ x: Math.round(x), y: Math.round(y) });
    else if (selEl) patchEl(selEl, { x: Math.round(x), y: Math.round(y) }, 'pos');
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
        // Viene de la Galería con tomas escogidas de distintos días.
        const picks = params.get('v') ? [] : (params.get('c') ?? '').split(',').filter((id) => list.some((a) => a.id === id));
        if (picks.length) {
          setProject(params.get('n')?.trim() || 'Video nuevo');
          setMixed(picks);
          setOrder(picks);
          return;
        }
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
    const { data } = await supabase.from('studio_pieces').select(PIECE_COLS).neq('status', 'published').eq('on_hold', false).is('archived_at', null).order('updated_at', { ascending: false }).limit(120);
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
  if (project && !projects.includes(project)) projects.unshift(project);
  const inProject = (assets ?? []).filter((a) => a.project_name === project || mixed.includes(a.id));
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

  /** El botón que lo pide está más abajo: al salir el aviso, la pantalla va a él. */
  const showCard = useCallback((el: HTMLDivElement | null) => { el?.scrollIntoView({ block: 'center' }); }, []);
  /** Pide a Google el permiso para ver tus clips (desde un toque) y sigue con lo que estabas haciendo. */
  async function allow(next: () => void) {
    setAsking(true);
    setError('');
    try {
      await widenDrive();
      setPermit(null);
      next();
    } catch (e) {
      setError((e as Error).message);
    }
    setAsking(false);
  }
  async function prepare(ids: string[] = order, auto = false) {
    setError('');
    setPermit(null);
    setReport([]);
    setMsg('');
    dropOut();
    setItems([]);
    clearShots();
    // Empezar de nuevo con «Editar por mí» es otro video, no un arreglo del que tenías abierto.
    if (auto) closeOpened();
    if (auto) {
      setTab('editar');
      setCoverText('');
      setFrames([]);
      setCoverUrl(null);
      coverUsed.current = false;
      setSfx(NEW_SFX);
      setDoes({});
      setVoiceOk(null);
    }
    try {
      await ensureDrive();
      let list: Item[] = [];
      // Lo que guardaste con «Guardar» en este proyecto: recortes, frases quitadas y titular.
      const saved = auto ? null : (openedRef.current ?? (await draftOf(project))?.edit);
      if (saved?.headline) setHeadline(saved.headline);
      if (saved) openExtras(saved);
      let skipped = 0;
      let lost = 0;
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
        // Un clip que borraste de Drive no detiene el video: se sigue con los demás.
        const blob = await (blobs.get(a.drive_file_id) ?? getClip(a.drive_file_id)).catch((e: Error) => {
          if (e.message === GONE) return null;
          throw e;
        });
        if (!blob) {
          if (auto) liveUp(n, { state: 'out', note: 'ya no existe' });
          lost++;
          continue;
        }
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
          // Las animaciones ya vienen con su texto y su ritmo: entran completas.
          if (auto && madeAnim(a)) {
            segs = wholeClip(d);
            liveUp(n, { state: 'ok', note: 'animación', len: d });
          } else if (auto && a.clip_type === 'pantalla') {
            // Una grabación de pantalla cuenta una historia en orden: entra entera, sin las esperas.
            setStatus(`Quitando las esperas de tu grabación de pantalla (${n + 1} de ${ids.length})…`);
            segs = await screenCuts({ blob, url, name: a.filename ?? '' }, d).catch(() => wholeClip(d));
            liveUp(n, { state: 'ok', note: 'grabación de pantalla', len: segs.reduce((x, sg) => x + sg.end - sg.start, 0) });
          } else if (auto) {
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
            segs = m ? [{ start: m.start, end: m.end, text: '', keep: true, ...(m.tone ? { tone: m.tone } : {}) }] : trimBroll(d);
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
        // Las tomas con voz también llevan su luz y su color.
        if (auto && a.transcript) {
          const kept = segs.filter((sg) => sg.keep);
          const tone = kept.length ? await toneOf({ blob, url, name: a.filename ?? '' }, kept[0].start, kept[kept.length - 1].end).catch(() => undefined) : undefined;
          if (tone) segs = segs.map((sg) => ({ ...sg, tone }));
        }
        list.push({ asset: a.duration_seconds ? a : { ...a, duration_seconds: await probeDuration(url) }, blob, url, segs, bestT });
      }
      if (lost && !list.length) throw new Error('Estos clips ya no existen. Súbelos otra vez en la Biblioteca.');
      if (lost) toast(lost === 1 ? 'Un clip ya no existe. Seguí sin él.' : `${lost} clips ya no existen. Seguí sin ellos.`, 'error');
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
      // Todo sin voz: el plan de cortes decide orden, ritmo y frases (lib/cutplan.ts).
      const planned = auto && moments.length >= 3 && list.every((it) => !it.asset.transcript && !madeAnim(it.asset));
      const spare: { i: number; n: number; note: string; msg: string }[] = [];
      if (auto && moments.length > 3) {
        const byQ = [...moments].sort((x, y) => x.m.quality - y.m.quality);
        let left = moments.length;
        let len = moments.reduce((a, x) => a + (x.m.end - x.m.start), 0);
        for (const x of byQ) {
          if (left <= 3) break;
          const tooMuch = !planned && lines0.length > 0 && len - (x.m.end - x.m.start) >= voTotal + 1;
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
        const fm = formulaOf(piece?.title);
        // Si el titular se queda fijo con esa misma frase, no se repite abajo.
        const fixed = fm?.title === 'fijo' ? (piece?.cover_text || piece?.hook || '') : '';
        // En una demo la pantalla lleva los títulos del guion, no sus frases.
        const demo = list.some((it) => it.asset.clip_type === 'pantalla');
        const lines = demo ? [] : scriptLines(piece).filter((l) => !fixed.includes(l));
        let planNote = '';
        // Cada toma recibe solo el texto que se alcanza a leer mientras dura; lo que no cabe pasa a la siguiente.
        const fill = () => {
          const queue = [...lines];
          const out = list.map((it) => {
            if (it.asset.transcript || madeAnim(it.asset)) return it.segs;
            const d = it.asset.duration_seconds ?? it.segs[0]?.end ?? 0;
            return it.segs.map((sg) => {
              if (!sg.keep || sg.text) return sg;
              let text = '';
              if (queue.length) {
                const [head, rest] = splitWords(queue[0], Math.max(3, Math.floor((d - 0.5) * 2.6)));
                text = head;
                if (rest) queue[0] = rest;
                else queue.shift();
              }
              return giveTime({ ...sg, text }, Math.max(2.2, readSecs(text)), 0, d);
            });
          });
          return { out, left: queue.length };
        };
        const kindTexts = `${piece?.title ?? ''} ${lines.join(' ')} ${project}`;
        const r = recipeOf(vtype ?? fm?.type ?? detectType(list.map(kindOf), list.map((it) => it.asset.clip_type), kindTexts));
        const head = fm?.title === 'no' ? '' : (piece?.cover_text || piece?.hook || '').trim();
        let filled = { out: list.map((it) => it.segs), left: 0 };
        if (r.layout === 'demo') {
          const spoken = list.filter((it) => it.asset.clip_type !== 'pantalla').flatMap((it) => it.segs.filter((sg) => sg.keep).map((sg) => sg.text)).join(' ');
          const left = screenTitles(scriptTitles(piece?.script), spoken);
          for (const it of list) if (it.asset.clip_type === 'pantalla') it.segs = it.segs.map((sg) => (sg.keep && !sg.title && left.length ? { ...sg, title: left.shift() } : sg));
          filled = { out: list.map((it) => it.segs), left: 0 };
        }
        if (planned) {
          const live = moments.filter((x) => list[x.i].segs.some((sg) => sg.keep));
          const plan = planCuts(
            live.map((x) => ({ id: x.i, dur: list[x.i].asset.duration_seconds ?? x.m.end, m: x.m })),
            lines,
            { headline: head.replace(/\n/g, ' '), headSecs: head && fm?.title !== 'fijo' && !r.hold ? HEADLINE_SECS : 0, outro: OUTRO + 0.4, free: r.id === 'lugar' || r.id === 'producto' }
          );
          for (const id of plan.out) {
            const x = live.find((y) => y.i === id)!;
            dropped.push(`${x.name} (sobraba o se parecía a otra)`);
            liveUp(x.n, { state: 'out', note: 'sobraba para el guion', len: 0 });
          }
          const gone = list.filter((_, i) => !plan.cuts.some((c) => c.id === i)).map((it) => ({ ...it, segs: it.segs.map((sg) => ({ ...sg, keep: false })) }));
          list = [...plan.cuts.map((c) => ({ ...list[c.id], segs: [c.seg], bestT: (c.seg.start + c.seg.end) / 2 })), ...gone];
          filled = { out: list.map((it) => it.segs), left: plan.left };
          planNote = `Orden y ritmo: abre tu toma más llamativa, ${plan.cuts.length} cortes de distinto largo${plan.reused ? ` y ${plan.reused} salen de otra parte de un clip que ya tenías` : ''}`;
          if (r.id !== 'lugar' && r.id !== 'producto') planNote = planNote.replace('abre tu toma más llamativa, ', 'tus tomas en su orden, ');
        } else filled = fill();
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
          const kept = list.filter((x) => x.asset.id === it.asset.id).flatMap((x) => x.segs).filter((sg) => sg.keep);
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
        if (planNote) res.checks.push({ ok: true, text: planNote });
        if (list.some((it) => it.segs.some((sg) => sg.tone))) res.checks.push({ ok: true, text: 'Luz y color corregidos en cada toma para que todas se vean del mismo video' });
        res.checks.push({ ok: true, text: 'Efectos de pantalla según cada toma y subtítulos que destacan la palabra clave' });
        if (lines.length) res.checks.push(filled.left ? { ok: false, text: `Al guion de «${piece?.title}» le faltan ${filled.left} frases en pantalla: no hay tomas para leerlas con calma. Agrega más tomas o acorta el guion` } : { ok: true, text: `El guion de «${piece?.title}» va sobre las tomas sin voz, con tiempo para leerlo` });
        if (piece?.cover_text || piece?.hook) res.headline = fm?.title === 'no' ? '' : (piece.cover_text || piece.hook || '').trim();
        res.checks.push({ ok: true, text: `Tipo de video: ${r.label}. Seguí ${r.skills.join(', ')}` });
        if (r.look) {
          res.style = { ...res.style, ...pickLookStyle(captionForLook(withLook(brandRef.current, r.look))) };
          setBrandState((b) => withLook(b, r.look as Look));
          setHeadLook('look');
        }
        res.style = { ...res.style, effect: r.effect, ...r.caption };
        // «Creadora» va arriba, sobre tu cabeza, y hace de titular.
        if (r.effect === 'pila') {
          res.style = creator(res.style);
          res.headline = '';
        }
        if (r.effect === 'cine' || r.effect === 'demo') res.headline = '';
        setVtype(r.id);
        setFx(r.fx);
        setLayout(r.layout);
        setTrans(r.transition);
        setTex(r.texture);
        setHeadHold(fm ? fm.title === 'fijo' : Boolean(r.hold));
        setWithOutro(true);
        setGrade(true);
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
      if ((e as Error).message === NO_PERMISSION) {
        setLive(null);
        setPermit(() => () => void prepare(ids, auto));
      } else setError((e as Error).message);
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
      style, fmtId, fit, fx, layout, trans, tex, withOutro, grade, clipVol, pace, script, talk, els, music, ref: refLens, brand, headLook, headHold, vtype, hooks, sfx: sfxRef.current, does,
      voice: voice && o?.voice && voiceSaved.current === voice.blob ? { ...o.voice, transcript: voice.transcript } : null,
      localVoice: Boolean(voice && voiceSaved.current !== voice.blob)
    };
  }
  /** Elementos, música e inspiración que vienen con la edición guardada. */
  function openExtras(e: Edit) {
    setEls(e.els ?? []);
    setMusic(e.music ?? null);
    setRefLens(e.ref ?? null);
    // Una edición de antes no estrena sonidos sola: ella los prende.
    setSfx(e.sfx ?? { on: false });
    setDoes(e.does ?? {});
    setVoiceOk(null);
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
    setMixed(list0.map((x) => x.asset_id).filter((x) => x !== final?.id));
    setOrder([...new Set(list0.map((x) => x.asset_id))].filter((x) => x !== final?.id));
    setHeadline(edit.headline ?? '');
    if (edit.style) setStyle(edit.style);
    openExtras(edit);
    if (edit.pace) setPace(edit.pace);
    setScript(edit.script ?? null);
    setTalk(edit.talk ?? TALK);
    if (edit.fmtId) setFmtId(edit.fmtId);
    if (edit.fit) setFit(edit.fit);
    if (edit.fx) setFx(edit.fx);
    if (edit.brand) setBrandState(edit.brand);
    if (edit.headLook) setHeadLook(edit.headLook);
    setHeadHold(edit.headHold ?? false);
    if (edit.hooks) setHooks(edit.hooks);
    setVtype(edit.vtype ?? null);
    setLayout(edit.layout ?? 'full');
    setTrans(edit.trans ?? 'none');
    setTex(edit.tex ?? 'none');
    setWithOutro(edit.withOutro ?? false);
    setGrade(edit.grade ?? true);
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
    setPermit(null);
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
      else if ((err as Error).message === NO_PERMISSION) setPermit(() => () => void openFinal(id, true));
      else setError((err as Error).message);
    }
    setOpening(false);
  }
  async function resume(ask = false) {
    if (!draft) return;
    setRetry(null);
    setPermit(null);
    setOpening(true);
    try {
      if (ask) await ensureDrive();
      await openEdit(draft.edit, null, ask);
    } catch (e) {
      setStatus('');
      if ((e as Error).message === NEEDS_DRIVE) setRetry(() => () => void resume(true));
      else if ((e as Error).message === NO_PERMISSION) setPermit(() => () => void resume(true));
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
  // Al abrir el editor ya hay una toma elegida: sus ajustes se ven sin tener que buscarlos.
  useEffect(() => {
    if (!items.length || sel) return;
    const i = items.findIndex((it) => it.segs.some((x) => x.keep));
    if (i >= 0) setSel({ i, k: items[i].segs.findIndex((x) => x.keep) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  // Miniaturas que faltan: primero lo que ya está en el teléfono; si no, solo un pedacito desde Drive.
  useEffect(() => {
    const need = inProject.filter((a) => !a.thumbnail && a.drive_file_id);
    if (!project || !need.length || status || exporting) return undefined;
    const stop = { now: false };
    void fillThumbs(need.map((a) => ({ id: a.id, drive: a.drive_file_id!, name: a.filename ?? '' })), (id, thumbnail) => setAssets((l) => l && l.map((a) => (a.id === id ? { ...a, thumbnail } : a))), stop);
    return () => {
      stop.now = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, mixed.length, assets === null, Boolean(status), exporting]);
  /** Miniatura de una toma: la del clip o, si no tiene, su foto recién sacada. */
  const thumbUrls = useRef(new Map<string, string>());
  function thumbFor(it: Item): string | null {
    const t = assets?.find((a) => a.id === it.asset.id)?.thumbnail ?? it.asset.thumbnail;
    if (t) return t;
    if (!it.still) return null;
    let url = thumbUrls.current.get(it.asset.id);
    if (!url) {
      url = thumbOf(it.still, it.still.width, it.still.height);
      thumbUrls.current.set(it.asset.id, url);
    }
    return url;
  }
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
  }, [items, project, exporting, headline, style, fmtId, fit, fx, layout, trans, tex, withOutro, grade, clipVol, pace, script, talk, els, music, refLens, brand, headLook, headHold, vtype, hooks, sfx, does, voice]);

  const total = items.reduce((a, it) => a + keptOf(it).reduce((x, s) => x + segLen(s), 0), 0);
  totalRef.current = total;

  // --- reproducción en secuencia (usa solo refs) ---
  /** Primer toque: despierta los dos reproductores, que en el iPhone no enseñan nada hasta que corren una vez. */
  function prime() {
    if (primed.current) return;
    primed.current = true;
    vids.current.forEach((v) => {
      if (!v || !v.src || !v.paused) return;
      v.muted = true;
      void v.play().then(() => {
        if (!playing.current) v.pause();
      }).catch(() => undefined);
    });
  }
  function run(v: HTMLVideoElement) {
    v.muted = recVoiceRef.current;
    v.play().catch((e: Error) => {
      if (!playing.current || e.name === 'AbortError') return;
      // Una toma que se repasa sola después de un ajuste no debe asustar con un error.
      if (solo.current) {
        playing.current = false;
        solo.current = null;
        return;
      }
      stopAll();
      setError('Se detuvo la reproducción. Toca «Ver el montaje» otra vez.');
    });
  }
  /** Pone un clip en su primer cuadro útil; con `play`, además arranca. */
  function cue(v: HTMLVideoElement, it: Item, play: boolean, start = keptOf(it)[0]?.start ?? 0) {
    cuedAt.current = performance.now();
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
  function startClip(i: number, from?: number) {
    const it = itemsRef.current[i];
    const old = cur();
    const other = vids.current[1 - act.current];
    if (!it || !old || !other) return;
    if (other.src === it.url && (old.src !== it.url || ready.current === i)) {
      old.pause();
      act.current = 1 - act.current;
    }
    idx.current = i;
    cue(cur()!, it, true, from);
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
    const off = nowAt();
    if (off < voiceRef.current.buffer.duration) node.start(0, off);
    voicePlay.current = { node, at: a.ctx.currentTime - off };
  }
  /** Segundo de la voz que suena ahora, o null si no está sonando. */
  function voiceTime(): number | null {
    return voicePlay.current && audio.current ? audio.current.ctx.currentTime - voicePlay.current.at : null;
  }

  function playAll() {
    window.clearTimeout(tryStop.current);
    playFrom(0);
  }
  /** Reproduce desde cualquier segundo del video final. */
  function playFrom(sec: number) {
    stopVoice();
    stopMusic();
    solo.current = null;
    const needs = voiceRef.current || clipVol !== 1 || audio.current || musicRef.current || elsRef.current.some((e) => e.pop) || (sfxRef.current.on && sfxLayer.current) || itemsRef.current.some((it) => it.segs.some((x) => x.vol != null));
    if (needs) void ensureAudio()?.ctx.resume();
    const to = locate(sec) ?? locate(0);
    if (!to) return;
    playing.current = true;
    lastNow.current = sec;
    if (sec > 0.05) ready.current = -1;
    startClip(to.i, to.t);
  }
  const nowAt = () => {
    const v = cur();
    return v && idx.current >= 0 ? montageTime(itemsRef.current, idx.current, v.currentTime) : 0;
  };
  function seekTo(sec: number) {
    const to = locate(sec);
    const v = cur();
    if (!to || !v) return;
    if (playing.current) stopAll();
    idx.current = to.i;
    lastNow.current = sec;
    cue(v, itemsRef.current[to.i], false, to.t);
  }
  function togglePlay() {
    window.clearTimeout(tryStop.current);
    if (playing.current) return stopAll();
    const n = nowAt();
    playFrom(n > totalRef.current - 0.3 ? 0 : n);
  }
  function stopSfx() {
    const p = sfxPlay.current;
    sfxPlay.current = null;
    try {
      p?.node.stop();
    } catch { /* ya había terminado */ }
  }
  function stopMusic() {
    stopSfx();
    const m = musicPlay.current;
    musicPlay.current = null;
    try {
      m?.node.stop();
    } catch { /* ya había terminado */ }
  }
  /** Momentos donde se habla (voz encima o tomas con voz): ahí la música baja. */
  function talkTimes(): { from: number; to: number }[] {
    if (voiceRef.current) return voiceSegs.current.length ? voiceSegs.current.map((x) => ({ from: x.start, to: x.end })) : [{ from: 0, to: voiceRef.current.buffer.duration }];
    const out: { from: number; to: number }[] = [];
    let at = 0;
    for (const it of itemsRef.current)
      for (const x of it.segs) {
        if (!x.keep) continue;
        const to = at + segLen(x);
        if (kindOf(it) === 'talk' && (x.vol ?? 1) > 0) {
          const last = out[out.length - 1];
          if (last && at - last.to < 0.5) last.to = to;
          else out.push({ from: at, to });
        }
        at = to;
      }
    return out;
  }
  /** Música, volumen por toma y «pops» en vivo, igual que en el video final. */
  function mixLive(it: Item, t: number) {
    const a = audio.current;
    if (!a) return;
    const now = montageTime(itemsRef.current, idx.current, t);
    const seg = it.segs.find((x) => x.keep && t >= x.start && t < x.end);
    a.gain.gain.value = clipVolRef.current * (seg?.vol ?? 1);
    if (recVoiceRef.current) return;
    const m = musicRef.current;
    if (m && musicBuf.current && !musicPlay.current) {
      const node = a.ctx.createBufferSource();
      const gain = a.ctx.createGain();
      node.buffer = musicBuf.current;
      node.loop = true;
      gain.gain.value = 0;
      node.connect(gain).connect(a.ctx.destination);
      node.start(0, now % musicBuf.current.duration);
      musicPlay.current = { node, gain };
    }
    if (m && musicPlay.current) musicPlay.current.gain.gain.setTargetAtTime(m.vol * (talkTimes().some((x) => now >= x.from - 0.1 && now < x.to + 0.1) ? DUCK : 1), a.ctx.currentTime, 0.1);
    const layer = sfxRef.current.on ? sfxLayer.current : null;
    if (layer) {
      // La capa va pegada a la imagen: si el video se atrasó o cambió de toma, se vuelve a poner en su lugar.
      const p = sfxPlay.current;
      if (!p || p.node.buffer !== layer || Math.abs(a.ctx.currentTime - p.at - now) > 0.09) {
        stopSfx();
        const node = a.ctx.createBufferSource();
        node.buffer = layer;
        node.connect(a.ctx.destination);
        if (now < layer.duration) node.start(0, now);
        sfxPlay.current = { node, at: a.ctx.currentTime - now };
      }
    } else for (const e of elsRef.current) if (e.pop && e.from >= lastNow.current && e.from < now) popSound(a.ctx, a.ctx.destination, a.ctx.currentTime);
    lastNow.current = now;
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
    window.clearTimeout(tryStop.current);
    cancelled.current = true;
    playing.current = false;
    solo.current = null;
    stopMusic();
    stopVoice();
    vids.current.forEach((v) => v?.pause());
  }

  // ── Toma por toma ───────────────────────────────────────────────────────
  /** Punto de la toma que se enseña al tocarla: ya sin transición y con su texto puesto. */
  const shownAt = (s: Seg) => Math.min((s.start + s.end) / 2, s.start + 0.9 * speedOf(s));
  function clearShots() {
    setSel(null);
    setSelEl(null);
    past.current = [];
    setCanUndo(false);
  }
  /** Recuerda cómo estaba para «Deshacer». Mover el mismo control seguido cuenta como un solo cambio. */
  function remember(what: string, more?: Extra) {
    const last = past.current[past.current.length - 1];
    const now = Date.now();
    if (last && last.what === what && now - last.at < 1500) {
      last.at = now;
      return;
    }
    past.current = [...past.current.slice(-29), { items: itemsRef.current, els: elsRef.current, what, at: now, more }];
    setCanUndo(true);
  }
  function selectShot({ i, k }: ShotRef) {
    const it = itemsRef.current[i];
    const v = cur();
    if (!it?.segs[k]) return;
    stopAll();
    setSel({ i, k });
    if (!v) return;
    prime();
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
  /** Los ajustes que solo se notan en movimiento se enseñan corriendo la toma. */
  const again = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function patchAndShow(x: ShotRef, p: Partial<Seg>, what: string) {
    patchShot(x, p, what);
    clearTimeout(again.current);
    if (!['speed', 'fx', 'trans', 'capFx', 'hold', 'vol'].includes(what)) return;
    again.current = setTimeout(() => {
      if (!exportingRef.current && !recVoiceRef.current) playShot(x);
    }, what === 'speed' || what === 'vol' ? 350 : 60);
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
    editSegs(i, (l) => [...l.slice(0, k), { ...sg, end: at, text: one }, { ...sg, start: at, text: two, trans: undefined, title: undefined }, ...l.slice(k + 1)]);
    setSel({ i, k: k + 1 });
    toast('Dividida. Ahora puedes cambiar cada parte por separado.');
  }
  /** Lleva una toma a cualquier lugar del video (`to` = posición en la fila de tomas). */
  function moveShot({ i, k }: ShotRef, to: number) {
    const flat = itemsRef.current.flatMap((it, a) => it.segs.map((seg, b) => ({ it, seg, me: a === i && b === k })));
    const from = flat.findIndex((x) => x.me);
    const dest = Math.max(0, Math.min(flat.length - 1, to));
    if (from < 0 || dest === from) return;
    // Fuera de su lugar ya no continúa la frase de la toma anterior.
    flat[from] = { ...flat[from], seg: { ...flat[from].seg, cont: undefined } };
    flat.splice(dest, 0, ...flat.splice(from, 1));
    applyFlat(flat, `move-${Date.now()}`);
  }
  /** Vuelve a armar los clips desde la fila de tomas. */
  function applyFlat(flat: { it: Item; seg: Seg; me: boolean }[], what: string) {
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
    remember(what);
    showAt.current = { i: at.i, t: shownAt(next[at.i].segs[at.k]) };
    setItems(next);
    setOrder([...new Set(next.map((it) => it.asset.id))]);
    setSel(at);
  }
  /** Cambia la toma por otro clip del proyecto y conserva su texto, su duración y sus efectos. */
  async function swapShot({ i, k }: ShotRef, id: string) {
    const a = byId(id);
    if (!a?.drive_file_id) return;
    setElBusy('Bajando el clip…');
    try {
      const had = itemsRef.current.find((x) => x.asset.id === id);
      const blob = had?.blob ?? (await getClip(a.drive_file_id));
      const url = had?.url ?? URL.createObjectURL(blob);
      const d = a.duration_seconds ?? (await probeDuration(url));
      const flat = itemsRef.current.flatMap((it, x) => it.segs.map((seg, y) => ({ it, seg, me: x === i && y === k })));
      const at = flat.findIndex((x) => x.me);
      if (at < 0) return;
      const old = flat[at].seg;
      const len = Math.min(d, old.end - old.start);
      const start = Math.max(0, Math.min(d - len, (d - len) / 2));
      const it: Item = { asset: { ...a, duration_seconds: d }, blob, url, segs: [], still: had?.still };
      it.still ??= await stillOf({ ...it, segs: [{ start, end: start + len, text: '', keep: true }] });
      flat[at] = { it, seg: { ...old, start, end: start + len, keep: true }, me: true };
      applyFlat(flat, `swap-${Date.now()}`);
      toast('Toma cambiada. El texto y los efectos son los mismos.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setElBusy('');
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
  // ── Elementos encima ────────────────────────────────────────────────────
  const patchEl = (id: string, p: Partial<El>, what = Object.keys(p).join()) => {
    remember(`el-${id}-${what}`);
    setEls((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)));
  };
  function addEl(e: Omit<El, 'id' | 'from' | 'to'>, secs = 3, l?: Loaded): El {
    const from = Math.max(0, Math.min(nowAt(), totalRef.current - 1));
    const el: El = { ...e, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, from: Math.round(from * 10) / 10, to: Math.min(totalRef.current, Math.round((from + secs) * 10) / 10) };
    if (l) loaded.current.set(el.id, l);
    remember(`add-${el.id}`);
    setEls((x) => [...x, el]);
    setSelEl(el.id);
    // Se enseña ya puesto, no a media entrada.
    seekTo(Math.min(el.to - 0.05, el.from + (el.kind === 'gfx' ? (el.to - el.from) * 0.72 : 0.6)));
    return el;
  }
  /** Donde no tapa los subtítulos: abajo si van arriba, y al revés. */
  const besideText = () => (styleRef.current.y > 48 ? 36 : 64);
  async function addMedia(blob: Blob, name: string, mime: string, kind: 'screen' | 'sticker') {
    const media = await stash(blob, name, mime);
    const l = await loadMedia(media);
    const tall = l.h > l.w * 1.2;
    const e = addEl({ kind, name: name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Elemento', x: 50, y: kind === 'screen' ? besideText() : 70, w: kind === 'sticker' ? 30 : tall ? 44 : 78, media, anim: 'pop', pop: true }, l.video ? Math.min(8, Math.max(1, l.video.duration)) : 3, l);
    void toDrive(blob, media, projectRef.current).then((drive) => {
      if (drive) setEls((x) => x.map((y) => (y.id === e.id || y.media?.file === media.file ? { ...y, media: { ...media, drive } } : y)));
      else toast('El elemento quedó en este dispositivo. Conecta tu Drive para abrirlo también en otro.');
    });
  }
  /** Entre el titular (arriba) y los subtítulos (abajo), para que nada se pise. */
  function addGfx(k: Gfx) {
    stopAll();
    const x = gfxOf(k);
    addEl({ kind: 'gfx', gfx: k, name: x.label, text: x.text, x: 50, y: k === 'feed' ? 50 : styleRef.current.y > 62 ? 52 : besideText(), w: x.w, anim: 'pop', pop: true }, x.secs);
  }
  /** La foto que aparece dentro del teléfono animado. */
  async function gfxPhoto(id: string, f: File) {
    try {
      const media = await stash(f, f.name, f.type);
      loaded.current.set(id, await loadMedia(media));
      patchEl(id, { media });
      const drive = await toDrive(f, media, projectRef.current);
      if (drive) setEls((x) => x.map((y) => (y.id === id && y.media?.file === media.file ? { ...y, media: { ...media, drive } } : y)));
      else toast('La foto quedó en este dispositivo. Conecta tu Drive para abrirla también en otro.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  async function addFiles(files: File[], kind: 'screen' | 'sticker') {
    stopAll();
    for (const [n, x] of files.entries()) {
      setElBusy(files.length > 1 ? `Poniendo ${n + 1} de ${files.length}…` : 'Poniendo tu elemento…');
      try {
        await addMedia(x, x.name, x.type, kind);
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
    setElBusy('');
  }
  async function addClipEl(id: string) {
    const a = byId(id);
    if (!a?.drive_file_id) return;
    stopAll();
    setElBusy('Bajando el clip…');
    try {
      const media: MediaRef = { drive: a.drive_file_id, mime: 'video/mp4', name: a.filename ?? 'clip' };
      const l = await loadMedia(media);
      addEl({ kind: 'screen', name: a.filename ?? 'Clip', x: 50, y: besideText(), w: l.h > l.w * 1.2 ? 44 : 78, media, anim: 'pop', pop: true }, Math.min(6, l.video?.duration ?? 3), l);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setElBusy('');
  }
  function copyEl(id: string) {
    const e = elsRef.current.find((x) => x.id === id);
    if (!e) return;
    const { id: _id, from, to, ...rest } = e;
    addEl({ ...rest, y: Math.min(92, e.y + 6) }, to - from);
  }
  /** Enseña la entrada o la salida de un elemento y se detiene sola. */
  function tryEl(id: string, part: 'in' | 'out') {
    window.clearTimeout(tryStop.current);
    // Espera a que el cambio quede puesto antes de reproducir.
    tryStop.current = window.setTimeout(() => {
      const e = elsRef.current.find((x) => x.id === id);
      if (!e) return;
      const from = part === 'out' ? Math.max(e.from, e.to - 1) : Math.max(0, e.from - 0.3);
      const to = part === 'out' ? e.to + 0.3 : Math.min(e.to, e.from + Math.max(e.kind === 'gfx' ? e.to - e.from : 2.4, inLen({ in: e.anim, len: e.len }, (e.text ?? '').length) + 0.8));
      if (playing.current) stopAll();
      playFrom(from);
      tryStop.current = window.setTimeout(() => {
        if (!playing.current) return;
        stopAll();
        const now = elsRef.current.find((x) => x.id === id);
        if (now) seekTo(Math.min(now.to - 0.2, now.from + inLen({ in: now.anim, len: now.len }, (now.text ?? '').length) + 0.1));
      }, (to - from) * 1000 + 250);
    }, 80);
  }
  function styleEls(s: FxStyle) {
    remember(`els-${s}`);
    setEls((l) => l.map((e, n) => {
      const x = styleFx(s, e.kind === 'card' ? 'text' : e.kind === 'screen' || e.kind === 'gfx' ? 'photo' : 'sticker', n);
      return { ...e, anim: x.in, loop: x.loop, len: undefined };
    }));
    toast('Listo: todos tus elementos se animan igual.');
  }
  function dropEl(id: string) {
    remember(`del-${id}`);
    setEls((x) => x.filter((e) => e.id !== id));
    setSelEl(null);
  }
  function pickEl(id: string | null) {
    setSelEl(id);
    if (!id) return;
    const e = elsRef.current.find((x) => x.id === id);
    setTab('editar');
    setTool('elementos');
    if (e && !activeAt(e, nowAt())) seekTo(Math.min(e.to - 0.05, e.from + 0.6));
  }

  // ── Sonido ──────────────────────────────────────────────────────────────
  // Ondas de sonido de cada clip, una por una para no llenar la memoria del teléfono.
  useEffect(() => {
    const missing = [...new Set(items.map((it) => it.blob))].filter((b) => !levels.has(b));
    if (!missing.length || exporting) return undefined;
    let live = true;
    void (async () => {
      for (const b of missing) {
        const l = await loudness(b).catch(() => null);
        if (!live) return;
        setLevels((m) => new Map(m).set(b, l?.rms ?? new Float32Array()));
        await new Promise((x) => setTimeout(x, 30));
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, exporting]);
  async function noSilence(only?: ShotRef) {
    stopAll();
    const target = only ?? (itemsRef.current.some((it) => kindOf(it) === 'talk') ? null : sel);
    if (!target && !itemsRef.current.some((it) => kindOf(it) === 'talk')) {
      toast('Ninguna toma tiene voz reconocida. Elige primero la toma donde hablas y vuelve a tocar.');
      return 'Elige primero la toma donde hablas.';
    }
    setSoundBusy('Escuchando tus tomas…');
    let cut = 0;
    const next: Item[] = [];
    for (const [i, it] of itemsRef.current.entries()) {
      const mine = target ? target.i === i : kindOf(it) === 'talk';
      const l = mine ? await loudness(it.blob).catch(() => null) : null;
      if (!l) {
        next.push(it);
        continue;
      }
      const segs = it.segs.flatMap((sg, k) => {
        if (!sg.keep || (target && target.k !== k)) return [sg];
        const out = cutSilences(sg, l);
        cut += sg.end - sg.start - out.reduce((a, x) => a + x.end - x.start, 0);
        return out;
      });
      next.push({ ...it, segs });
    }
    setSoundBusy('');
    if (cut < 0.1) {
      toast('No encontré silencios largos.');
      return 'No encontré silencios largos.';
    }
    remember(`silence-${Date.now()}`);
    setItems(next);
    setSel(null);
    const msg = `Listo: quité ${cut.toFixed(1).replace('.', ',')} s de silencio.`;
    toast(msg);
    return msg;
  }
  /** Mide y corrige la luz y el color de todas las tomas, o muestra el video como se grabó. */
  async function toneAll(on: boolean) {
    setGrade(on);
    if (!on || itemsRef.current.every((it) => madeAnim(it.asset) || it.segs.every((x) => !x.keep || x.tone))) return;
    stopAll();
    const done = new Map<Blob, Tone | undefined>();
    const list = itemsRef.current.filter((it) => !madeAnim(it.asset) && keptOf(it).length);
    for (const [n, it] of list.entries()) {
      setToning(`Mirando la toma ${n + 1} de ${list.length}…`);
      const k = keptOf(it);
      if (!done.has(it.blob)) done.set(it.blob, await toneOf({ blob: it.blob, url: it.url, name: it.asset.filename ?? '' }, k[0].start, k[k.length - 1].end).catch(() => undefined));
    }
    setItems((its) => its.map((it) => ({ ...it, segs: it.segs.map((x) => (x.tone || !done.get(it.blob) ? x : { ...x, tone: done.get(it.blob) })) })));
    setToning('');
  }
  /** Mueve los cortes de las tomas sin voz al golpe más cercano de la música. */
  function cutToBeat() {
    const buf = musicBuf.current;
    if (!buf) return void toast('La música todavía se está abriendo. Inténtalo en un momento.');
    if (voiceRef.current) return void toast('Tienes tu voz encima: si muevo los cortes, la voz se corre. Quita la voz o deja los cortes así.', 'error');
    const beat = findBeat(buf);
    if (!beat) return void toast('Esta canción no tiene un golpe claro para seguir. Dejé tus cortes como estaban.', 'error');
    stopAll();
    remember(`beat-${Date.now()}`);
    let at = 0;
    let moved = 0;
    const next = itemsRef.current.map((it) => {
      const segs = [...it.segs];
      segs.forEach((x, k) => {
        if (!x.keep) return;
        const to = at + segLen(x);
        if (kindOf(it) !== 'talk') {
          const { max } = room({ ...it, segs }, k);
          const least = Math.max(0.7, segLen(x) * 0.7);
          const most = (max - x.start) / speedOf(x);
          // El golpe más cercano que quepa en el clip y no deje la toma demasiado corta.
          const near = nearBeat(beat, to, buf.duration);
          const fit = [near, near + beat.every, near - beat.every].map((b) => b - at).find((len) => len >= least && len <= most + 0.001);
          if (fit && Math.abs(fit - segLen(x)) > 0.02) {
            segs[k] = { ...x, end: x.start + fit * speedOf(x) };
            moved++;
          }
        }
        at += segLen(segs[k]);
      });
      return { ...it, segs };
    });
    setItems(next);
    toast(moved ? `Listo: ${moved} cortes van con la música (${beat.bpm} golpes por minuto).` : 'Tus cortes ya caían con la música.');
  }
  async function setSong(file: File) {
    stopAll();
    try {
      await decodeVoice(file);
      const media = await stash(file, file.name, file.type || 'audio/mp4');
      setMusic({ media, vol: musicRef.current?.vol ?? 0.35 });
      toast('Música puesta. Baja sola cuando hablas.');
      void toDrive(file, media, projectRef.current).then((drive) => drive && setMusic((m) => (m && m.media.file === media.file ? { ...m, media: { ...media, drive } } : m)));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  /** Escribe lo que dices en la toma elegida y la corta por frases. */
  const [hearing, setHearing] = useState('');
  async function hear() {
    const i = sel?.i ?? 0;
    const it = itemsRef.current[i];
    if (!it) return;
    stopAll();
    try {
      setHearing('Escuchando…');
      const t = await transcribeAudio(await it.blob.arrayBuffer(), voiceLang, setHearing);
      if (!t.text) throw new Error('No escuché voz en esa toma.');
      const segs = snapToSound(autoSegments(t, it.asset.duration_seconds), await loudness(it.blob).catch(() => null));
      remember(`hear-${Date.now()}`);
      setItems((its) => its.map((x, k) => (k === i ? { ...x, asset: { ...x.asset, transcript: t }, segs } : x)));
      setAssets((l) => l && l.map((a) => (a.id === it.asset.id ? { ...a, transcript: t } : a)));
      await supabase.from('media_assets').update({ transcript: t }).eq('id', it.asset.id);
      toast('Listo: tu guion está en la línea de tiempo.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setHearing('');
  }

  // ── Ritmo de una inspiración ────────────────────────────────────────────
  async function readRef(picked: File) {
    // Se abre siempre como video, diga lo que diga el archivo: así nunca se interpreta como otra cosa.
    const file = await new Response(picked, { headers: { 'content-type': 'video/mp4' } }).blob();
    stopAll();
    heavy.current = true;
    setPaceBusy('Leyendo los cortes… 0%');
    const url = URL.createObjectURL(file);
    try {
      const d = await probeDuration(url);
      if (!d) throw new Error('No pude abrir ese video.');
      const lens = await readPace(file, d, (p) => setPaceBusy(`Leyendo los cortes… ${Math.round(p * 100)}%`));
      setRefLens(lens);
      toast(lens.length > 1 ? `Encontré ${lens.length} tomas.` : 'Ese video es una sola toma, sin cortes.');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    URL.revokeObjectURL(url);
    heavy.current = false;
    setPaceBusy('');
  }
  function copyPace() {
    if (!refLens?.length) return;
    stopAll();
    remember(`pace-${Date.now()}`);
    let n = 0;
    setItems((its) =>
      its.map((it) => {
        const talk = kindOf(it) === 'talk';
        const segs = [...it.segs];
        segs.forEach((x, k) => {
          if (!x.keep) return;
          const want = refLens[n++ % refLens.length];
          // Hablando no se corta lo que dices: el ritmo se marca con acercamientos, uno sí y uno no.
          if (talk) {
            segs[k] = { ...x, fx: n % 2 ? 'none' : 'punch' };
            return;
          }
          const len = Math.max(1.2, want, readSecs(x.text));
          const { min, max } = room({ ...it, segs }, k);
          const now = segLen(x);
          segs[k] = now > len ? { ...x, end: x.start + len * speedOf(x) } : giveTime(x, len, min, max);
        });
        return { ...it, segs };
      })
    );
    toast('Listo: tu video tiene el ritmo de la inspiración.');
  }

  // ── Portada ─────────────────────────────────────────────────────────────
  async function findFrames() {
    stopAll();
    const out: { url: string; why: string; big: HTMLCanvasElement; q: number }[] = [];
    heavy.current = true;
    try {
      const list = itemsRef.current.filter((it, i, a) => keptOf(it).length && a.findIndex((x) => x.asset.id === it.asset.id) === i).slice(0, 14);
      for (const [n, it] of list.entries()) {
        setCoverBusy(`Mirando la toma ${n + 1} de ${list.length}…`);
        const d = it.asset.duration_seconds ?? 0;
        const m = await bestMoment({ blob: it.blob, url: it.url, name: it.asset.filename ?? '' }, d, Math.min(1, d)).catch(() => null);
        const src = await openClip({ blob: it.blob, url: it.url, name: it.asset.filename ?? '', segs: [] }, 1080, 1920, 'cover');
        try {
          for await (const fr of src.at(list.length < 4 && d > 3 ? [d * 0.2, m ? (m.start + m.end) / 2 : d / 2, d * 0.8].sort((a, b) => a - b) : [m ? (m.start + m.end) / 2 : d / 2])) {
            if (!fr) continue;
            const big = document.createElement('canvas');
            big.width = 1080;
            big.height = 1920;
            big.getContext('2d')!.drawImage(sharpen(fr, sharpOf(it, undefined), Math.min(it.asset.width ?? 1080, it.asset.height ?? 1080), 1080), 0, 0, 1080, 1920);
            const th = document.createElement('canvas');
            th.width = 180;
            th.height = 320;
            th.getContext('2d')!.drawImage(big, 0, 0, 180, 320);
            out.push({ url: th.toDataURL('image/jpeg', 0.8), why: m?.why ?? 'cuadro de la toma', big, q: (m?.quality ?? 0.4) - (isLowRes(it.asset) ? 0.5 : 0) });
          }
        } finally {
          src.close();
        }
      }
      out.sort((a, b) => b.q - a.q);
      setFrames(out.slice(0, 8));
      setPick(0);
      if (!coverText) setCoverText(headline || linkedRef.current?.cover_text || linkedRef.current?.hook || '');
      coverUsed.current = true;
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    heavy.current = false;
    setCoverBusy('');
  }
  useEffect(() => {
    const fr = frames[pick];
    if (!fr) return;
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext('2d')!;
    g.drawImage(fr.big, 0, 0);
    if (coverText.trim()) drawLookHeadline(g, coverText, 1.4, 1080, 1920, brand);
    setCoverUrl(c.toDataURL('image/jpeg', 0.9));
  }, [frames, pick, coverText, brand]);
  async function saveCover() {
    if (!coverUrl) return;
    const blob = await (await fetch(coverUrl)).blob();
    const url = URL.createObjectURL(blob);
    await saveOut({ file: new File([blob], `Portada ${(project || 'video').replace(/[^\p{L}\p{N} _-]/gu, '')}.jpg`, { type: 'image/jpeg' }), url });
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function coverToStudio() {
    const fr = frames[pick];
    if (!fr) return;
    const blob = await new Promise<Blob | null>((res) => fr.big.toBlob(res, 'image/jpeg', 0.92));
    if (!blob) return;
    const file = await putFile('img', `Portada ${project}`, blob);
    const slide = { ...newSlide(brand), bg: photoBg(file.id, brand) };
    if (coverText.trim()) slide.layers = [brandText(brand, 'title', coverText.trim(), { y: 30 }, true)];
    queueOpen('cover', { size: '916', slides: [slide], cur: 0 });
    nav('/centro/portadas');
  }

  // ── Pedir cambios con palabras ──────────────────────────────────────────
  async function ask(text: string) {
    const got = parseOrder(text);
    const say = (it: string, ok = true) => setLog((l) => [...l, { me: text, it, ok }]);
    if (!got) return say('Eso todavía no lo sé hacer solo. Prueba con velocidad, zoom, subtítulos, silencios, volumen, música o transiciones, o pásaselo a Nova.', false);
    const { order, all } = got;
    // Sin una toma elegida, vale la que se está viendo.
    const at = locate(nowAt());
    const k = at ? itemsRef.current[at.i].segs.findIndex((x) => x.keep && at.t >= x.start && at.t < x.end) : -1;
    const one: ShotRef | null = sel ?? (at && k >= 0 ? { i: at.i, k } : null);
    const shots = (p: (x: Seg) => Partial<Seg>, done: string) => {
      if (!all && !one) return say('Primero toca la toma que quieres cambiar.');
      remember(`ask-${Date.now()}`);
      soft.current = true;
      setItems((its) => its.map((it, i) => ({ ...it, segs: it.segs.map((x, b) => (all || (one!.i === i && one!.k === b) ? { ...x, ...p(x) } : x)) })));
      say(`${done}${all ? ' en todas las tomas' : ''}.`);
    };
    const round = (n: number) => Math.round(n * 20) / 20;
    switch (order.do) {
      case 'undo': undoShot(); return say('Regresé el último cambio.');
      case 'silence': return say((await noSilence()) ?? 'Listo.');
      case 'cover': setTab('portada'); return say('Abrí la portada.');
      case 'export': setTab('exportar'); return say('Abrí exportar.');
      case 'calm': calmAll(); return say('Hice las tomas más largas y los subtítulos más tranquilos.');
      case 'play': playAll(); return say('Ahí va.');
      case 'split': if (!one) return say('Primero toca la toma que quieres dividir.'); splitShot(one); return say('Dividí la toma.');
      case 'drop': if (!one) return say('Primero toca la toma que quieres quitar.'); patchShot(one, { keep: false }, 'keep'); return say('Quité la toma. Puedes volver a ponerla en Tomas.');
      case 'music':
        if (!musicRef.current) return say('Este video no tiene música. Agrégala en Sonido.');
        remember(`ask-${Date.now()}`, { music: musicRef.current });
        setMusic(order.k ? { ...musicRef.current, vol: Math.min(1, Math.max(0.05, round(musicRef.current.vol * order.k))) } : null);
        return say(order.k ? (order.k < 1 ? 'Bajé la música.' : 'Subí la música.') : 'Quité la música.');
      case 'capsize': remember(`ask-${Date.now()}`, { style }); up({ size: Math.min(10, Math.max(3, Math.round(style.size * order.k * 10) / 10)) }); return say(order.k > 1 ? 'Subtítulos más grandes.' : 'Subtítulos más pequeños.');
      case 'capy': remember(`ask-${Date.now()}`, { style }); up({ y: Math.min(90, Math.max(10, style.y + order.k)) }); return say(order.k < 0 ? 'Subí los subtítulos.' : 'Bajé los subtítulos.');
      case 'nocaps': return shots(() => ({ capOff: true }), 'Escondí el subtítulo');
      case 'caps': return shots(() => ({ capOff: undefined }), 'Puse el subtítulo');
      case 'fx': return shots(() => ({ fx: order.v }), order.v === 'none' ? 'La dejé quieta' : order.v === 'out' ? 'Se aleja' : 'Se acerca');
      case 'speed': return shots((x) => ({ speed: Math.min(2, Math.max(0.5, round(speedOf(x) * order.k))) }), order.k < 1 ? 'Más lento' : 'Más rápido');
      case 'trans': return shots(() => ({ trans: order.v }), 'Cambié la transición');
      case 'sharp': return shots(() => ({ sharp: 0.7 }), 'Le subí la nitidez');
      case 'mute': return shots(() => ({ vol: 0 }), 'La dejé sin sonido');
      case 'vol': return shots((x) => ({ vol: Math.min(2, Math.max(0.1, round((x.vol ?? 1) * order.k))) }), order.k < 1 ? 'Bajé el volumen' : 'Subí el volumen');
    }
  }
  async function toNova(text: string) {
    const { error: e } = await supabase.from('agent_packages').insert({ title: `Nova: en el video «${project}», ${text}`.slice(0, 200), status: 'requested' });
    toast(e ? 'No se pudo pedir' : 'Pedido. Nova lo ve en el próximo turno del equipo.', e ? 'error' : 'ok');
  }

  function undoShot() {
    const last = past.current.pop();
    if (!last) return;
    // La línea blanca se queda donde estaba.
    const here = idx.current;
    const t = cur()?.currentTime ?? 0;
    stopAll();
    if (last.items[here]?.asset.id === itemsRef.current[here]?.asset.id) showAt.current = { i: here, t };
    if (last.more?.style) setStyle(last.more.style);
    if (last.more?.music !== undefined) setMusic(last.more.music);
    setCanUndo(past.current.length > 0);
    setSel((x) => (x && last.items[x.i]?.segs[x.k] ? x : null));
    setItems(last.items);
    setEls(last.els);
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
    if (!solo.current) mixLive(it, t);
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
      stopMusic();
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
    // La nitidez se ve en pausa y en el video final; mientras corre se salta para no frenarlo. El color sí se ve corriendo.
    const sg = it?.segs.find((s) => s.keep && t >= s.start - 0.001 && t < s.end);
    // Lo que se ve en la pantalla del iPhone conserva sus colores.
    const tone = gradeRef.current && !(layoutRef.current === 'demo' && a?.clip_type === 'pantalla') ? sg?.tone : undefined;
    const clipW = a?.width && a.height ? Math.min(a.width, a.height) : 1080;
    if (it && (render || !playing.current)) src = sharpen(src, sharpOf(it, sg), clipW, Math.min(W, H) * (render ? 1.25 : 1), tone);
    else if (it && tone && !liveTone.current.off) {
      const from = performance.now();
      src = sharpen(src, 0, clipW, Math.min(W, H), tone);
      const l = liveTone.current;
      l.ms += performance.now() - from;
      if (++l.n === 40) {
        l.off = l.ms / l.n > 12;
        l.n = 0;
        l.ms = 0;
      }
    }
    placeFrame(g, src, rect, fxAt(i, t, W, H), c);
    transition(g, render ? renderMotion.current : viewMotion.current, c.shot, transRef.current, W, H);
    if (render) applyVariant(g, variant.current, W, H);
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
    label: (headlineRef.current || projectRef.current).slice(0, 40),
    ...(layoutRef.current === 'demo' ? { demo: demoAt(demoItems(), montageTime(itemsRef.current, i, t)), take: takeNear(i) } : {})
  });
  const demoItems = () => itemsRef.current.map((it) => ({ segs: it.segs, kind: kindOf(it) }));
  /** La foto de su toma más cercana: el fondo del iPhone cuando el video se abre a la mitad. */
  const takeNear = (i: number) => {
    const l = itemsRef.current;
    const ok = (x: Item) => kindOf(x) !== 'screen' && x.segs.some((s) => s.keep) && x.still;
    return ([...l.slice(0, i)].reverse().find(ok) ?? l.slice(i).find(ok))?.still ?? null;
  };
  /** Marca el botón que ella toca en el cuadro: el iPhone se acerca ahí en ese momento. */
  function markTap(e: RPointerEvent<HTMLCanvasElement>) {
    const v = cur();
    const c = e.currentTarget;
    const i = idx.current;
    const it = itemsRef.current[i];
    if (!v || !it) return;
    const t = v.currentTime;
    const k = it.segs.findIndex((s) => s.keep && t >= s.start - 0.001 && t < s.end);
    const now = montageTime(itemsRef.current, i, t);
    const d = demoAt(demoItems(), now);
    if (k < 0 || !d || kindOf(it) !== 'screen') return toast('Pon el video en el momento de tu grabación donde tocas el botón.', 'error');
    const r = c.getBoundingClientRect();
    const p = tapFrom(phoneBox(c.width, c.height, { w: v.videoWidth, h: v.videoHeight }, d, now), ((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
    if (!p) return toast('Toca dentro del iPhone.', 'error');
    stopAll();
    setTapping(false);
    const s = it.segs[k];
    const at = Math.max(s.start, t);
    patchShot({ i, k }, { taps: [...(s.taps ?? []).filter((x) => Math.abs(x.at - at) > 0.4), { ...p, at }].sort((x, y) => x.at - y.at) }, 'taps');
    lastDrawn.current = { t: -1, i: -1 };
    toast('Listo: el iPhone se acerca a ese botón.');
  }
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
    // La frase puede venir de la toma anterior y seguir escrita mientras cambia la imagen.
    const span = shot && captionSpan(itemsRef.current.flatMap((x) => x.segs), shot);
    const seg = span?.seg;
    const said = vt == null ? undefined : voiceSegs.current.find((s) => vt >= s.start && vt < s.end);
    if (layoutRef.current !== 'full') {
      const text = (said && vt != null ? said.text : seg && !voiceRef.current ? seg.text : '') ?? '';
      decorate(g, ctxAt(i, t, W, H, exportingRef.current ? renderMem.current : viewMem.current), { text, style: styleRef.current, step: layoutRef.current === 'data' ? stepAt(i, t) : null });
    }
    const at = montageTime(itemsRef.current, i, t);
    for (const e of elsRef.current) {
      if (!activeAt(e, at)) continue;
      const l = loaded.current.get(e.id);
      const frame = l?.video ? (exportingRef.current ? elFrame.current.get(e.id) : l.video) : l?.img;
      drawEl(g, e, frame ?? null, l ?? null, at, W, H, brandRef.current);
    }
    // En «Demo» el título de la toma manda, también con voz encima.
    const titled = shot?.title && (shot.capFx ?? styleRef.current.effect) === 'demo' && !shot.capOff;
    // Con voz encima, los subtítulos son los de la voz.
    if (titled) drawCaption(g, { ...styleRef.current, effect: 'demo' }, { ...shot, start: 0, end: segLen(shot) }, (t - shot.start) / speedOf(shot), W, H);
    else if (said && vt != null) drawCaption(g, capStyle(W, H), said, vt, W, H, paceRef.current);
    else if (seg && !voiceRef.current) {
      // El texto corre en segundos del video final: si la toma va lenta, el subtítulo también.
      const st = capStyle(W, H);
      drawCaption(g, seg.capFx ? { ...st, effect: seg.capFx } : st, { ...seg, start: 0, end: span!.len }, span!.before + (t - shot!.start) / speedOf(shot!), W, H, seg.hold ?? paceRef.current);
    }
    if ((said || seg) && styleRef.current.layer === 'behind' && cutout.current && keepsPerson(layoutRef.current) && !(layoutRef.current === 'demo' && kindOf(it) === 'screen')) {
      const person = cutout.current.frame(src, W, H, vr.x, vr.y, vr.w, vr.h);
      if (person) g.drawImage(person, 0, 0);
    }
    if (headlineRef.current.trim()) {
      const ht = montageTime(itemsRef.current, i, t);
      const last = totalRef.current - (outroRef.current && totalRef.current > OUTRO + 1 ? OUTRO : 0);
      if (headHoldRef.current) drawFixedHeadline(g, headlineRef.current, ht, last, W, H, brandRef.current);
      else if (headLookRef.current === 'look') drawLookHeadline(g, headlineRef.current, ht, W, H, brandRef.current);
      else drawHeadline(g, headlineRef.current, ht, W, H);
    }
    if (outroRef.current && totalRef.current > OUTRO + 1) outro(g, totalRef.current - montageTime(itemsRef.current, i, t), W, H, brandRef.current);
  }

  /** Los videos de encima siguen al montaje: corren, se pausan y saltan con él. */
  function syncEls() {
    const at = nowAt();
    for (const e of elsRef.current) {
      const l = loaded.current.get(e.id);
      const v = l?.video;
      if (!v || !l) continue;
      if (!activeAt(e, at)) {
        if (!v.paused) v.pause();
        continue;
      }
      const want = innerTime(e, l, at);
      if (playing.current) {
        if (Math.abs(v.currentTime - want) > 0.35) v.currentTime = want;
        if (v.paused && want < v.duration - 0.1) void v.play().catch(() => undefined);
      } else {
        if (!v.paused) v.pause();
        if (Math.abs(v.currentTime - want) > 0.05 && !v.seeking) v.currentTime = want;
      }
    }
  }
  // Abre los archivos de los elementos (de este dispositivo o de tu Drive).
  useEffect(() => {
    for (const e of els) {
      if (!e.media || loaded.current.has(e.id) || loading.current.has(e.id)) continue;
      loading.current.add(e.id);
      loadMedia(e.media)
        .then((l) => void loaded.current.set(e.id, l))
        .catch((x: Error) => toast(x.message, 'error'))
        .finally(() => loading.current.delete(e.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [els]);
  useEffect(
    () => () => {
      loaded.current.forEach((l) => {
        l.video?.removeAttribute('src');
        URL.revokeObjectURL(l.url);
      });
    },
    []
  );
  // La música se abre una vez.
  useEffect(() => {
    musicBuf.current = null;
    stopMusic();
    if (!music?.media) return undefined;
    let live = true;
    fetchMedia(music.media)
      .then(decodeVoice)
      .then((b) => {
        if (live) musicBuf.current = b;
      })
      .catch((e: Error) => live && toast(e.message, 'error'));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music?.media.file, music?.media.drive]);

  /** Lo que Instagram pone encima: solo se ve aquí, nunca en el video. */
  function drawZones() {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || c.height / c.width < 1.5) return;
    const k = c.width / 1080;
    g.save();
    g.scale(k, k);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 40px -apple-system, Arial, sans-serif';
    for (const z of COVERED) {
      g.fillStyle = 'rgba(230, 36, 124, .55)';
      g.fillRect(z.x, z.y, z.w, z.h);
      if (z.id === 'botones') continue;
      g.fillStyle = '#fff';
      g.fillText(z.id === 'caption' ? 'Aquí va el caption' : 'Barra de arriba', z.x + z.w / 2, z.y + z.h / 2);
    }
    g.restore();
  }
  function draw() {
    const c = canvas.current;
    const v = cur();
    const g = c?.getContext('2d');
    if (!c || !v || !g) return;
    // La vista previa va a la mitad del tamaño (en el teléfono se ve igual) para que corra a su velocidad real.
    const W = Math.round(fmtRef.current.w * VIEW);
    const H = Math.round(fmtRef.current.h * VIEW);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
      drawn.current = false;
    }
    const ready = v.videoWidth > 0 && v.readyState >= 2 && !v.seeking;
    // Mientras llega el siguiente clip se queda la última imagen, nunca negro.
    if (!ready && drawn.current) {
      // El iPhone a veces no prepara un clip en pausa: mientras tanto se enseña la foto de esa toma.
      const still = !playing.current && performance.now() - cuedAt.current > 500 ? itemsRef.current[idx.current]?.still : null;
      if (still && stillShown.current !== cuedAt.current) {
        stillShown.current = cuedAt.current;
        const k = Math.max(W / still.width, H / still.height);
        g.drawImage(still, (W - still.width * k) / 2, (H - still.height * k) / 2, still.width * k, still.height * k);
      }
      return;
    }
    // El clip trae 30 cuadros por segundo: dibujar dos veces el mismo solo frena el teléfono.
    if (ready && playing.current && drawn.current && lastDrawn.current.t === v.currentTime && lastDrawn.current.i === idx.current && !elsRef.current.length) return;
    lastDrawn.current = { t: v.currentTime, i: idx.current };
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
    if (zonesRef.current) drawZones();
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
    let last = 0;
    const loop = (at = 0) => {
      // En pausa se dibuja 12 veces por segundo: gasta menos batería y deja libre el teléfono para lo pesado.
      if (!exportingRef.current && !heavy.current && (playing.current || at - last > 80)) {
        last = at;
        tick();
        syncEls();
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

  /** Lee los videos de encima cuadro por cuadro, solo mientras salen. */
  function elReader() {
    const open = new Map<string, { it: AsyncGenerator<CanvasImageSource | null, void, unknown>; close: () => void }>();
    const drop = (id: string) => {
      open.get(id)?.close();
      open.delete(id);
      elFrame.current.delete(id);
    };
    return {
      prep: async (now: number) => {
        for (const e of elsRef.current) {
          const l = loaded.current.get(e.id);
          if (!l?.video) continue;
          if (!activeAt(e, now)) {
            if (open.has(e.id)) drop(e.id);
            continue;
          }
          if (!open.has(e.id)) {
            const k = Math.min(1, 1080 / Math.min(l.w, l.h));
            const src = await openClip({ blob: l.blob, url: l.url, name: e.name, segs: [] }, Math.round((l.w * k) / 2) * 2, Math.round((l.h * k) / 2) * 2, 'contain');
            const plan: number[] = [];
            for (let t = now; t < e.to; t += 1 / 30) plan.push(innerTime(e, l, t));
            open.set(e.id, { it: src.at(plan), close: src.close });
          }
          const f = await open.get(e.id)!.it.next();
          if (!f.done && f.value) elFrame.current.set(e.id, f.value);
        }
      },
      close: () => [...open.keys()].forEach(drop)
    };
  }

  // ── Efectos de sonido ───────────────────────────────────────────────────
  /** Frases del video final con sus tiempos: las de la voz encima o las de las tomas. */
  function saidLines(): { from: number; to: number; text: string }[] {
    if (voiceRef.current) return voiceSegs.current.map((x) => ({ from: x.start, to: x.end, text: x.text }));
    const out: { from: number; to: number; text: string }[] = [];
    let at = 0;
    for (const it of itemsRef.current)
      for (const x of it.segs) {
        if (!x.keep) continue;
        if (x.text.trim()) out.push({ from: at, to: at + segLen(x), text: x.text.trim() });
        at += segLen(x);
      }
    return out;
  }
  /** Todo lo que se mueve en el video, tal como está ahora. */
  const movesNow = (): Ev[] =>
    sfxEvents({
      items: itemsRef.current.map((it) => ({ id: it.asset.id, segs: it.segs, kind: kindOf(it) })), els: elsRef.current, headline: headlineRef.current, headHold: headHoldRef.current, classic: headLookRef.current === 'classic',
      trans: transRef.current, layout: layoutRef.current, outro: outroRef.current, effect: styleRef.current.effect, voice: voiceRef.current ? voiceSegs.current : null, total: totalRef.current
    });
  const layerInput = (voiceCh: Float32Array, base?: Float32Array[], trim = sfxRef.current.trim) => {
    const c = calmSpan(saidLines(), sfxRef.current.calm);
    if (c.lost) throw new Error('La frase de la parte emocional ya no está en el video. Escógela otra vez en Sonido.');
    return { events: chosen(movesNow(), sfxRef.current), voice: voiceCh, base, talk: talkTimes(), calm: c.range, trim };
  };
  /** Su voz sola, como queda en el video. Solo se abren los clips donde habla, y se guarda mientras no cambien los cortes. */
  async function voiceOnly(): Promise<Float32Array | null> {
    const list = itemsRef.current.map((it) => ({ blob: it.blob, url: it.url, name: '', segs: kindOf(it) === 'talk' ? it.segs : it.segs.map((x) => ({ ...x, vol: 0 })) }));
    const key = JSON.stringify([clipVolRef.current, voiceRef.current?.blob.size ?? 0, voiceRef.current?.buffer.duration ?? 0, itemsRef.current.map((it, i) => [it.asset.id, list[i].segs.filter((x) => x.keep).map((x) => [x.start, x.end, x.speed, x.vol])])]);
    if (dryVoice.current?.key === key) return dryVoice.current.data;
    const mix = await voiceMix({ items: list, voice: voiceRef.current?.buffer ?? null, clipVol: clipVolRef.current, isCancelled: () => false }, Math.max(totalRef.current, voiceRef.current?.buffer.duration ?? 0));
    if (!mix) return null;
    dryVoice.current = { key, data: mono(mix) };
    return dryVoice.current.data;
  }
  // La lista y la vista previa con sonidos se rehacen un momento después de cada cambio.
  useEffect(() => {
    if (!items.length || !sfx.on || exporting || recVoice) {
      if (!sfx.on) {
        stopSfx();
        sfxLayer.current = null;
        setCues([]);
      }
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const v = await voiceOnly();
        if (!alive || !v) return;
        const made = buildLayer(layerInput(v));
        const b = new AudioBuffer({ length: made.layer.length, numberOfChannels: 1, sampleRate: RATE });
        b.copyToChannel(made.layer as Float32Array<ArrayBuffer>, 0);
        sfxLayer.current = b;
        setCues(made.cues);
      } catch {
        // Falta escoger la parte emocional: el panel lo dice.
        sfxLayer.current = null;
        setCues([]);
      }
    }, 900);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, els, headline, headHold, headLook, trans, layout, withOutro, style.effect, voice, clipVol, sfx, exporting, recVoice]);
  /** Lo que hace distinta una revisión de otra: si nada de esto cambió, no se repite. */
  const checkKey = () => JSON.stringify([dryVoice.current?.key, movesNow().map((e) => [e.id, e.at, e.kind]), sfxRef.current.pick, sfxRef.current.calm, sfxRef.current.extra]);
  /** Transcribe la voz con y sin sonidos y arregla lo que la tape. Null si no hacía falta o se canceló. */
  async function reviewVoice(stop: () => boolean): Promise<VoiceReport | null> {
    const v = await voiceOnly();
    if (!v || !talkTimes().length) return null;
    const key = checkKey();
    if (voiceOk?.key === key) return voiceOk.report;
    const said = itemsRef.current.find((it) => kindOf(it) === 'talk')?.asset.transcript?.language;
    const ear = openEar(voiceRef.current ? voiceLang : said === 'english' ? 'english' : 'spanish', setSfxBusy);
    try {
      const report = await checkVoice({ make: layerInput(v), listen: ear.listen, onStep: setSfxBusy, stop });
      if (!report) return null;
      sfxRef.current = { ...sfxRef.current, trim: report.trim };
      setSfx((x) => ({ ...x, trim: report.trim }));
      setVoiceOk({ key, report });
      return report;
    } finally {
      ear.close();
      setSfxBusy('');
    }
  }
  async function checkNow() {
    stopAll();
    setError('');
    setSfxBusy('Preparando tu voz…');
    try {
      if (!(await reviewVoice(() => false))) toast('No hay voz que revisar en este video.');
    } catch (e) {
      setSfxBusy('');
      toast(`No pude revisar tu voz: ${(e as Error).message}`, 'error');
    }
  }
  /** La capa de sonidos sola, desde el segundo 0. */
  async function saveLayer() {
    setSfxBusy('Preparando los sonidos…');
    try {
      const v = await voiceOnly();
      if (!v) return;
      const file = new File([toWav(buildLayer(layerInput(v)).layer)], `${project || 'montaje'}_sonidos.wav`, { type: 'audio/wav' });
      await saveOut({ file, url: URL.createObjectURL(file) });
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSfxBusy('');
    }
  }
  const setSfxPart = (p: Partial<SfxCfg>) => setSfx((x) => ({ ...x, ...p }));

  /** Crea el MP4 una vez. Devuelve null si se canceló. `limit`: solo los primeros segundos. */
  async function render(suffix: string, limit?: number): Promise<Out | null> {
    const { w: W, h: H } = fmt;
    setProg(0);
    renderMem.current = newMem();
    renderMotion.current = newMotionMem();
    if (musicRef.current && !musicBuf.current) musicBuf.current = await decodeVoice(await fetchMedia(musicRef.current.media));
    for (const e of elsRef.current) if (e.media && !loaded.current.has(e.id)) loaded.current.set(e.id, await loadMedia(e.media));
    const top = elReader();
    const input: Parameters<typeof renderMontage>[0] = {
      items: itemsRef.current.map((it) => ({ blob: it.blob, url: it.url, name: it.asset.filename ?? '', segs: it.segs, whole: layoutRef.current === 'demo' && kindOf(it) === 'screen' })),
      W,
      H,
      fit,
      voice: voiceRef.current?.buffer ?? null,
      clipVol,
      music: musicRef.current && musicBuf.current ? { buffer: musicBuf.current, vol: musicRef.current.vol, talk: talkTimes() } : null,
      pops: sfxRef.current.on ? [] : elsRef.current.filter((e) => e.pop && e.from < totalRef.current).map((e) => e.from),
      sfx: sfxRef.current.on ? (v, base) => buildLayer(layerInput(v, base)).layer : undefined,
      limit,
      prep: top.prep,
      overlay: (g, frame, i, t, vt) => overlay(g, frame, { x: 0, y: 0, w: W, h: H }, i, t, vt, W, H),
      place: (g, src, i, t) => placeAll(g, src, { x: 0, y: 0, w: W, h: H }, i, t, W, H, true),
      onProgress: (p) => setProg(Math.round(p * 100)),
      isCancelled: () => cancelled.current
    };
    let blob: Blob | null;
    try {
      blob = await renderMontage(input);
    } catch (e) {
      top.close();
      // Segundo intento, más liviano, antes de darse por vencido.
      if (cancelled.current || /una pieza de tu Centro/.test((e as Error).message)) throw e;
      setMsg('Se trabó. Lo intento otra vez con menos carga…');
      renderMem.current = newMem();
      renderMotion.current = newMotionMem();
      await new Promise((x) => setTimeout(x, 1200));
      blob = await renderMontage({ ...input, light: true });
    } finally {
      top.close();
    }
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
    setExpErr('');
    // Suelta los videos de la vista previa: el teléfono solo puede leer unos pocos a la vez.
    const here = { i: Math.max(0, idx.current), t: cur()?.currentTime ?? 0 };
    vids.current.forEach((v) => {
      v?.pause();
      v?.removeAttribute('src');
      v?.load();
    });
    ready.current = -1;
    // Pide que la pantalla no se apague mientras trabaja.
    const lock = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      await work();
    } catch (e) {
      setExpErr((e as Error).message || 'El teléfono no dio el motivo.');
      toast('No se pudo crear el video. El motivo está junto al botón.', 'error');
    }
    void lock?.release().catch(() => undefined);
    exportingRef.current = false;
    setExporting(false);
    const back = itemsRef.current[here.i];
    const v = cur();
    if (back && v) {
      idx.current = here.i;
      cue(v, back, false, here.t);
    }
  }

  const exportMp4 = () =>
    withExport(async () => {
      dropOut();
      setTest(false);
      if (!(await voiceFirst())) return;
      const made = await render('');
      if (!made) return;
      setOut(made);
      setMsg('Listo. Se está guardando en Videos terminados.');
      void keepInDrive(made);
    });

  /** Antes del video completo: que la voz se entienda. Si no se puede revisar, avisa y sigue. False: canceló. */
  async function voiceFirst(): Promise<boolean> {
    if (!sfxRef.current.on || !autoCheck) return true;
    try {
      await reviewVoice(() => cancelled.current);
    } catch (e) {
      toast(`No pude revisar tu voz con los sonidos: ${(e as Error).message}. El video se crea igual.`, 'error');
    }
    return !cancelled.current;
  }
  /** Los primeros 10 segundos, para aprobar antes del video completo. No se guarda en Videos terminados. */
  const exportTest = () =>
    withExport(async () => {
      dropOut();
      const made = await render('_prueba', 10);
      if (!made) return;
      setTest(true);
      setOut(made);
    });

  /** Exporta una versión por cada gancho escrito, una después de otra. */
  const exportVersions = () =>
    withExport(async () => {
      const heads = hooks.map((h) => h.trim()).filter(Boolean);
      const list = (heads.length ? heads : ['']).flatMap((hook) => VARIANTS.filter((v) => vars.includes(v.id)).map((v) => ({ hook, v }))).slice(0, 12);
      versions.forEach((x) => URL.revokeObjectURL(x.url));
      setVersions([]);
      if (!(await voiceFirst())) return;
      try {
        for (let i = 0; i < list.length; i++) {
          const { hook, v } = list[i];
          setVerStep(`Creando versión ${i + 1} de ${list.length}…`);
          verHook.current = hook || headline;
          headlineRef.current = hook || headline;
          variant.current = v;
          const made = await render(`_v${i + 1}`);
          if (!made) return;
          const name = [hook, v.id === 'igual' ? '' : v.label].filter(Boolean).join(' · ') || 'Como está';
          setVersions((x) => [...x, { ...made, hook: name }]);
          void keepInDrive(made, name);
        }
        setMsg('Tus versiones están listas para guardar.');
      } finally {
        verHook.current = null;
        variant.current = null;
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
      // Se arma antes de cualquier espera: si sigues editando, este video guarda su propia edición.
      const edit0 = snapshot();
      const secs0 = Math.round(totalRef.current * 10) / 10;
      const voice0 = voiceRef.current;
      const from0 = fromFinal.current;
      packs.current.set(made.url, { edit: edit0, hook, secs: secs0, w: fmt.w, h: fmt.h, thumb: (coverUsed.current && coverUrl ? await smallCover(coverUrl) : null) ?? itemsRef.current.find((it) => it.still)?.still?.toDataURL('image/jpeg', 0.7) ?? null, voice: voice0, replaces: hook ? null : from0, piece: linkedRef.current?.id });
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
    const all = items.flatMap((it) => it.segs);
    for (const it of items)
      for (const s of keptOf(it)) {
        const a = off;
        off += segLen(s);
        if (s.text.trim() && !s.capOff) lines.push(`${++n}\n${stamp(a)} --> ${stamp(a + (captionSpan(all, s)?.len ?? segLen(s)))}\n${s.text}\n`);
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

  const allSegs = items.flatMap((it) => it.segs);
  const shotRows = items.flatMap((it, i) => it.segs.map((seg, k) => ({ i, k, seg, name: it.asset.filename ?? `Clip ${i + 1}`, thumb: thumbFor(it), voice: kindOf(it) === 'talk', screen: kindOf(it) === 'screen', low: isLowRes(it.asset), sharp: sharpOf(it, seg), span: seg.text.trim() ? captionSpan(allSegs, seg)?.len : undefined, ...room(it, k) })));
  const up = (p: Partial<SubStyle>) => setStyle((s) => ({ ...s, ...p }));
  // «Editar por mí» usa solo las tomas marcadas, y deja fuera las de baja calidad si hay por lo menos 3 buenas.
  const marked = order.length ? order.filter((id) => inProject.some((a) => a.id === id)) : inProject.map((a) => a.id);
  const goodOnes = marked.filter((id) => !isLowRes(byId(id) ?? {}));
  const autoIds = goodOnes.length >= 3 ? goodOnes : marked;
  const lowLeft = marked.length - autoIds.length;
  function autoEditAll() {
    setOrder(autoIds);
    void prepare(autoIds, true);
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
  // Bloques de la línea de tiempo.
  const caps: Block[] = [];
  const shots: Block[] = [];
  {
    let at = 0;
    const all = items.flatMap((it) => it.segs);
    items.forEach((it, i) =>
      it.segs.forEach((sg, k) => {
        if (!sg.keep) return;
        const to = at + segLen(sg);
        const on = sel?.i === i && sel.k === k;
        shots.push({ key: `${i}-${k}`, from: at, to, label: '', thumb: thumbFor(it), on, i, k });
        if (sg.text.trim() && !sg.capOff) caps.push({ key: `${i}-${k}`, from: at, to: at + (captionSpan(all, sg)?.len ?? segLen(sg)), label: sg.text.trim(), on, i, k });
        at = to;
      })
    );
  }
  const capRows: Block[] = voice?.transcript ? autoSegments(voice.transcript, voice.buffer.duration).map((x, n) => ({ key: `v${n}`, from: x.start, to: x.end, label: x.text })) : caps;
  const said = capRows.map((c) => c.label);
  // Todo lo que se mueve, con lo que ella puso a mano, en orden.
  const moves = sfx.on && tool === 'sonido' && items.length ? [...movesNow(), ...(sfx.extra ?? []).map((x): Ev => ({ id: x.id, at: x.at, what: 'Puesto por ti', kind: x.kind }))].sort((a, b) => a.at - b.at) : [];
  const calmLost = Boolean(sfx.calm?.from) && calmSpan(capRows.map((c) => ({ from: c.from, to: c.to, text: c.label })), sfx.calm).lost;
  // Textos puestos donde Instagram pone sus botones, su caption o la barra de arriba.
  const covered = fmt.h / fmt.w > 1.5 ? els.filter((e) => (e.kind === 'card' || e.kind === 'gfx') && COVERED.some((z) => (e.x + e.w / 2) * 10.8 > z.x + 10 && (e.x - e.w / 2) * 10.8 < z.x + z.w && e.y * 19.2 > z.y && e.y * 19.2 < z.y + z.h)) : [];
  // Onda del sonido del video final: cada toma aporta la suya, con su volumen.
  const wave = useMemo(() => {
    const out: number[] = [];
    for (const it of items) {
      const l = levels.get(it.blob);
      for (const sg of it.segs) {
        if (!sg.keep) continue;
        const n = Math.max(1, Math.round(segLen(sg) * 20));
        for (let k = 0; k < n; k++) {
          const a = Math.round((sg.start + ((sg.end - sg.start) * k) / n) * 100);
          out.push(l ? Math.sqrt(Math.max(0, ...l.subarray(a, a + 6))) * 1.6 * (sg.vol ?? 1) * clipVol : 0);
        }
      }
    }
    return Float32Array.from(out);
  }, [items, levels, clipVol]);
  const voiceWave = useMemo(() => {
    if (!voice) return null;
    const ch = voice.buffer.getChannelData(0);
    const n = Math.ceil(total * 20);
    const w = voice.buffer.sampleRate / 20;
    return Float32Array.from({ length: n }, (_, k) => {
      let m = 0;
      for (let j = Math.floor(k * w); j < (k + 1) * w && j < ch.length; j += 16) m = Math.max(m, Math.abs(ch[j]));
      return Math.sqrt(m);
    });
  }, [voice, total]);
  const nVer = Math.min(12, Math.max(1, hooks.filter((h) => h.trim()).length) * vars.length);
  const elSel = els.find((e) => e.id === selEl) ?? null;
  /** La toma elegida o, si no hay, la que está bajo la línea blanca. */
  const onHere = (f: (r: ShotRef) => void) => {
    const at = locate(nowAt());
    const k = at ? itemsRef.current[at.i].segs.findIndex((x) => x.keep && at.t >= x.start && at.t < x.end) : -1;
    if (at && k >= 0) f({ i: at.i, k });
    else if (sel) f(sel);
  };
  const pickShot = (r: ShotRef) => {
    setSelEl(null);
    setTab('editar');
    if (tool === 'elementos' || tool === 'pedir') setTool('toma');
    selectShot(r);
  };
  const lowUsed = items.filter((it) => isLowRes(it.asset) && keptOf(it).length > 0);
  const chip = (on: boolean) => (on ? 'btn dark small' : 'btn ghost small');

  return (
    <>
      {coach && <VoiceCoach mode={coach} lines={voLines} total={total} source={canvas} startedAt={coachAt} onGo={coachGo} onEnd={(keep) => void coachEnd(keep)} />}
      <h1 className="h1">Montaje</h1>
      {!editing && !opening && !items.length && <p className="lead">Toca “Editar por mí” y se encarga: junta los clips, ajusta cada corte al sonido, quita silencios, muletillas y tomas repetidas, pone efectos de pantalla, subtítulos que destacan las palabras clave y titular, y revisa todo. Los clips sin voz entran completos y les puedes poner tu voz encima. Luego lo ajustas a tu gusto.</p>}
      {error && <div className="error">{error}</div>}
      {!SALE && permit && (
        <div className="card mt-open" role="status" ref={showCard}>
          <p style={{ margin: 0 }}><b>Falta tu permiso para ver estos clips.</b></p>
          <p className="muted" style={{ margin: 0 }}>Los subiste directo a Drive y el Centro solo puede ver lo que se sube desde aquí. Google te va a preguntar: marca la casilla para ver tus archivos. Solo los leo, no cambio ni borro nada.</p>
          <button type="button" className="btn pink" disabled={asking} onClick={() => void allow(permit)}>{asking ? 'Esperando a Google…' : 'Dar permiso y seguir'}</button>
        </div>
      )}
      {assets === null && !error && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
      {adding && assets && (
        <ClipSheet
          clips={assets.filter((a) => !/^referencias?$/i.test(a.project_name ?? ''))}
          start={order}
          onClose={() => setAdding(false)}
          onDone={(ids) => {
            setMixed((m) => [...new Set([...m, ...ids])]);
            setOrder(ids);
            setAdding(false);
          }}
        />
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
          {editing.flat && project && <button type="button" className="btn ghost small" onClick={() => { closeOpened(); stopAll(); setItems([]); setMixed([]); setOrder((assets ?? []).filter((a) => a.project_name === project).map((a) => a.id)); }}>Mejor volver a sus tomas</button>}
        </div>
      )}

      {assets && assets.length > 0 && !opening && (
        <details className="card form" open={!editing && !items.length}>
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
                setMixed([]);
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
          {project && (
            <button type="button" className="btn ghost" disabled={exporting || recVoice} onClick={() => setAdding(true)}>Sumar tomas de otros días</button>
          )}
          {project && inProject.length === 0 && <p className="muted">Este proyecto no tiene videos.</p>}
          {project && draft && !items.length && !editing && (
            <button type="button" className="btn dark" disabled={exporting || recVoice} onClick={() => void resume()}>
              Seguir donde lo dejé ({new Date(draft.at).toLocaleDateString('es', { day: 'numeric', month: 'long' })})
            </button>
          )}
          {project && inProject.length > 0 && (
            <button className="btn pink" disabled={exporting || recVoice} onClick={autoEditAll}>
              Editar por mí ({autoIds.length} clips)
            </button>
          )}
          {project && lowLeft > 0 && <p className="muted">Dejo fuera {lowLeft} {lowLeft === 1 ? 'clip' : 'clips'} de baja calidad para que el video salga nítido.</p>}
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
            <button className="btn pink" style={{ marginTop: 12, width: '100%' }} onClick={() => { document.querySelector('.desk')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); playAll(); }}>
              Ver el resultado
            </button>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className={`desk tab-${tab}`}>
          <header className="desk-top">
            <div className="desk-name">
              <b>{editing?.title || project || 'Tu video'}</b>
              <small>{autoMsg || (elBusy || 'Se guarda solo')}</small>
            </div>
            <div className="desk-tabs" role="tablist" aria-label="Partes del editor">
              {([['editar', 'Editar'], ['portada', 'Portada'], ['exportar', 'Exportar']] as const).map(([id, label]) => (
                <button type="button" role="tab" key={id} aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
          </header>
          <aside className="desk-script">
            <ScriptList rows={capRows} now={nowAt} busy={hearing} onTranscribe={exporting ? undefined : () => void hear()} onGo={(b) => (b.i != null && b.k != null ? pickShot({ i: b.i, k: b.k }) : seekTo(b.from + 0.05))} />
          </aside>
          <div className="card sticky-preview">
            <div className="sp-frame">
              <canvas
                ref={canvas}
                onPointerDown={(e) => {
                  if (tapping) return markTap(e);
                  if (moveText || selEl) e.currentTarget.setPointerCapture(e.pointerId);
                  dragText(e);
                }}
                onPointerMove={dragText}
                style={{ borderRadius: 14, background: '#000', touchAction: moveText || selEl || tapping ? 'none' : 'auto', cursor: tapping ? 'crosshair' : undefined, outline: moveText || selEl || tapping ? '3px solid #e6247c' : 'none' }}
              />
            </div>
            {[0, 1].map((k) => (
              <video key={k} ref={(el) => { vids.current[k] = el; }} playsInline preload="auto" style={{ position: 'absolute', width: 2, height: 2, opacity: 0, pointerEvents: 'none' }} />
            ))}
            <div className="sp-side">
              <PlayBar now={nowAt} playing={() => playing.current} total={total} disabled={exporting || recVoice} onToggle={togglePlay} />
              <div className="actions">
                <button type="button" className="btn ghost small" disabled={!canUndo || exporting} onClick={undoShot}>Deshacer</button>
                <button type="button" className="btn dark small" onClick={() => void save()}>Guardar</button>
                {fmt.h / fmt.w > 1.5 && <button type="button" className="btn ghost small" aria-pressed={zones} onClick={() => setZones(!zones)}>{zones ? 'Ocultar zonas' : 'Lo que tapa Instagram'}</button>}
              </div>
            </div>
          </div>

          <section className="desk-time" hidden={tab !== 'editar'}>
            <div className="desk-bar">
              <button type="button" disabled={exporting || recVoice} onClick={() => onHere(splitShot)}><Icon d="M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4" />Dividir</button>
              <button type="button" disabled={exporting || recVoice} onClick={() => onHere((r) => { selectShot(r); setTool('toma'); })}><Icon d="M4 8h14l-3-3M20 16H6l3 3" />Cambiar</button>
              <button type="button" disabled={exporting || recVoice} onClick={() => onHere((r) => { selectShot(r); setTool('toma'); })}><Icon d="M4 18a8 8 0 1 1 16 0M12 18l4-6" />Velocidad</button>
              <button type="button" disabled={exporting} onClick={() => setTool('sonido')}><Icon d="M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6" />Volumen</button>
              <button type="button" className="ai" disabled={exporting} onClick={() => setTool('pedir')}><Icon d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />Dime qué cambiar</button>
            </div>
            <Timeline total={total} caps={capRows} shots={shots} els={els} selEl={selEl} wave={wave} voice={voiceWave} music={music?.media.name ?? null} now={nowAt} playing={() => playing.current} disabled={exporting || recVoice} onSeek={seekTo} onShot={(i, k) => pickShot({ i, k })} onEl={pickEl} onElTime={(id, from, to) => patchEl(id, { from: Math.round(from * 10) / 10, to: Math.round(to * 10) / 10 }, 'time')} />
          </section>
          <section className="desk-tools">
            {tab === 'editar' && (
              <>
                <div className="desk-nav" role="tablist" aria-label="Herramientas">
                  {TOOLS.map((x) => (
                    <button type="button" role="tab" key={x.id} data-tool={x.id} aria-selected={tool === x.id} className={tool === x.id ? 'on' : ''} onClick={() => { setTool(x.id); if (x.id !== 'elementos') setSelEl(null); }}>
                      <Icon d={x.icon} />
                      {x.label}
                    </button>
                  ))}
                </div>
                {tool === 'guion' && (
                  <div className="card form">
                    <ScriptList rows={capRows} now={nowAt} busy={hearing} onTranscribe={exporting ? undefined : () => void hear()} onGo={(b) => (b.i != null && b.k != null ? selectShot({ i: b.i, k: b.k }) : seekTo(b.from + 0.05))} />
                    <button type="button" className="btn ghost small" onClick={() => void copy(srt())}>Copiar .srt</button>
                  </div>
                )}
                {tool === 'toma' && (
                  <>
          <ShotEditor
            rows={shotRows}
            sel={sel}
            disabled={exporting || recVoice}
            hasVoice={Boolean(voice)}
            canUndo={canUndo}
            onSelect={pickShot}
            onScrub={(t) => {
              const v = cur();
              playing.current = false;
              v?.pause();
              if (v) v.currentTime = t;
            }}
            onPatch={patchAndShow}
            onTrim={trimShot}
            onPlay={playShot}
            onStop={stopAll}
            onSplit={splitShot}
            onMove={moveShot}
            onFitText={fitText}
            onAll={shotToAll}
            onCalm={calmAll}
            onNormal={() => {
              remember(`normal-${Date.now()}`);
              soft.current = true;
              setItems((its) => its.map((it) => ({ ...it, segs: it.segs.map((x) => (x.speed ? { ...x, speed: undefined } : x)) })));
              toast('Todas las tomas a velocidad normal.');
            }}
            onUndo={undoShot}
            swaps={inProject.map((a) => ({ id: a.id, name: a.filename ?? 'Clip', thumb: a.thumbnail }))}
            busy={elBusy}
            onSwap={(x, id) => void swapShot(x, id)}
            demo={style.effect === 'demo' || layout === 'demo' ? { titles: scriptTitles(linked?.script), auto: (s) => autoTitle(s.text), tapping, onTap: () => { if (!tapping) { playing.current = false; cur()?.pause(); } setTapping(!tapping); } } : null}
          />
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
                  </>
                )}
                {tool === 'elementos' && (
                  <ElementsPanel
                    els={els}
                    sel={elSel}
                    total={total}
                    disabled={exporting || recVoice}
                    busy={elBusy}
                    stickers={stickers}
                    clips={inProject.map((a) => ({ id: a.id, name: a.filename ?? 'Clip', thumb: a.thumbnail }))}
                    onAdd={(fs, kind) => void addFiles(fs, kind)}
                    brand={brand}
                    onGfx={addGfx}
                    onPhoto={(id, f) => void gfxPhoto(id, f)}
                    onCard={() => addEl({ kind: 'card', name: 'Tarjeta', text: 'Escribe aquí', color: '#FFF1A8', x: 50, y: 60, w: 62, anim: 'pop', pop: true })}
                    onSticker={(id) => void getFile(id).then((x) => x && addMedia(x.blob, x.name.replace(/^diario:/, ''), x.blob.type || 'image/png', 'sticker')).catch((e: Error) => toast(e.message, 'error'))}
                    onClip={(id) => void addClipEl(id)}
                    onSel={pickEl}
                    onPatch={patchEl}
                    onDel={dropEl}
                    onCopy={copyEl}
                    onTry={tryEl}
                    onStyle={styleEls}
                  />
                )}
                {tool === 'texto' && (
                  <>
          <div className="card form">
            <label>
              Titular
              <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Déjalo vacío para no poner titular" />
            </label>
            <div className="actions" role="group" aria-label="Cuánto dura el titular">
              <button type="button" className={headHold ? 'btn ghost small' : 'btn dark small'} aria-pressed={!headHold} onClick={() => setHeadHold(false)}>Grande, 3 segundos</button>
              <button type="button" className={headHold ? 'btn dark small' : 'btn ghost small'} aria-pressed={headHold} onClick={() => setHeadHold(true)}>Pequeño, todo el video</button>
            </div>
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
            <p className="muted">Se ve al instante en el video.</p>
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
                {FONT_GROUPS.map((x) => (
                  <optgroup key={x.label} label={x.label}>
                    {x.keys.map((k) => <option key={k} value={k}>{FONT_LABELS[k]}</option>)}
                  </optgroup>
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
              Ritmo de los subtítulos
              <select value={pace} onChange={(e) => setPace(Number(e.target.value))}>
                {PACES.map((x) => <option key={x.hold} value={x.hold}>{x.label}</option>)}
              </select>
            </label>
            <label>
              Efecto de los subtítulos
              <select value={style.effect} onChange={(e) => up({ effect: e.target.value as SubStyle['effect'] })}>
                <option value="demo">Demo: cursiva y palabra enorme con sombra</option>
                <option value="pila">Creadora (palabra enorme arriba)</option>
                <option value="destacar">Destacar palabras clave</option>
                <option value="none">Ninguno</option>
                <option value="pop">Pop (aparece con rebote)</option>
                <option value="karaoke">Karaoke (palabra por palabra)</option>
                <option value="fade">Aparece suave</option>
                <option value="type">Máquina (palabra a palabra)</option>
                <option value="marker">Marcador (resalta la palabra)</option>
                <option value="cine">Cine: la palabra clave gigante en cursiva</option>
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
                  </>
                )}
                {tool === 'sonido' && (
                  <>
                    <SfxPanel
                      cfg={sfx} all={moves} cues={cues} busy={sfxBusy} disabled={exporting || recVoice} lines={said} lost={calmLost} report={voiceOk?.report ?? null} hasVoice={Boolean(voice) || items.some((it) => kindOf(it) === 'talk')}
                      onCfg={setSfxPart} onHear={(t) => playFrom(Math.max(0, t - 0.7))} onAdd={() => { const at = nowAt(); setSfxPart({ extra: [...(sfx.extra ?? []), { id: `mio-${Date.now().toString(36)}`, at: Math.round(at * 100) / 100, kind: 'clic' }] }); }}
                      onCheck={() => void checkNow()} onLayer={() => void saveLayer()} onCopy={() => void copy(cueList(chosen(moves, { ...sfx, extra: [] }), cues))}
                    />
                    <SoundPanel music={music?.media.name ?? null} musicVol={music?.vol ?? 0} disabled={exporting || recVoice} busy={soundBusy} onMusic={(x) => void setSong(x)} onVol={(vol) => setMusic((m) => m && { ...m, vol })} onOff={() => setMusic(null)} onSilence={() => void noSilence()} onBeat={cutToBeat} />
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
                  </>
                )}
                {tool === 'estilo' && (
                  <>
                    <PacePanel refLens={refLens} mine={shots.map((x) => x.to - x.from)} busy={paceBusy} disabled={exporting || recVoice} onFile={(x) => void readRef(x)} onCopy={copyPace} onClear={() => setRefLens(null)} />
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
                      <h2>Movimiento y acabado</h2>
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
            <label className="row" style={{ alignItems: 'center', gap: 10 }}>
              <input type="checkbox" checked={grade && items.some((it) => it.segs.some((x) => x.tone))} disabled={exporting || Boolean(toning)} onChange={(e) => void toneAll(e.target.checked)} style={{ width: 24, height: 24 }} />
              {toning || 'Luz y color automáticos en cada toma'}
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
                    </div>
                  </>
                )}
                {tool === 'pedir' && (
                  <>
                    <AskPanel log={log} disabled={exporting || recVoice} onAsk={(t) => void ask(t)} onNova={(t) => void toNova(t)} onUndo={undoShot} />
                    <BriefPanel
                      lines={capRows.map((c) => ({ at: c.from, text: c.label }))} does={does} disabled={exporting || recVoice} onDoes={setDoes}
                      make={(rules) => editBrief({ name: editing?.title || project, secs: total, w: fmt.w, h: fmt.h, brand, motion: 'entran con peso y salen suaves, con cortes limpios y sin saltos', moments: capRows.map((c) => ({ at: c.from, text: c.label, does: does[c.label] ?? '' })), calm: sfx.calm ?? null, rules })}
                    />
                  </>
                )}
              </>
            )}
            {tab === 'portada' && <CoverPanel frames={frames} pick={pick} text={coverText} busy={coverBusy} disabled={exporting || recVoice} preview={coverUrl} onFind={() => void findFrames()} onPick={setPick} onText={setCoverText} onSave={() => void saveCover()} onStudio={() => void coverToStudio()} />}
            {tab === 'exportar' && (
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
          <div className="card" style={{ padding: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>Descargar: {fmt.label} ({fmt.note})</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={`btn pink small${exporting ? ' busy' : ''}`} disabled={exporting || recVoice} onClick={() => void exportMp4()}>
                {exporting ? sfxBusy || `Creando video… ${prog}%` : 'Exportar video (MP4)'}
              </button>
              {!exporting && total > 12 && <button type="button" className="btn dark small" disabled={recVoice} onClick={() => void exportTest()}>Prueba de 10 segundos</button>}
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
            {sfx.on && (Boolean(voice) || items.some((it) => kindOf(it) === 'talk')) && (
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                <input type="checkbox" checked={autoCheck} disabled={exporting} onChange={(e) => setAutoCheck(e.target.checked)} style={{ width: 24, height: 24, flex: 'none' }} />
                Revisar que mi voz se entienda antes de exportar
              </label>
            )}
            {covered.length > 0 && !exporting && <div className="low-note" role="note"><p style={{ margin: 0 }}><b>Instagram va a tapar {covered.length === 1 ? 'un texto' : `${covered.length} textos`}.</b> {covered.length === 1 ? 'Muévelo' : 'Muévelos'} lejos de los botones, el caption o el borde de arriba: «{covered[0].text?.split('\n')[0]}»{covered.length > 1 && ' y más'}.</p></div>}
            {lowUsed.length > 0 && !exporting && (
              <div className="low-note" role="note">
                <p style={{ margin: 0 }}><b>{lowUsed.length === 1 ? '1 toma se va a ver borrosa' : `${lowUsed.length} tomas se van a ver borrosas`}.</b> El archivo que subiste ya viene en baja calidad: {lowUsed.slice(0, 3).map((it) => it.asset.filename).join(', ')}{lowUsed.length > 3 ? '…' : ''}. Sube el original desde Fotos, no el que llegó por mensaje.</p>
                {lowUsed.length < items.filter((it) => keptOf(it).length > 0).length && <button type="button" className="btn dark small" onClick={() => { stopAll(); setItems((its) => its.map((it) => (isLowRes(it.asset) ? { ...it, segs: it.segs.map((s) => ({ ...s, keep: false })) } : it))); }}>Quitarlas del video</button>}
              </div>
            )}
            {expErr && !exporting && <div className="low-note" role="alert"><p style={{ margin: 0 }}><b>No se pudo crear el video.</b> {expErr}</p></div>}
            {exporting && <p className="muted">Deja la pantalla abierta y no cambies de app hasta que llegue a 100%.</p>}
            {out && !exporting && (
              <>
                {test ? <p className="muted"><b>Prueba de los primeros 10 segundos.</b> Si te gusta, toca «Exportar video» para el completo.</p> : keptLine(out)}
                {!test && sfx.on && voiceOk && <VoiceNote r={voiceOk.report} />}
                <p className="muted">Para tenerlo también en Fotos: «Guardar en el teléfono» y elige «Guardar video» en la ventana del iPhone.</p>
                <video src={out.url} controls playsInline style={{ width: '100%', maxHeight: '50vh', borderRadius: 14, background: '#000' }} />
              </>
            )}
            <p className="muted">Para otro tamaño: elígelo arriba y vuelve a exportar.</p>
          </div>
          <div className="card form">
            <h2>Versiones de prueba</h2>
            <p className="muted">El mismo video con otro gancho y pequeños cambios de imagen, hasta 12 a la vez. Prueba cuál funciona mejor; nada se publica solo.</p>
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
            <p className="var-l">Cambios de imagen</p>
            <div className="var-grid" role="group" aria-label="Cambios de imagen">
              {VARIANTS.map((v) => {
                const on = vars.includes(v.id);
                return (
                  <button type="button" key={v.id} aria-pressed={on} className={on ? 'on' : ''} disabled={exporting} onClick={() => setVars((x) => (on ? (x.length > 1 ? x.filter((y) => y !== v.id) : x) : [...x, v.id]))}>
                    <b>{v.label}</b>
                    <small>{v.note}</small>
                  </button>
                );
              })}
            </div>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={`btn pink small${verStep ? ' busy' : ''}`} disabled={exporting || recVoice} onClick={() => void exportVersions()}>
                {verStep ? `${verStep} ${prog}%` : `Crear ${nVer} ${nVer === 1 ? 'versión' : 'versiones'}`}
              </button>
              {verStep && <button type="button" className="btn ghost small" onClick={stopAll}>Parar</button>}
            </div>
            {expErr && !exporting && <div className="low-note" role="alert"><p style={{ margin: 0 }}><b>No se pudo crear el video.</b> {expErr}</p></div>}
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
          </section>
        </div>
      )}
    </>
  );
}

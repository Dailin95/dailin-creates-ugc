import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../lib/toast';
import { CUSTOM_FONTS, FONT_GROUPS, FONT_LABELS, FONT_PAIRS, fontOf, registerCustomFont } from '../lib/substyle';
import { FX_STYLES, inLen, type Fx } from '../lib/fx';
import { FxPicker } from '../components/FxPicker';
import { cutoutFlat, cutoutPerson } from '../lib/segment';
import { deleteFile, listFiles, putFile, uid, type StoredFile } from '../lib/mediastore';
import { addArt, addSheet, artLinks, artPath, dropCloud, eraseGone, fetchFile, fitImage, isFondo, knownStickers, lastBatch, listFondos, listGone, listStickers, putBack, setTopicOf, syncTopics, takeOut, type Added, type Sticker } from '../lib/cloudfiles';
import {
  LOOKS, SIZES, animate, applyBrand, brandFromText, brandText, fitPhoto, fixOrder, inkAt, isLine, isSticker, loadBrand, loadDoc, loadDocAll, makeImgCache, moves, newSlide, peekOpen,
  refitSlide, renderBlob, renderSlideOf, roleOf, tagLayer, tagOf, saveBrand, saveDoc, secsOf, slideImgIds, stack, swatchesFor, waiting, clearOpen, queueOpen, withLook,
  type Adj, type Bg, type Brand, type DesignMode, type Doc, type Frame, type ImgL, type Layer, type Look, type PanelLook, type ShapeKind, type ShapeL, type SizeKey, type Slide, type TextL
} from '../lib/design';
import { KITS, PANELS, acrossWidth, flowBg, makeKit, panelLayer, photoLayer, shapeLayer, type Kit } from '../lib/kits';
import { PHONE_SPOTS, SHELLS, phoneLayer } from '../lib/estudio';
import { isZip, openZip, type Item } from '../lib/pack';
import { TOPICS, TOPIC_IDS, artTopics, backsFor, topicList, topicsOf, withTexture, type Topic } from '../lib/topics';
import { dressUp, learns, maneraBefore, maneraOf, saveManera, setLearns, stickerLayer, syncManera, undoManera, worthLearning } from '../lib/manera';
import { forgetMine, mineChanged } from '../lib/mirror';
import { weekDoc, type Part } from '../lib/paquete';
import { MANO, backTo, readBundle, saveCaption, savePart, type Bundle, type Cap } from '../lib/bundle';
import { Stage, twinsOf } from '../components/design/Stage';
import { ColorPick, paletteOf } from '../components/design/ColorPick';
import { ExportSheet } from '../components/design/ExportSheet';
import { MyTags, SaveTag } from '../components/MyTags';
import { TAG_SHAPES, type TagShape } from '../lib/site';
import './design.css';

type Tool = 'caption' | 'fotos' | 'iphone' | 'paneles' | 'texto' | 'stickers' | 'formas' | 'fondo' | 'plantillas' | 'guion' | 'capas' | 'animar' | 'estilo' | 'disenos' | 'ajustes';
type Patch = Partial<Omit<TextL, 'type'>> & Partial<Omit<ImgL, 'type' | 'shape'>> & { shape?: Frame } & Partial<Pick<ShapeL, 'kind' | 'r' | 'stroke' | 'panel' | 'tint' | 'soft' | 'round' | 'edge'>>;
const MAX = 20;
const TOOLS: { id: Tool; label: string; icon: string; only?: DesignMode }[] = [
  { id: 'fotos', label: 'Fotos', icon: '🖼️' },
  { id: 'iphone', label: 'iPhone', icon: '📱' },
  { id: 'texto', label: 'Texto', icon: 'Aa' },
  { id: 'paneles', label: 'Paneles', icon: '▢' },
  { id: 'stickers', label: 'Stickers', icon: '🎀' },
  { id: 'formas', label: 'Formas', icon: '★' },
  { id: 'fondo', label: 'Fondo', icon: '◐' },
  { id: 'plantillas', label: 'Plantillas', icon: '▦', only: 'carousel' },
  { id: 'guion', label: 'Guion', icon: '✎', only: 'carousel' },
  { id: 'estilo', label: 'Mi estilo', icon: '♥' },
  { id: 'animar', label: 'Animar', icon: '✧' },
  { id: 'capas', label: 'Capas', icon: '≡' },
  { id: 'disenos', label: 'Mis diseños', icon: '▤' }
];
const PARTS: [Part, string][] = [['reel', 'Portada'], ['post', 'Post'], ['carousel', 'Carrusel'], ['stories', 'Historias'], ['clips', 'Animaciones']];
const GROUPS: Record<string, string> = { avatar: 'Avatares', fitness: 'Fitness', frase: 'Frases', recortes: 'Recortes', mios: 'Míos', luz: 'Mi espacio', brillo: 'Brillo', dije: 'Dijes', creadora: 'Creadora', icono: 'Íconos', rosa: 'Rosa' };
const SHAPES: ShapeKind[] = ['scribble', 'underline', 'arrow', 'wave', 'line', 'tape', 'sparkle', 'star', 'heart', 'burst', 'bubble', 'rect', 'circle', 'check', 'sol', 'awning', 'roto', 'cuadro', 'curl', 'rayos', 'confeti'];
const SHAPE_ES: Record<ShapeKind, string> = { sol: 'Rayos de sol', roto: 'Papel roto', cuadro: 'Papel a cuadros', curl: 'Flecha punteada', rayos: 'Rayitas', confeti: 'Estrellitas', check: 'Cuadritos', awning: 'Toldo', scribble: 'Círculo a mano', underline: 'Subrayado', arrow: 'Flecha', wave: 'Onda', line: 'Línea', tape: 'Cinta', sparkle: 'Destello', star: 'Estrella', heart: 'Corazón', burst: 'Sello', bubble: 'Globo', rect: 'Rectángulo', circle: 'Círculo' };
const FRAMES: [Frame | '', string][] = [['', 'Original'], ['round', 'Redondeada'], ['square', 'Cuadrada'], ['tall', 'Vertical'], ['wide', 'Ancha'], ['torn', 'Papel roto'], ['arch', 'Arco'], ['circle', 'Círculo'], ['phone', 'iPhone']];
const PHONE_BGS: [string, Partial<Bg>][] = [['Azul cielo', { color: '#A9CBEF' }], ['Rosa', { color: '#FFC7DD' }], ['Crema', { color: '#FFF6E6' }], ['Lila', { color: '#D9CCF5' }], ['Blanco', { color: '#FFFFFF' }], ['Azul noche', { color: '#121A3E' }], ['Papel azul', { color: '#A9CBEF', pattern: 'paper' }], ['Papel rosa', { color: '#FFC7DD', pattern: 'paper' }], ['Cuadrícula', { color: '#FFF6E6', pattern: 'grid' }], ['Puntos', { color: '#FFC7DD', pattern: 'dots' }], ['Difuminado', { color: '#FFF6EC', color2: '#FFB9DA', pattern: 'aurora' }], ['Burbujas', { color: '#CFE0F7', color2: '#8FB8EA', pattern: 'burbujas' }], ['Seda', { color: '#EBC9DA', pattern: 'seda' }], ['Mármol', { color: '#F1ECE6', pattern: 'marmol' }], ['Lino', { color: '#E9DFCF', pattern: 'lino' }], ['Vichy', { color: '#FFFFFF', color2: '#FFC7DD', pattern: 'vichy' }]];
const ADJ: [keyof Adj, string][] = [['light', 'Luz'], ['contrast', 'Contraste'], ['color', 'Color'], ['warm', 'Calidez']];
const HOUSES: Record<string, string> = { 'casa-primavera': 'Casas de primavera', 'casa-verano': 'Casas de verano', 'casa-otono': 'Casas de otoño', 'casa-invierno': 'Casas de invierno', fondo: 'Mis papeles' };
/** Miniatura. Si el enlace falla (venció o no hay señal), usa la copia del dispositivo o la baja otra vez. */
function Thumb({ url, id }: { url?: string; id: string }) {
  const [own, setOwn] = useState('');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    // Sin enlace después de un momento: probablemente no hay señal.
    if (url || own) return undefined;
    const t = setTimeout(() => setTries((n) => n || 1), 4000);
    return () => clearTimeout(t);
  }, [url, own]);
  useEffect(() => {
    if (!tries || tries > 2) return undefined;
    let on = true;
    void fetchFile(id, tries > 1).catch(() => null).then((f) => {
      if (!on) return;
      if (f) setOwn(URL.createObjectURL(f.blob));
    });
    return () => {
      on = false;
    };
  }, [tries, id]);
  useEffect(() => () => { if (own) URL.revokeObjectURL(own); }, [own]);
  const src = own || (tries ? '' : url);
  return src ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => { setOwn(''); setTries((n) => n + 1); }} /> : <i />;
}
/** Luz de la foto de fondo con un toque. */
const MOODS: [string, Adj | undefined, number][] = [['Original', undefined, 0], ['Contraste bajo', { light: 18, contrast: -60, color: -15, warm: 0 }, 0], ['Clara y suave', { light: 38, contrast: -70, color: -25, warm: 4 }, 0], ['Oscura', { light: 0, contrast: -35, color: -10, warm: 0 }, 45]];
/** Muestra de un panel, dibujada con el mismo motor que el lienzo. */
function PanelSample({ look }: { look: PanelLook }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.setTransform(0.2, 0, 0, 0.2, 0, 0);
    const slide: Slide = { id: 'm', bg: { kind: 'grad', color: '#5F7F63', color2: '#D9A873', fileId: '', zoom: 1, ox: 0, oy: 0 }, layers: [
      shapeLayer('circle', '#F7E3B4', { x: 28, y: 30, w: 42 }), shapeLayer('rect', '#2F4A63', { x: 74, y: 70, w: 44, r: 1, rot: 14 }), panelLayer(look, { w: look === 'nota' ? 58 : 74, r: look === 'nota' ? 0.95 : 0.7 })
    ] };
    renderSlideOf(g, { size: '11', cur: 0, slides: [slide] }, 0, () => undefined);
  }, [look]);
  return <canvas ref={ref} width={216} height={216} aria-hidden="true" />;
}
/** Muestra de cómo se acomoda el iPhone, dibujada con el mismo motor que el lienzo. */
function PhoneSample({ spot }: { spot: (typeof PHONE_SPOTS)[number] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.setTransform(0.2, 0, 0, 0.2, 0, 0);
    renderSlideOf(g, { size: '45', cur: 0, slides: [{ id: 'm', bg: { kind: 'color', color: '#A9CBEF', color2: '#A9CBEF', fileId: '', zoom: 1, ox: 0, oy: 0 }, layers: spot.at('45').map((x) => phoneLayer('', { screen: '#FFE3EE', ...x })) }] }, 0, () => undefined);
  }, [spot]);
  return <canvas ref={ref} width={216} height={270} aria-hidden="true" />;
}
/** Muestra de un fondo dibujado, con sus colores. */
function TopicSample({ bg }: { bg: Bg }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(bg);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.setTransform(0.2, 0, 0, 0.2, 0, 0);
    renderSlideOf(g, { size: '45', cur: 0, slides: [{ id: 'm', bg, layers: [] }] }, 0, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <canvas ref={ref} width={216} height={270} aria-hidden="true" />;
}
const lumOf = (hex: string) => { const n = parseInt(hex.replace('#', '').slice(0, 6), 16) || 0; return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const NOADJ: Adj = { light: 0, contrast: 0, color: 0, warm: 0 };

function Range({ label, min, max, step = 1, value, onChange, unit = '' }: { label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="rg">
      <span>{label}<em>{Math.round(value * 10) / 10}{unit}</em></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
const Chips = ({ children }: { children: ReactNode }) => <div className="ds-chips">{children}</div>;
const Chip = ({ on = false, onClick, children, disabled = false }: { on?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) => (
  <button type="button" className={on ? 'chip-btn on' : 'chip-btn'} aria-pressed={on} disabled={disabled} onClick={onClick}>{children}</button>
);

function Editor({ mode, setMode }: { mode: DesignMode; setMode: (m: DesignMode) => void }) {
  const toast = useToast();
  const [doc, setDoc] = useState<Doc>(() => {
    const q = waiting(mode);
    return q ? { ...q, cur: Math.min(q.cur ?? 0, q.slides.length - 1) } : loadDoc(mode);
  });
  // Lo que estaba abierto antes (si no pertenece a un post) queda en «Mis diseños». Corre antes de guardar el nuevo.
  useEffect(() => {
    if (!waiting(mode)) return;
    const old = loadDoc(mode);
    if (!old.from && old.slides.some((s) => s.layers.length)) void keepDesign(old, mode).catch(() => undefined);
    clearOpen(mode);
  }, [mode]);
  const docRef = useRef(doc);
  docRef.current = doc;
  const cache = useMemo(() => makeImgCache(), []);
  const [tick, setTick] = useState(0);
  const [selId, setSelId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>(() => (new URLSearchParams(window.location.search).get('t') === 'texto' ? 'texto' : 'fotos'));
  const [zoom, setZoom] = useState(1);
  const [drop, setDrop] = useState<((hex: string) => void) | null>(null);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [fileSel, setFileSel] = useState('');
  const [fresh, setFresh] = useState<string[]>([]);
  const [stks, setStks] = useState<Sticker[]>(knownStickers);
  const [fondos, setFondos] = useState<Sticker[]>([]);
  const [stkUrl, setStkUrl] = useState<Record<string, string>>({});
  const [stkGroup, setStkGroup] = useState('');
  const [gone, setGone] = useState<Sticker[]>([]);
  const [seeGone, setSeeGone] = useState(false);
  /** Stickers marcados para quitar; null: no estás quitando. */
  const [cull, setCull] = useState<Set<string> | null>(null);
  const lastIds = useMemo(() => lastBatch(stks), [stks]);
  // ---------- Temas ----------
  const [stkTopic, setStkTopic] = useState<Topic | ''>('');
  const [bgTopic, setBgTopic] = useState<Topic | ''>('');
  const [topicTick, setTopicTick] = useState(0);
  const topicOf = useMemo(() => artTopics([...stks, ...fondos]), [stks, fondos, topicTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownStks = seeGone ? gone : stks.filter((x) => !stkGroup || (stkGroup === 'ultimos' ? !lastIds.size || lastIds.has(x.id) : x.group === stkGroup)).filter((x) => seeGone || !stkTopic || topicList(topicOf.get(x.id)).includes(stkTopic));
  const showGroup = (x: string) => {
    if (seeGone) setCull(null);
    else if (cull) setCull(new Set());
    setSeeGone(false);
    setStkGroup(x);
  };
  const toggleCull = (id: string) => setCull((o) => {
    const n = new Set(o ?? []);
    if (!n.delete(id)) n.add(id);
    return n;
  });
  const [fonGroup, setFonGroup] = useState('');
  const houses = Object.keys(HOUSES).filter((g) => fondos.some((x) => x.group === g)).concat([...new Set(fondos.map((x) => x.group))].filter((g) => !HOUSES[g]));
  const shownGroup = houses.includes(fonGroup) ? fonGroup : houses[0] ?? '';
  const [busy, setBusy] = useState('');
  const [report, setReport] = useState<{ ok: string; bad: string[] } | null>(null);
  const [tol, setTol] = useState(40);
  const [saving, setSaving] = useState<Doc | null>(null);
  const [learn, setLearn] = useState(learns);
  const [brand, setBrandState] = useState<Brand>(loadBrand);
  const [designs, setDesigns] = useState<{ id: string; name: string; mode: DesignMode; doc: Doc; thumb: string; at: number }[]>([]);
  const [mine, setMine] = useState(() => Boolean(maneraOf(mode)));
  const textBox = useRef<HTMLTextAreaElement>(null);
  const past = useRef<string[]>([]);
  const next = useRef<string[]>([]);
  const lastSnap = useRef(0);
  const setBrand = (b: Brand) => {
    setBrandState(b);
    saveBrand(b);
  };

  const { w: W, h: H } = SIZES[doc.size];
  const cur = Math.min(doc.cur, doc.slides.length - 1);
  const slide = doc.slides[cur];
  const home = doc.slides.findIndex((s) => s.layers.some((l) => l.id === selId));
  const sel = home >= 0 ? doc.slides[home].layers.find((l) => l.id === selId) ?? null : null;
  const swatches = useMemo(() => swatchesFor(brand).map((c) => c.toUpperCase()), [brand]);

  // ---------- Archivos ----------
  const refreshFiles = useCallback(async () => {
    const fs = await listFiles('img').catch(() => []);
    setFiles(fs);
    setThumbs((old) => {
      const nx: Record<string, string> = {};
      for (const f of fs) nx[f.id] = old[f.id] ?? URL.createObjectURL(f.blob);
      for (const k of Object.keys(old)) if (!nx[k]) URL.revokeObjectURL(old[k]);
      return nx;
    });
  }, []);
  const refreshDesigns = useCallback(async () => {
    const fs = await listFiles('design').catch(() => []);
    const out = [];
    for (const f of fs) {
      try {
        const x = JSON.parse(await f.blob.text()) as { mode: DesignMode; doc: Doc; thumb: string };
        out.push({ id: f.id, name: f.name, at: f.at, ...x });
      } catch { /* diseño dañado: se salta */ }
    }
    setDesigns(out);
  }, []);
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => false);
    void refreshFiles();
    void refreshDesigns();
    void listFiles('font').then(async (fs) => {
      for (const f of fs) await registerCustomFont(f.id, f.name, f.blob).catch(() => undefined);
      setTick((n) => n + 1);
    });
    void document.fonts?.ready.then(() => setTick((n) => n + 1));
    void syncManera(mode).then((m) => setMine(Boolean(m)));
    void listStickers().then(setStks).catch(() => undefined);
    void listFondos().then(setFondos).catch(() => undefined);
    void syncTopics().then(() => setTopicTick((n) => n + 1)).catch(() => undefined);
    void listGone().then(setGone).catch(() => undefined);
  }, [mode, refreshFiles, refreshDesigns]);
  // Llegó algo de otro dispositivo: diseños, fotos, letras o Mi estilo.
  useEffect(() => {
    const on = () => {
      void refreshFiles();
      void refreshDesigns();
      setBrandState(loadBrand());
      void listFiles('font').then(async (fs) => {
        for (const f of fs) await registerCustomFont(f.id, f.name, f.blob).catch(() => undefined);
        setTick((n) => n + 1);
      });
    };
    window.addEventListener('dc:mio-listo', on);
    return () => window.removeEventListener('dc:mio-listo', on);
  }, [refreshFiles, refreshDesigns]);
  // Miniaturas: enlaces directos, todas a la vez. Antes se bajaban de una en una y las últimas parecían vacías.
  useEffect(() => {
    if (busy) return undefined;
    const need = tool === 'stickers' ? (seeGone ? gone : stks) : tool === 'fondo' ? fondos : [];
    if (!need.length) return undefined;
    let on = true;
    void artLinks(need.map((x) => x.id), tool === 'stickers' && seeGone)
      .then((m) => on && setStkUrl((o) => ({ ...o, ...m })))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [tool, stks, fondos, gone, seeGone, busy]);
  useEffect(() => {
    saveDoc(mode, doc);
    let on = true;
    void loadDocAll(doc, cache).then(() => on && setTick((n) => n + 1));
    return () => {
      on = false;
    };
    // Solo cuando cambian las imágenes o las letras que usa el diseño.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.slides.flatMap(slideImgIds).join(), doc.slides.flatMap((s) => s.layers.map((l) => (l.type === 'text' ? l.font : ''))).join()]);
  useEffect(() => saveDoc(mode, doc), [mode, doc]);
  // El post entero: lo que cambies en cualquier parte se guarda solo en su post, sin esperar a que lo descargues.
  const [post, setPost] = useState<Bundle | null>(null);
  const about = useMemo(() => {
    const t = doc.slides.map((s) => s.layers.map((l) => (l.type === 'text' ? l.text : '')).join(' '));
    return topicsOf(`${post?.title ?? ''} ${t[0] ?? ''}`, `${doc.script ?? ''} ${t.slice(1).join(' ')}`);
  }, [doc, post?.title]);
  const topicsFirst = [...about, ...TOPIC_IDS.filter((k) => !about.includes(k))];
  const theTopic: Topic = bgTopic || about[0] || 'g';
  // Sin más partes (carrusel de la semana, post ya usado o sin señal): quedan Portada y Carrusel para poder salir de ahí.
  const [alone, setAlone] = useState(false);
  const opened = useRef(doc);
  const owed = useRef<Doc | null>(null);
  const owedCap = useRef<[string, Cap, string] | null>(null);
  const [saved, setSaved] = useState('');
  const sendBack = useCallback(() => {
    const d = owed.current;
    const c = owedCap.current;
    owed.current = null;
    owedCap.current = null;
    const jobs: Promise<void>[] = [];
    if (d?.from) jobs.push(savePart(d.from.pack, d.from.part, d));
    if (c) jobs.push(saveCaption(...c));
    if (!jobs.length) return;
    setSaved('Guardando…');
    void Promise.all(jobs).then(() => setSaved('Guardado ✓')).catch(() => {
      // No se pierde: se intenta otra vez con el próximo cambio o al salir.
      owed.current ??= d;
      owedCap.current ??= c;
      setSaved('Sin guardar');
      toast('No pude guardar los cambios de tu post. Revisa tu conexión: aquí siguen.', 'error');
    });
  }, [toast]);
  useEffect(() => {
    if (!doc.from || doc.slides === opened.current.slides) return undefined;
    owed.current = doc;
    if (doc.from.pack === MANO) {
      sendBack();
      return undefined;
    }
    const t = setTimeout(sendBack, 1500);
    return () => clearTimeout(t);
  }, [doc, sendBack]);
  useEffect(() => {
    const go = () => document.visibilityState === 'hidden' && sendBack();
    document.addEventListener('visibilitychange', go);
    return () => {
      document.removeEventListener('visibilitychange', go);
      sendBack();
    };
  }, [sendBack]);
  const postId = doc.from?.pack ?? '';
  useEffect(() => {
    let on = true;
    setPost(null);
    setAlone(postId.startsWith('semana:'));
    if (postId) void readBundle(postId).then((x) => on && (setPost(x), setAlone(!x))).catch(() => on && setAlone(true));
    return () => {
      on = false;
    };
  }, [postId]);
  // Las fotos de su video o su marca quedan a mano en Fotos y Fondo.
  useEffect(() => {
    if (!post?.frames?.length) return;
    void Promise.all(post.frames.map((id) => fetchFile(id).catch(() => null))).then(refreshFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id, post?.frames?.length]);
  const [going, setGoing] = useState(false);
  /** Pasa a otra parte del mismo post con lo último que guardaste. */
  async function goPart(part: Part) {
    if (!doc.from || doc.from.part === part || going) return;
    setGoing(true);
    sendBack();
    const b = await readBundle(postId).catch(() => null);
    setGoing(false);
    const d = (b ?? post)?.parts[part];
    if (!d) return void toast('No pude abrir esa parte. Revisa tu conexión.', 'error');
    const to: Doc = { ...d, cur: 0, from: { pack: postId, part } };
    const m: DesignMode = part === 'reel' || part === 'post' ? 'cover' : 'carousel';
    if (m !== mode) {
      queueOpen(m, to);
      return setMode(m);
    }
    opened.current = to;
    past.current = [];
    next.current = [];
    setSelId(null);
    setZoom(1);
    if (b) setPost(b);
    setDoc(to);
  }
  const capKey = doc.from && doc.from.part !== 'stories' && doc.from.part !== 'clips' ? doc.from.part : null;
  function setCaption(v: string) {
    if (!post || !capKey) return;
    setPost({ ...post, captions: { ...post.captions, [capKey]: v } });
    if (owedCap.current && owedCap.current[1] !== capKey) sendBack();
    owedCap.current = [postId, capKey, v];
    if (postId === MANO) return sendBack();
    clearTimeout(capTimer.current);
    capTimer.current = window.setTimeout(sendBack, 1200);
    return undefined;
  }
  const capTimer = useRef(0);

  // ---------- Cambios ----------
  const snap = useCallback((force = true) => {
    const now = Date.now();
    if (!force && now - lastSnap.current < 700) return;
    lastSnap.current = now;
    past.current.push(JSON.stringify(docRef.current));
    if (past.current.length > 50) past.current.shift();
    next.current = [];
  }, []);
  const undo = useCallback(() => {
    const s = past.current.pop();
    if (!s) return;
    next.current.push(JSON.stringify(docRef.current));
    setDoc(JSON.parse(s) as Doc);
  }, []);
  const redo = useCallback(() => {
    const s = next.current.pop();
    if (!s) return;
    past.current.push(JSON.stringify(docRef.current));
    setDoc(JSON.parse(s) as Doc);
  }, []);
  const change = useCallback((fn: (d: Doc) => Doc) => setDoc(fn), []);
  const edit = (fn: (d: Doc) => Doc, force = true) => {
    snap(force);
    setDoc(fn);
  };
  const onSlide = (i: number, fn: (s: Slide) => Slide) => (d: Doc): Doc => ({ ...d, slides: d.slides.map((s, j) => (j === i ? fn(s) : s)) });
  const patch = (p: Patch) => {
    if (!sel) return;
    const ids = 'adj' in p || 'opacity' in p || 'w' in p || 'x' in p || 'y' in p || 'rot' in p || 'flip' in p || 'fx' in p ? twinsOf(doc, home, sel) : [sel.id];
    edit(onSlide(home, (s) => ({ ...s, layers: s.layers.map((l) => (ids.includes(l.id) ? ({ ...l, ...p } as Layer) : l)) })), false);
  };
  const patchBg = (p: Partial<Bg>, all = false) => edit((d) => ({ ...d, slides: d.slides.map((s, j) => (all || j === cur ? { ...s, bg: { ...s.bg, ...p } } : s)) }), false);
  /** Cambia el fondo y, si alguna letra ya no se lee, le pone un color que sí. */
  const pickBg = (p: Partial<Bg>) => edit((d) => {
    const next = { ...d, slides: d.slides.map((s, j) => (j === cur ? { ...s, bg: { ...s.bg, ...p } } : s)) };
    return { ...next, slides: next.slides.map((s, j) => (j !== cur ? s : { ...s, layers: s.layers.map((l) => {
      if (l.type !== 'text' || l.bg !== 'none') return l;
      const ink = inkAt(next, cur, { x: l.x, y: l.y, w: 40, r: 0.4 }, cache.get);
      const v = lumOf(l.color);
      return (ink === '#FFFFFF' ? v < 0.42 : v > 0.66) ? { ...l, color: ink } : l;
    }) })) };
  }, false);
  const usePhotoBg = (id: string) => void cache.load(id).then((im) => (im ? pickBg({ kind: 'img', fileId: id, fit: 'cover', zoom: 1, ox: 0, oy: 0, pattern: undefined }) : toast('No pude bajar ese fondo. Revisa tu conexión.', 'error')));
  async function putTopic(ids: string[], k: string) {
    if (!ids.length || !k) return;
    setBusy('Guardando el tema…');
    try {
      await setTopicOf(ids, k);
      setTopicTick((n) => n + 1);
      setCull(null);
      toast(`Listo: ${ids.length === 1 ? 'ahora es' : `${ids.length} ahora son`} de «${k === 'x' ? 'Solo a mano' : TOPICS[k as Topic].label}».`);
    } catch {
      toast('No se pudo guardar el tema. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  const topicPick = (ids: string[], now = '') => (
    <select className="ds-topic" aria-label="Poner tema" value={now} disabled={!!busy} onChange={(e) => void putTopic(ids, e.target.value)}>
      <option value="">Poner tema…</option>
      {TOPIC_IDS.map((k) => <option key={k} value={k}>{TOPICS[k].label}</option>)}
      <option value="x">Solo a mano</option>
    </select>
  );
  const topZ = (d: Doc) => Math.max(0, ...d.slides.flatMap((s) => s.layers.map((l) => l.z ?? 0))) + 1;
  function add(l: Layer) {
    const put: Layer = { ...l, z: topZ(docRef.current) } as Layer;
    edit((d) => onSlide(Math.min(d.cur, d.slides.length - 1), (s) => ({ ...s, layers: [...s.layers, put] }))(d));
    setSelId(put.id);
    setTool('ajustes');
  }
  /** El iPhone entra detrás de tus textos y stickers. Si hay una foto elegida, ya viene dentro. */
  async function addPhone(spot: (typeof PHONE_SPOTS)[number]) {
    const ids = fresh.length ? fresh : fileSel ? [fileSel] : [];
    await Promise.all(ids.map(cache.load));
    const list = spot.at(docRef.current.size).map((x, i) => phoneLayer(ids[i] ?? '', x));
    edit((d0) => {
      const d = fixOrder(d0);
      const zs = d.slides[d.cur].layers.filter((x) => x.type === 'text' || (x.type === 'img' && isSticker(x.fileId))).map((x) => x.z ?? 0);
      const z = zs.length ? Math.min(...zs) - 0.5 : topZ(d);
      return fixOrder(onSlide(d.cur, (s) => ({ ...s, layers: [...s.layers, ...list.map((l, i) => ({ ...l, z: z + i / 10 }))] }))(d));
    });
    setSelId(list[0].id);
    setTool('ajustes');
  }
  /** Un panel entra encima de la foto y debajo de los textos y stickers que ya tenías. */
  function addPanel(look: PanelLook) {
    const l = panelLayer(look);
    edit((d0) => {
      const d = fixOrder(d0);
      const zs = d.slides[d.cur].layers.filter((x) => x.type === 'text' || (x.type === 'img' && isSticker(x.fileId))).map((x) => x.z ?? 0);
      const z = zs.length ? Math.min(...zs) - 0.5 : topZ(d);
      return fixOrder(onSlide(d.cur, (s) => ({ ...s, layers: [...s.layers, { ...l, z }] }))(d));
    });
    setSelId(l.id);
    setTool('ajustes');
  }
  /** Texto dentro del panel, con un color que se lee sobre lo que hay detrás. */
  function writeOn(l: ShapeL) {
    const lined = l.panel === 'libreta';
    const ink = inkAt(docRef.current, home, l, cache.get);
    add(brandText(brand, 'body', 'Escribe aquí', { x: l.x + (lined ? 3.5 : 0), y: l.y + (l.panel === 'ventana' ? 2 : 0), rot: l.rot, size: Math.min(7, Math.max(3.6, l.w * 0.085)), wrap: Math.max(12, l.w - (lined ? 19 : 12)), color: ink, bg: 'none', shadow: false, ...(l.panel === 'nota' ? { font: brand.script, size: Math.min(9, l.w * 0.13) } : {}) }));
    setTimeout(() => { textBox.current?.focus(); textBox.current?.select(); }, 60);
  }
  /** Texto dentro de la pantalla del iPhone, con un color que se lee. */
  function writeIn(l: ImgL) {
    const ink = inkAt(docRef.current, home, { x: l.x, y: l.y, w: l.w * 0.8, r: 0.5 }, cache.get);
    add(brandText(brand, 'body', 'Escribe aquí', { x: l.x, y: l.y, rot: l.rot, size: Math.min(8, Math.max(2.6, l.w * 0.1)), wrap: Math.max(12, l.w * 0.8), color: ink, bg: 'none', shadow: false }));
    setTimeout(() => { textBox.current?.focus(); textBox.current?.select(); }, 60);
  }
  const pick = (id: string | null, j: number) => {
    setSelId(id);
    if (j !== docRef.current.cur) setDoc((d) => ({ ...d, cur: j }));
    if (id) setTool((t) => (t === 'animar' ? t : 'ajustes'));
    else setTool((t) => (t === 'ajustes' ? 'fotos' : t));
  };
  const goTo = (i: number) => setDoc((d) => ({ ...d, cur: i }));
  /** Orden en todo el lienzo: +1/-1 un paso entre lo que se ve ahí, 99/-99 hasta el frente o el fondo. */
  function reorder(id: string, dir: number) {
    edit((d) => {
      const list = stack(d);
      const i = list.findIndex((p) => p.l.id === id);
      if (i < 0) return d;
      const [x] = list.splice(i, 1);
      let to = dir > 0 ? list.length : 0;
      if (Math.abs(dir) === 1) {
        const near = (p: (typeof list)[number]) => Math.abs(p.j - x.j) <= 1;
        to = i;
        if (dir > 0) {
          while (to < list.length && !near(list[to])) to++;
          to = Math.min(list.length, to + 1);
        } else {
          while (to > 0 && !near(list[to - 1])) to--;
          to = Math.max(0, to - 1);
        }
      }
      list.splice(to, 0, x.l.type === 'text' && x.l.behind ? { ...x, l: { ...x.l, behind: false } } : x);
      return fixOrder({ ...d, slides: d.slides.map((s) => ({ ...s, layers: s.layers.map((l) => (l.id === id && l.type === 'text' ? { ...l, behind: false } : l)) })) }, list);
    });
  }
  function remove() {
    if (!sel) return;
    const ids = [sel.id];
    edit(onSlide(home, (s) => {
      const layers = s.layers.filter((l) => !ids.includes(l.id));
      const fill = s.bg.kind === 'img' && s.bg.fit === 'blur' && !layers.some((l) => l.type === 'img' && l.origId === s.bg.fileId);
      return { ...s, layers, bg: fill ? { ...s.bg, kind: 'color', fileId: '', fit: 'cover' } : s.bg };
    }));
    pick(null, cur);
  }
  const copy = () => sel && add({ ...sel, id: uid(), x: sel.x + 5, y: Math.min(95, sel.y + 5) } as Layer);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea,select');
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        return e.shiftKey ? redo() : undo();
      }
      if (typing || saving) return undefined;
      if (e.key === 'Escape') return pick(null, cur);
      if (!sel) return undefined;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        return remove();
      }
      if (cmd && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        return copy();
      }
      const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (go && !sel.lock) {
        e.preventDefault();
        const q = e.shiftKey ? 2 : 0.4;
        patch({ x: sel.x + go[0] * q, y: sel.y + go[1] * q });
      }
      return undefined;
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // ---------- Fotos ----------
  /** Stickers y fondos, sueltos o en .zip: cada imagen va sola a su lugar y se dice qué pasó con todas. */
  async function collect(fs: File[]) {
    if (busy) return;
    setBusy('Abriendo tus imágenes…');
    const items: Item[] = [];
    const bad: string[] = [];
    for (const f of fs) {
      try {
        if (isZip(f)) items.push(...(await openZip(f)));
        else if (!f.type || f.type.startsWith('image/')) items.push({ name: f.name, path: f.name, get: async () => f });
        else bad.push(`${f.name}: no es una imagen ni un .zip`);
      } catch (e) {
        bad.push((e as Error).message);
      }
    }
    const have = new Set<string>([...stks, ...fondos].map((x) => x.id));
    const done: Added[] = [];
    let at = 0;
    let read = 0;
    const work = async () => {
      while (at < items.length) {
        const it = items[at++];
        try {
          const file = await it.get();
          const all = (await addSheet(file, it.path, have)) ?? [await addArt(file, it.path, have)];
          read++;
          for (const a of all) {
            done.push(a);
            (a.kind === 'fondo' ? setFondos : setStks)((o) => [a.art, ...o.filter((x) => x.id !== a.art.id)]);
          }
        } catch (e) {
          bad.push(`${it.name}: ${(e as Error).message}`);
        }
        setBusy(`Guardando… ${read + bad.length} de ${items.length}. No cierres.`);
      }
    };
    await Promise.all([work(), work()]);
    void listStickers().then(setStks).catch(() => undefined);
    setBusy('');
    const n = (k: Added['kind']) => done.filter((x) => x.kind === k && !x.had).length;
    const say = (k: number, one: string, many: string) => (k ? [`${k} ${k === 1 ? one : many}`] : []);
    const had = done.filter((x) => x.had).length;
    const ok = [...say(n('sticker'), 'sticker', 'stickers'), ...say(n('fondo'), 'fondo', 'fondos'), ...say(had, 'ya estaba', 'ya estaban')].join(', ');
    setReport({ ok, bad });
    if (n('fondo') && !n('sticker')) setTool('fondo');
    else if (n('sticker') && !n('fondo')) setTool('stickers');
    // Lo que acabas de subir se ve de una vez, no perdido entre todos.
    if (n('sticker')) { setSeeGone(false); setCull(null); setStkGroup('ultimos'); }
    toast(ok ? `Listo: ${ok}.${bad.length ? ` ${bad.length} no entraron.` : ''}` : 'No entró ninguna. Abajo te digo por qué.', bad.length ? 'error' : undefined);
  }
  const many = (n: number) => `${n} ${n === 1 ? 'sticker' : 'stickers'}`;
  /** Salen de la colección en todos los dispositivos; se pueden devolver. */
  async function takeThem(only?: string) {
    const ids = only ? [only] : [...(cull ?? [])];
    if (!ids.length || busy) return;
    setBusy(`Quitando ${many(ids.length)}…`);
    const ok = new Set(await takeOut(ids, (n) => setBusy(`Quitando… ${n} de ${ids.length}`)));
    const left = stks.filter((x) => !ok.has(x.id));
    setGone((o) => [...stks.filter((x) => ok.has(x.id)), ...o.filter((x) => !ok.has(x.id))]);
    setStks(left);
    if (stkGroup && stkGroup !== 'ultimos' && !left.some((x) => x.group === stkGroup)) setStkGroup('');
    if (!only) setCull(ok.size === ids.length ? null : new Set(ids.filter((x) => !ok.has(x))));
    setBusy('');
    if (ok.size === ids.length) toast(`Listo: quité ${many(ok.size)}. Están en «Quitados» por si los quieres de vuelta.`);
    else toast(`Quité ${ok.size} de ${ids.length}. Revisa tu conexión y prueba con los que quedan marcados.`, 'error');
  }
  async function bringBack() {
    const ids = [...(cull ?? [])];
    if (!ids.length || busy) return;
    setBusy(`Devolviendo ${many(ids.length)}…`);
    const ok = new Set(await putBack(ids));
    const back = gone.filter((x) => ok.has(x.id));
    setStks((o) => [...back, ...o.filter((x) => !ok.has(x.id))]);
    setGone((o) => o.filter((x) => !ok.has(x.id)));
    setCull(new Set(ids.filter((x) => !ok.has(x))));
    void listStickers().then(setStks).catch(() => undefined);
    setBusy('');
    toast(ok.size === ids.length ? `Listo: ${many(ok.size)} de vuelta en tu colección.` : `Volvieron ${ok.size} de ${ids.length}. Revisa tu conexión.`, ok.size === ids.length ? undefined : 'error');
  }
  async function eraseThem() {
    const ids = [...(cull ?? [])];
    if (!ids.length || busy || !window.confirm(`¿Borrar ${many(ids.length)} para siempre? No se puede deshacer. Si alguno está en un diseño guardado, ahí queda un hueco.`)) return;
    setBusy('Borrando…');
    try {
      await eraseGone(ids);
      setGone((o) => o.filter((x) => !ids.includes(x.id)));
      setCull(new Set());
      toast(`Borré ${many(ids.length)} para siempre.`);
    } catch {
      toast('No se pudo borrar. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  async function dropArt(id: string) {
    if (!window.confirm(`¿Borrar este ${isFondo(id) ? 'fondo' : 'sticker'} de tu colección? Se borra en todos tus dispositivos.`)) return;
    try {
      await dropCloud(artPath(id));
      await deleteFile(id);
      (isFondo(id) ? setFondos : setStks)((o) => o.filter((x) => x.id !== id));
      if (isFondo(id)) setDoc((d) => ({ ...d, slides: d.slides.map((s) => (s.bg.fileId === id ? { ...s, bg: { ...s.bg, kind: 'color', fileId: '' } } : s)) }));
      toast('Borrado de tu colección.');
    } catch {
      toast('No se pudo borrar.', 'error');
    }
  }
  async function upload(list: FileList | File[] | null, into: 'foto' | 'arte' = 'foto') {
    const all = Array.from(list ?? []);
    if (all.length && (into === 'arte' || all.some(isZip))) return collect(all);
    const fs = all.filter((f) => !f.type || f.type.startsWith('image/'));
    if (all.length && !fs.length) return void toast('Eso no es una imagen. Sirven PNG, JPG y WebP.', 'error');
    if (!fs.length) return;
    setBusy(fs.length > 1 ? 'Preparando tus fotos…' : 'Preparando tu foto…');
    const ids: string[] = [];
    let bad = '';
    for (const f of fs) {
      try {
        ids.push((await putFile('img', f.name.replace(/\.[^.]+$/, ''), await fitImage(f, 2600))).id);
      } catch (e) {
        bad = (e as Error).name === 'QuotaExceededError' ? 'Este dispositivo no tiene espacio para más fotos. Borra algunas de «Fotos».' : (e as Error).message;
      }
    }
    setBusy('');
    if (bad) toast(bad, 'error');
    if (ids.length) mineChanged();
    await refreshFiles();
    if (!ids.length) return;
    // La primera foto va directo al lienzo: no hay que buscarla abajo.
    if (sel?.type === 'img' && sel.shape === 'phone') {
      // Con un iPhone elegido, «Subir otra» cambia su pantalla; las demás fotos llenan los iPhone vacíos.
      await Promise.all(ids.map(cache.load));
      const rest = ids.slice(1);
      edit(onSlide(home, (s) => ({ ...s, layers: s.layers.map((l) => {
        if (l.type !== 'img' || l.shape !== 'phone') return l;
        const id = l.id === sel.id ? ids[0] : l.fileId ? undefined : rest.shift();
        return id ? { ...l, fileId: id, origId: id, cx: 0, cy: 0, cz: 1 } : l;
      }) })));
      return;
    }
    if (sel?.type === 'img' && !sel.fileId) await fillSlot(ids[0]);
    else if (ids.length === 1) await addPhoto(ids[0]);
    setFresh(ids.length > 1 ? ids : []);
    if (ids.length > 1) setTool('fotos');
  }
  async function addPhoto(id: string) {
    const im = await cache.load(id);
    if (!im) return toast('No encontré esa foto en este dispositivo.', 'error');
    const l = photoLayer(id);
    const i = docRef.current.cur;
    const empty = !docRef.current.slides[i].layers.some((x) => x.type === 'img');
    if (empty) {
      const z = Math.min(0, ...docRef.current.slides.flatMap((s) => s.layers.map((x) => x.z ?? 0))) - 1;
      edit(onSlide(i, (s) => fitPhoto({ ...s, layers: [{ ...l, z }, ...s.layers] }, { ...l, z }, W, H, 'auto', cache.get)));
      setSelId(l.id);
      setTool('ajustes');
    } else add({ ...l, w: Math.min(60, (100 * im.naturalWidth * H * 0.6) / (im.naturalHeight * W)) });
    return undefined;
  }
  async function fillSlot(id: string) {
    if (sel?.type !== 'img') return;
    await cache.load(id);
    patch({ fileId: id, origId: id, cut: false, cx: 0, cy: 0, cz: 1 });
  }
  async function across(id: string) {
    const im = await cache.load(id);
    if (!im) return;
    const n = docRef.current.slides.length;
    const w = acrossWidth(im, doc.size, n);
    const l = photoLayer(id, { w, x: n * 50, y: 50 });
    edit((d) => {
      const z = Math.min(0, ...d.slides.flatMap((s) => s.layers.map((x) => x.z ?? 0))) - 1;
      return onSlide(0, (s) => ({ ...s, layers: [{ ...l, z }, ...s.layers] }))(d);
    });
    setSelId(l.id);
    setTool('ajustes');
    toast(w > n * 100 + 1 ? 'Lista. Arrástrala a los lados para elegir qué parte se ve.' : `Lista: una sola foto en las ${n} diapositivas.`);
  }
  async function onePerSlide(ids: string[]) {
    await Promise.all(ids.map(cache.load));
    edit((d) => {
      const slides = [...d.slides];
      let i = d.cur;
      for (const id of ids.slice(0, MAX)) {
        if (!slides[i] || slides[i].layers.some((l) => l.type === 'img')) {
          if (slides.length >= MAX) break;
          i = Math.min(i + 1, slides.length);
          slides.splice(i, 0, newSlide(brand));
        }
        const l = photoLayer(id, { z: -1 });
        slides[i] = fitPhoto({ ...slides[i], layers: [l, ...slides[i].layers] }, l, W, H, 'cover', cache.get);
        i++;
      }
      return { ...d, slides };
    });
    setFresh([]);
  }
  async function dropFile(id: string) {
    if (!window.confirm('¿Borrar esta foto? Se borra en todos tus dispositivos y se quita de tu diseño abierto.')) return;
    await forgetMine('img', id);
    cache.forget(id);
    setFileSel('');
    setDoc((d) => ({ ...d, slides: d.slides.map((s) => ({ ...s, bg: s.bg.fileId === id ? { ...s.bg, kind: 'color', fileId: '' } : s.bg, layers: s.layers.filter((l) => !(l.type === 'img' && (l.fileId === id || l.origId === id))) })) }));
    await refreshFiles();
  }
  async function cutPerson(behind: boolean) {
    if (sel?.type !== 'img') return;
    const l = sel;
    setBusy('Recortando… la primera vez baja un archivo y tarda un poco.');
    try {
      const src = await fetchFile(l.origId || l.fileId);
      if (!src) throw new Error('No encontré la foto original en este dispositivo.');
      const f = await putFile('img', `${src.name} (recorte)`, await cutoutPerson(src.blob));
      await cache.load(f.id);
      await refreshFiles();
      if (behind) {
        const top: ImgL = { ...l, id: uid(), fileId: f.id, cut: true };
        const words: TextL = { ...brandText(brand, 'title', 'TU TÍTULO'), behind: true, size: 17, y: 34, color: '#FFFFFF', bg: 'none', upper: true, font: 'anton' };
        edit((d0) => {
          const d = fixOrder(d0);
          return onSlide(home, (s) => {
            const z = s.layers.find((x) => x.id === l.id)?.z ?? 0;
            const had = s.layers.some((x) => x.type === 'text');
            return { ...s, layers: [...s.layers.map((x) => (x.type === 'text' && !x.role?.match(/handle|small|deco/) && had && s.layers.filter((y) => y.type === 'text').length === 1 ? { ...x, behind: true } : x)), ...(had ? [] : [{ ...words, z: z + 0.2 }]), { ...top, z: z + 0.5 }] };
          })(d);
        });
        toast('Listo. Muévelo con el dedo. En cada texto eliges «Delante» o «Detrás de mí».');
      } else {
        edit(onSlide(home, (s) => ({ ...s, bg: s.bg.fit === 'blur' ? { ...s.bg, kind: 'color', fileId: '', fit: 'cover' } : s.bg, layers: s.layers.map((x) => (x.id === l.id ? ({ ...x, fileId: f.id, cut: true, fit: undefined } as Layer) : x)) })));
        toast('Fondo quitado.');
      }
    } catch (e) {
      toast((e as Error).message || 'No se pudo recortar. Prueba con una foto donde se vea bien la persona.', 'error');
    }
    setBusy('');
  }
  async function cutFlat() {
    if (sel?.type !== 'img') return;
    const l = sel;
    setBusy('Quitando el fondo liso…');
    try {
      const src = await fetchFile(l.origId || l.fileId);
      if (!src) throw new Error('No encontré la foto original en este dispositivo.');
      const f = await putFile('img', `${src.name} (sin fondo)`, await cutoutFlat(src.blob, tol));
      await cache.load(f.id);
      await refreshFiles();
      edit(onSlide(home, (s) => ({ ...s, bg: s.bg.fit === 'blur' ? { ...s.bg, kind: 'color', fileId: '', fit: 'cover' } : s.bg, layers: s.layers.map((x) => (x.id === l.id ? ({ ...x, fileId: f.id, fit: undefined } as Layer) : x)) })));
    } catch (e) {
      toast((e as Error).message || 'No se pudo quitar el fondo.', 'error');
    }
    setBusy('');
  }
  async function addFont(file: File) {
    try {
      const f = await putFile('font', file.name.replace(/\.[^.]+$/, ''), file);
      await registerCustomFont(f.id, f.name, f.blob);
      if (sel?.type === 'text') patch({ font: `custom:${f.id}` });
      setTick((n) => n + 1);
      mineChanged();
      toast('Letra agregada.');
    } catch {
      toast('Ese archivo de letra no se pudo leer. Usa .ttf, .otf o .woff.', 'error');
    }
  }
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const fs = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (fs.length) {
        e.preventDefault();
        void upload(fs);
      }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  });

  // ---------- Diapositivas ----------
  function addSlide(copyThis = false) {
    if (doc.slides.length >= MAX) return toast(`Instagram permite hasta ${MAX} diapositivas.`);
    edit((d) => {
      const base = d.slides[cur];
      const s: Slide = copyThis ? { ...base, id: uid(), layers: base.layers.filter((l) => l.type === 'text' || l.w <= 110).map((l) => ({ ...l, id: uid() }) as Layer) } : { ...newSlide(brand), bg: base.bg.kind === 'img' ? newSlide(brand).bg : { ...base.bg } };
      const a = [...d.slides];
      a.splice(cur + 1, 0, s);
      return { ...d, slides: a, cur: cur + 1 };
    });
    setSelId(null);
    return undefined;
  }
  const moveSlide = (dir: -1 | 1) => edit((d) => {
    const j = cur + dir;
    if (j < 0 || j >= d.slides.length) return d;
    const a = [...d.slides];
    [a[cur], a[j]] = [a[j], a[cur]];
    return { ...d, slides: a, cur: j };
  });
  function delSlide() {
    if (doc.slides.length === 1) return toast('Debe quedar al menos una.');
    edit((d) => ({ ...d, slides: d.slides.filter((_, i) => i !== cur), cur: Math.max(0, cur - 1) }));
    setSelId(null);
    return undefined;
  }
  async function changeSize(k: SizeKey) {
    if (k === doc.size) return;
    await Promise.all(doc.slides.flatMap(slideImgIds).map(cache.load));
    edit((d) => ({ ...d, size: k, slides: d.slides.map((s) => refitSlide(s, d.size, k, cache.get)) }));
  }

  // ---------- Diseños, plantillas y mi manera ----------
  async function keep(d = docRef.current, name?: string) {
    let thumb = '';
    try {
      const b = await renderBlob({ ...d, cur: 0 }, 0, cache, 'image/jpeg', 0.2);
      thumb = await new Promise<string>((r) => {
        const fr = new FileReader();
        fr.onload = () => r(String(fr.result));
        fr.readAsDataURL(b);
      });
    } catch { /* sin miniatura */ }
    await keepDesign(d, mode, thumb, name);
    mineChanged();
    await refreshDesigns();
  }
  async function start(d: Doc, note = '') {
    if (docRef.current.slides.some((s) => s.layers.length)) await keep().catch(() => undefined);
    snap();
    if (!d.from) sendBack();
    setDoc(d);
    setSelId(null);
    setZoom(1);
    if (note) toast(note);
  }
  const words = () => (doc.script ?? '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  function useKit(k: Kit) {
    const w = words();
    const photos = [...new Set([...fresh, ...doc.slides.flatMap(slideImgIds).filter((x) => !isSticker(x))])];
    const d = makeKit(k, brand, photos, stks, doc.size, w, w.length >= 3 ? Math.min(MAX, w.length) : 5);
    void Promise.all(d.slides.flatMap(slideImgIds).map(cache.load)).then(() => {
      const first = d.slides[0].layers[0];
      const im = first.type === 'img' && first.w > 110 ? cache.get(first.fileId) : undefined;
      if (im && first.type === 'img') first.w = acrossWidth(im, d.size, d.slides.length);
      void start({ ...d, script: doc.script, from: doc.from }, 'Plantilla lista. Lo que tenías quedó en «Mis diseños».');
    });
  }
  function fromScript() {
    const d = weekDoc(doc.script ?? '', brand, fresh, stks);
    if (!d) return toast('Escribe el guion primero: un bloque por diapositiva, separados por una línea en blanco.');
    void start({ ...d, script: doc.script, from: doc.from }, `${d.slides.length} diapositivas ${mine ? 'a tu manera' : 'con tu estilo y tus stickers'}.`);
    return undefined;
  }
  async function learnThis(quiet = false) {
    const d = docRef.current;
    if (!worthLearning(d)) return quiet ? undefined : toast('Agrega al menos un texto y un elemento para poder aprender de este diseño.');
    try {
      await saveManera(mode, d);
      setMine(true);
      toast('Aprendí tu manera: los próximos salen así.');
    } catch {
      setMine(true);
      toast('Aprendí tu manera en este dispositivo. Sin conexión no pude guardarla para los demás.', 'error');
    }
    return undefined;
  }
  const dropper = (fn: (hex: string) => void) => setDrop((o: ((hex: string) => void) | null) => (o ? null : fn));

  const fonts = useMemo(() => {
    const mine = Object.entries(CUSTOM_FONTS).map(([k, v]) => [k, v.label] as [string, string]);
    return [...(mine.length ? [{ label: 'Mis letras', list: mine }] : []), ...FONT_GROUPS.map((x) => ({ label: x.label, list: x.keys.map((k) => [k, FONT_LABELS[k]] as [string, string]) }))];
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const photoIm = (sel?.type === 'img' ? sel : slide.layers.find((l) => l.type === 'img' && l.fileId && !isSticker(l.fileId))) as ImgL | undefined;
  const photoKey = photoIm?.fileId || (slide.bg.kind === 'img' ? slide.bg.fileId : '');
  const photoColors = useMemo(() => {
    const im = photoKey ? cache.get(photoKey) : undefined;
    return im ? paletteOf(im) : [];
  }, [photoKey, tick, cache]);
  const color = (label: string, value: string, fn: (hex: string) => void) => <ColorPick label={label} value={value} onChange={fn} brand={swatches} photo={photoColors} dropping={Boolean(drop)} onDropper={() => dropper(fn)} />;
  const fontRow = (value: string, fn: (k: string) => void, first = 'Para títulos') => (
    <div className="ds-fonts">
      {[...fonts].sort((a, b) => Number(b.label === first) - Number(a.label === first)).map((x) => (
        <div key={x.label} role="group" aria-label={x.label}>
          <small>{x.label}</small>
          {x.list.map(([k, v]) => {
            const f = fontOf(k);
            return <button key={k} type="button" className={k === value ? 'on' : ''} aria-pressed={k === value} style={{ fontFamily: f.css, fontWeight: f.weight }} onClick={() => fn(k)}>{v.replace(/ \(.*\)/, '')}</button>;
          })}
        </div>
      ))}
    </div>
  );
  /** Título y texto que combinan: cambia las letras de todo el diseño y las deja como tu estilo. */
  function pairFonts(title: string, body: string) {
    setBrand({ ...brand, titleFont: title, bodyFont: body });
    edit((d) => ({ ...d, slides: d.slides.map((s) => ({ ...s, layers: s.layers.map((l) => {
      if (l.type !== 'text' || l.font === brand.script || roleOf(l) === 'deco') return l;
      const r = roleOf(l);
      return { ...l, font: r === 'title' || r === 'number' || r === 'label' ? title : body };
    }) })) }));
    toast('Cambié las letras de todo el diseño.');
  }
  // ── Movimiento ──
  const [play, setPlay] = useState<{ i: number; from: number; to: number; n: number } | null>(null);
  const run = (from: number, to: number) => setPlay((x) => ({ i: docRef.current.cur, from, to, n: (x?.n ?? 0) + 1 }));
  function tryFx(p: Partial<Fx>, part: 'in' | 'out') {
    if (!sel) return;
    const fx: Fx = { in: 'none', ...sel.fx, ...p };
    const still = fx.in === 'none' && (fx.loop ?? 'none') === 'none' && (fx.out ?? 'none') === 'none' && !fx.at;
    patch({ fx: still ? undefined : fx });
    if (still) return setPlay(null);
    const s = doc.slides[home];
    const end = secsOf({ ...s, layers: s.layers.map((l) => (l.id === sel.id ? { ...l, fx } : l)) });
    const at = fx.at ?? 0;
    if (home !== cur) goTo(home);
    if (part === 'out' && fx.out && fx.out !== 'none') run(Math.max(0, end - 1), end);
    else run(Math.max(0, at - 0.2), Math.min(end, at + inLen(fx, sel.type === 'text' ? sel.text.length : 0) + (fx.loop && fx.loop !== 'none' ? 2.4 : 0.6)));
    return undefined;
  }
  function animateAll(style: (typeof FX_STYLES)[number][0]) {
    edit((d) => ({ ...d, slides: d.slides.map((s) => animate(s, style, W, H, cache.get)) }));
    setTimeout(() => run(0, secsOf(docRef.current.slides[docRef.current.cur])), 60);
  }
  const uploadBtn = (label: string, into: 'foto' | 'arte' = 'foto', cls = 'btn pink') => (
    <label className={`${cls} ds-up`}>
      {label}
      <input type="file" accept={into === 'arte' ? 'image/*,.zip,application/zip,application/x-zip-compressed' : 'image/*'} multiple hidden disabled={!!busy} onChange={(e) => { void upload(e.target.files ? Array.from(e.target.files) : null, into); e.target.value = ''; }} />
    </label>
  );
  const photoGrid = (act: (id: string) => void, now = '') => (
    <div className="ds-grid">
      {files.map((f) => <button key={f.id} type="button" className={now === f.id ? 'on' : ''} onClick={() => act(f.id)}><img src={thumbs[f.id]} alt={f.name} loading="lazy" /></button>)}
    </div>
  );

  const reportBox = report && (report.ok || report.bad.length > 0) && (
    <div className="ds-tip" role="status" style={{ flexWrap: 'wrap' }}>
      <b>{report.ok ? `Guardado: ${report.ok}.` : 'No entró ninguna.'}</b>
      {report.bad.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, width: '100%', overflowWrap: 'anywhere' }}>{report.bad.slice(0, 8).map((x, i) => <li key={i}>{x}</li>)}{report.bad.length > 8 && <li>y {report.bad.length - 8} más</li>}</ul>}
      <button type="button" className="btn ghost small" onClick={() => setReport(null)}>Entendido</button>
    </div>
  );
  const phoneBgs = (
    <>
      <p className="ds-sub">Fondo de la diapositiva</p>
      <div className="ds-grid tema" role="group" aria-label="Fondos lisos y con textura">
        {PHONE_BGS.map(([t, p]) => {
          const bg = { kind: 'color' as const, color: '#FFFFFF', pattern: undefined, ...p, color2: p.color2 ?? p.color ?? '#FFFFFF' };
          return <button key={t} type="button" className={slide.bg.kind !== 'img' && slide.bg.color === bg.color && slide.bg.pattern === bg.pattern ? 'on' : ''} aria-label={`Fondo ${t}`} onClick={() => pickBg(bg)}><TopicSample bg={{ fileId: '', zoom: 1, ox: 0, oy: 0, ...bg }} /></button>;
        })}
      </div>
      <Chips><Chip onClick={() => setTool('fondo')}>Más fondos y colores</Chip></Chips>
    </>
  );
  // ---------- Paneles ----------
  const panels: Record<Tool, () => ReactNode> = {
    caption: () => (
      <>
        <label>
          El texto que acompaña tu publicación
          <textarea rows={6} value={(capKey && post?.captions[capKey]) ?? ''} onChange={(e) => setCaption(e.target.value)} />
        </label>
        <button type="button" className="btn dark small" onClick={() => void navigator.clipboard.writeText((capKey && post?.captions[capKey]) ?? '').then(() => toast('Caption copiado.')).catch(() => toast('No pude copiar. Mantén presionado el texto para copiarlo.', 'error'))}>Copiar caption</button>
      </>
    ),
    fotos: () => (
      <>
        {uploadBtn('Subir mis fotos')}
        {fresh.length > 1 && mode === 'carousel' && (
          <div className="ds-tip">
            <b>{fresh.length} fotos nuevas</b>
            <button type="button" className="btn dark small" onClick={() => void onePerSlide(fresh)}>Una en cada diapositiva</button>
          </div>
        )}
        {files.length === 0 ? <p className="muted">Sube una foto y entra directo al lienzo. En la computadora también puedes arrastrarla o pegarla.</p> : <p className="muted">Toca una foto para ponerla.</p>}
        {fileSel && files.some((f) => f.id === fileSel) && (
          <div className="ds-tip">
            <button type="button" className="btn dark small" onClick={() => void addPhoto(fileSel)}>Agregar</button>
            <button type="button" className="btn ghost small" onClick={() => patchBg({ kind: 'img', fileId: fileSel, fit: 'cover', zoom: 1, ox: 0, oy: 0 })}>De fondo</button>
            {doc.slides.length > 1 && <button type="button" className="btn ghost small" onClick={() => void across(fileSel)}>En todo el carrusel</button>}
            <button type="button" className="btn ghost small" onClick={() => void dropFile(fileSel)}>Borrar</button>
          </div>
        )}
        {photoGrid((id) => setFileSel(fileSel === id ? '' : id), fileSel)}
      </>
    ),
    texto: () => (
      <>
        <div className="ds-adds">
          <button type="button" style={{ fontFamily: fontOf(brand.titleFont).css, fontSize: 24 }} onClick={() => add(brandText(brand, 'title', 'Tu título', { size: 11 }))}>Título</button>
          <button type="button" style={{ fontFamily: fontOf(brand.bodyFont).css, fontSize: 17 }} onClick={() => add(brandText(brand, 'body', 'Escribe tu idea aquí', { bg: 'none' }))}>Texto</button>
          <button type="button" style={{ fontFamily: fontOf(brand.script).css, fontSize: 24 }} onClick={() => add(brandText(brand, 'body', 'a mano', { font: brand.script, size: 9, color: brand.accent, bg: 'none', rot: -4 }))}>A mano</button>
          <button type="button" onClick={() => add(brandText(brand, 'label', brand.look === 'pop' ? '[ etiqueta ]' : 'etiqueta', { bg: 'pill', bgColor: brand.accent, color: '#FFFFFF' }))}><mark style={{ background: brand.accent }}>Etiqueta</mark></button>
          <button type="button" style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 24 }} onClick={() => add(brandText(brand, 'title', 'GIGANTE', { font: 'anton', size: 24, upper: true, bg: 'none', wrap: 200 }))}>GIGANTE</button>
          <button type="button" onClick={() => add(brandText(brand, 'body', 'Escribe tu nota', { bg: 'card', bgColor: '#FFFFFF', color: '#14110E' }))}>Nota</button>
          <button type="button" onClick={() => add(brandText(brand, 'handle', brand.handle, { y: 93 }))}>{brand.handle}</button>
        </div>
        <MyTags onPick={(t) => add(tagLayer(brand, t))} />
        <p className="muted">Arrástralo a donde quieras. Con las esquinas lo agrandas y con ⟳ lo giras.</p>
      </>
    ),
    stickers: () => (
      <>
        {!cull && (
          <div className="ds-stkbar">
            {uploadBtn('Subir stickers', 'arte', 'btn dark small')}
            {shownStks.length > 0 && <button type="button" className="btn ghost small" onClick={() => setCull(new Set())}>Elegir varios</button>}
          </div>
        )}
        {reportBox}
        <div className="ds-row"><Chips>
          <Chip on={!stkGroup && !seeGone} onClick={() => showGroup('')}>Todos · {stks.length}</Chip>
          {lastIds.size > 0 && <Chip on={stkGroup === 'ultimos'} onClick={() => showGroup('ultimos')}>Últimos que subiste · {lastIds.size}</Chip>}
          {[...new Set(stks.map((s) => s.group))].map((x) => <Chip key={x} on={stkGroup === x} onClick={() => showGroup(x)}>{GROUPS[x] ?? x}</Chip>)}
          {(gone.length > 0 || seeGone) && <Chip on={seeGone} onClick={() => { showGroup(''); setSeeGone(true); setCull(new Set()); }}>Quitados · {gone.length}</Chip>}
        </Chips></div>
        {!seeGone && stks.length > 0 && (
          <div className="ds-row" role="group" aria-label="Tema de los stickers"><Chips>
            <Chip on={!stkTopic} onClick={() => setStkTopic('')}>Cualquier tema</Chip>
            {topicsFirst.map((k) => ({ k, n: stks.filter((x) => topicList(topicOf.get(x.id)).includes(k)).length })).filter((x) => x.n).map(({ k, n }) => <Chip key={k} on={stkTopic === k} onClick={() => { setStkTopic(stkTopic === k ? '' : k); if (cull) setCull(new Set()); }}>{TOPICS[k].label} · {n}</Chip>)}
          </Chips></div>
        )}
        {!seeGone && stkTopic && !shownStks.length && <p className="muted">Aquí no hay stickers de {TOPICS[stkTopic].label.toLowerCase()}. Mira en «Todos» o ponle el tema a los que quieras con «Elegir varios».</p>}
        {!stks.length && !seeGone && <p className="muted">Tu colección está vacía. Sube el paquete de stickers (.zip), tus PNG sin fondo o una hoja entera de Canva: quedan en todos tus dispositivos.</p>}
        {cull && shownStks.length > 0 && (
          <div className="ds-cull">
            <b role="status">{cull.size ? `${cull.size} de ${shownStks.length}` : seeGone ? 'Toca los que quieres recuperar o borrar' : 'Toca los que quieres quitar o cambiar de tema'}</b>
            <div className="ds-cullbtns">
              <button type="button" className="btn ghost small" onClick={() => setCull(cull.size === shownStks.length ? new Set() : new Set(shownStks.map((x) => x.id)))}>{cull.size === shownStks.length ? 'Ninguno' : 'Todos estos'}</button>
              {!cull.size ? !seeGone && <button type="button" className="btn dark small" onClick={() => setCull(null)}>Terminar</button> : seeGone ? (
                <>
                  <button type="button" className="btn dark small" disabled={!!busy} onClick={() => void bringBack()}>Devolver {cull.size}</button>
                  <button type="button" className="btn ghost small" disabled={!!busy} onClick={() => void eraseThem()}>Borrar para siempre</button>
                </>
              ) : (
                <>
                  {topicPick([...cull])}
                  <button type="button" className="btn ghost small" onClick={() => setCull(null)}>Cancelar</button>
                  <button type="button" className="btn pink small" disabled={!!busy} onClick={() => void takeThem()}>Quitar {cull.size}</button>
                </>
              )}
            </div>
          </div>
        )}
        {seeGone && !gone.length && <p className="muted">No has quitado ninguno.</p>}
        <div className="ds-grid stk">
          {shownStks.map((s) => (
            <button key={s.id} type="button" className={cull?.has(s.id) ? 'on cut' : ''} aria-label={s.name} aria-pressed={cull ? cull.has(s.id) : undefined}
              onClick={() => (cull ? toggleCull(s.id) : void cache.load(s.id).then((im) => (im ? add(stickerLayer(s.id)) : toast('No pude bajar ese sticker. Revisa tu conexión.', 'error'))))}>
              <Thumb url={stkUrl[s.id]} id={s.id} />
            </button>
          ))}
        </div>
        <p className="muted">Puedes subir muchos a la vez, hasta varios .zip. Una hoja llena de stickers con borde blanco se corta sola, sticker por sticker. Los fondos se guardan solos en «Fondo».</p>
      </>
    ),
    iphone: () => (
      <>
        <p className="muted">Toca cómo lo quieres. Después le pones tu captura o tu foto, y cambias color y tamaño.</p>
        <div className="ds-pans tel">
          {PHONE_SPOTS.map((x) => <button key={x.id} type="button" onClick={() => void addPhone(x)}><PhoneSample spot={x} />{x.label}</button>)}
        </div>
        {phoneBgs}
      </>
    ),
    paneles: () => (
      <>
        <p className="muted">Toca uno para ponerlo sobre tu foto. Después lo estiras desde sus bordes y le cambias color, transparencia y esquinas.</p>
        <div className="ds-pans">
          {PANELS.map((x) => <button key={x.id} type="button" onClick={() => addPanel(x.id)}><PanelSample look={x.id} />{x.label}</button>)}
        </div>
      </>
    ),
    formas: () => (
      <div className="ds-adds shapes">
        {SHAPES.map((k) => <button key={k} type="button" onClick={() => add(shapeLayer(k, brand.accent, k === 'tape' ? { opacity: 0.8, color: brand.bg2, w: 30 } : {}))}>{SHAPE_ES[k]}</button>)}
      </div>
    ),
    fondo: () => (
      <>
        <p className="ds-sub">Fondos para cada tema</p>
        <div className="ds-row" role="group" aria-label="Tema del fondo"><Chips>
          {topicsFirst.map((k) => <Chip key={k} on={theTopic === k} onClick={() => setBgTopic(k)}>{TOPICS[k].label}</Chip>)}
        </Chips></div>
        {about[0] === theTopic && <p className="muted">De esto habla tu post.</p>}
        <div className="ds-grid tema">
          {TOPICS[theTopic].colors.map(([a, b]) => {
            const bg: Bg = { ...withTexture({ kind: 'color', color: a, color2: b, fileId: '', zoom: 1, ox: 0, oy: 0 }, theTopic) };
            return <button key={a} type="button" className={slide.bg.kind !== 'img' && slide.bg.color === a && slide.bg.pattern === bg.pattern ? 'on' : ''} aria-label={`Fondo de ${TOPICS[theTopic].label}`} onClick={() => pickBg({ kind: 'color', color: a, color2: b, pattern: bg.pattern })}><TopicSample bg={bg} /></button>;
          })}
          {backsFor(theTopic, fondos).map((id) => <button key={id} type="button" className={slide.bg.kind === 'img' && slide.bg.fileId === id ? 'on' : ''} aria-label={`Foto para ${TOPICS[theTopic].label}`} onClick={() => usePhotoBg(id)}><Thumb url={stkUrl[id]} id={id} /></button>)}
        </div>
        {uploadBtn('Subir fondos o .zip', 'arte', 'btn dark')}
        {reportBox}
        {fondos.length > 0 && (
          <>
            <p className="ds-sub">Mis fondos</p>
            {houses.length > 1 && <Chips>{houses.map((x) => <Chip key={x} on={shownGroup === x} onClick={() => setFonGroup(x)}>{HOUSES[x] ?? x}</Chip>)}</Chips>}
            <div className="ds-grid">
              {fondos.filter((s) => s.group === shownGroup).map((s) => (
                <button key={s.id} type="button" className={slide.bg.kind === 'img' && slide.bg.fileId === s.id ? 'on' : ''} aria-label={s.name} onClick={() => usePhotoBg(s.id)}><Thumb url={stkUrl[s.id]} id={s.id} /></button>
              ))}
            </div>
            {slide.bg.kind === 'img' && isFondo(slide.bg.fileId) && <div className="ds-cullbtns">{topicPick([slide.bg.fileId], topicList(topicOf.get(slide.bg.fileId))[0] ?? '')}<button type="button" className="btn ghost small" onClick={() => void dropArt(slide.bg.fileId)}>Borrar este fondo</button></div>}
          </>
        )}
        <Chips>
          <Chip on={slide.bg.kind === 'color'} onClick={() => patchBg({ kind: 'color' })}>Color</Chip>
          <Chip on={slide.bg.kind === 'grad'} onClick={() => patchBg({ kind: 'grad', dir: 'v' })}>Degradado</Chip>
          <Chip on={slide.bg.kind === 'img'} onClick={() => (slide.bg.fileId || fileSel ? patchBg({ kind: 'img', fileId: slide.bg.fileId || fileSel }) : toast('Elige abajo la foto que va de fondo.'))}>Foto</Chip>
        </Chips>
        {files.length > 0 && <p className="ds-sub">Mis fotos</p>}
        {photoGrid((id) => patchBg({ kind: 'img', fileId: id, zoom: 1, ox: 0, oy: 0 }), slide.bg.kind === 'img' ? slide.bg.fileId : '')}
        {slide.bg.kind !== 'img' && color(slide.bg.kind === 'grad' ? 'Color de inicio' : 'Color', slide.bg.color, (c) => patchBg({ color: c }))}
        {slide.bg.kind === 'grad' && color('Color final', slide.bg.color2, (c) => patchBg({ color2: c }))}
        {slide.bg.kind === 'img' && (
          <>
            <p className="ds-sub">Luz de la foto</p>
            <Chips>{MOODS.map(([t, m, dim]) => <Chip key={t} on={JSON.stringify(slide.bg.adj) === JSON.stringify(m) && (slide.bg.dim ?? 0) === dim} onClick={() => patchBg({ adj: m, dim })}>{t}</Chip>)}</Chips>
            {ADJ.map(([k, t]) => <Range key={k} label={t} min={-100} max={100} value={(slide.bg.adj ?? NOADJ)[k]} onChange={(v) => patchBg({ adj: { ...(slide.bg.adj ?? NOADJ), [k]: v } })} />)}
            <Range label="Oscurecer" min={0} max={80} value={slide.bg.dim ?? 0} onChange={(v) => patchBg({ dim: v })} unit=" %" />
            <Chips><Chip on={!!slide.bg.fade} onClick={() => patchBg({ fade: slide.bg.fade ? undefined : '#121A3E' })}>Color que sube</Chip></Chips>
            {slide.bg.fade && color('Ese color', slide.bg.fade, (c) => patchBg({ fade: c }))}
            <p className="ds-sub">Tamaño y lugar</p>
            <Chips>
              <Chip on={!slide.bg.fit || slide.bg.fit === 'cover'} onClick={() => patchBg({ fit: 'cover', zoom: 1, ox: 0, oy: 0 })}>Llenar</Chip>
              <Chip on={slide.bg.fit === 'whole'} onClick={() => patchBg({ fit: 'whole', zoom: 1, ox: 0, oy: 0 })}>Completa</Chip>
              <Chip on={slide.bg.fit === 'blur'} onClick={() => patchBg({ fit: 'blur' })}>Desenfocada</Chip>
            </Chips>
            <Range label="Acercar" min={1} max={3} step={0.05} value={slide.bg.zoom} onChange={(v) => patchBg({ zoom: v })} unit="×" />
            <Range label="Izquierda y derecha" min={-50} max={50} value={slide.bg.ox} onChange={(v) => patchBg({ ox: v })} />
            <Range label="Arriba y abajo" min={-50} max={50} value={slide.bg.oy} onChange={(v) => patchBg({ oy: v })} />
            <Chips>
              {([[undefined, 'Foto quieta'], ['in', 'Se acerca'], ['out', 'Se aleja']] as [Bg['move'], string][]).map(([k, t]) => <Chip key={t} on={slide.bg.move === k} onClick={() => patchBg({ move: k })}>{t}</Chip>)}
            </Chips>
          </>
        )}
        <p className="ds-sub">Papel</p>
        <Chips>
          {([[undefined, 'Liso'], ...(withTexture({ ...slide.bg, kind: 'color', pattern: undefined }, theTopic).pattern === 'grid' ? [] : [[TOPICS[theTopic].tex, TOPICS[theTopic].label]]), ['grid', 'Cuadrícula'], ['lines', 'Rayas'], ['dots', 'Puntos'], ['paper', 'Papel arrugado'], ['tapete', 'Mesa de trabajo'], ['aurora', 'Difuminado'], ['burbujas', 'Burbujas']] as [Bg['pattern'], string][]).map(([k, t]) => <Chip key={t} on={slide.bg.pattern === k} onClick={() => patchBg({ pattern: k })}>{t}</Chip>)}
        </Chips>
        {doc.slides.length > 1 && (
          <Chips>
            <Chip onClick={() => edit((d) => ({ ...d, slides: d.slides.map((s) => ({ ...s, bg: { ...slide.bg } })) }))}>Este fondo en todas</Chip>
            <Chip onClick={() => edit((d) => flowBg(d, slide.bg.color, slide.bg.color2))}>Degradado que sigue en todas</Chip>
          </Chips>
        )}
      </>
    ),
    plantillas: () => (
      <>
        {mine && (
          <div className="ds-tip">
            <b>Mi manera</b>
            <button type="button" className="btn pink small" onClick={() => { const m = maneraOf(mode); if (m) void start({ ...structuredClone(m.doc), cur: 0, script: doc.script, from: doc.from }, 'Tu manera, lista para editar.'); }}>Abrir mi manera</button>
          </div>
        )}
        <div className="ds-kits">
          {KITS.map((k) => <button key={k.id} type="button" onClick={() => useKit(k.id)}><b>{k.label}</b><small>{k.note}</small></button>)}
        </div>
        <p className="muted">Usa las fotos y el guion de tu diseño. Donde falte foto queda un hueco: tócalo y elige una.</p>
      </>
    ),
    guion: () => (
      <>
        <label>
          Guion completo
          <textarea rows={9} placeholder={'Gancho de la portada\n\nPunto 1\n\nPunto 2\n\nCierre'} value={doc.script ?? ''} onChange={(e) => { const v = e.target.value; edit((d) => ({ ...d, script: v }), false); }} />
        </label>
        <p className="muted">Un bloque por diapositiva, separados por una línea en blanco.</p>
        <button type="button" className="btn pink" onClick={fromScript}>{mine ? 'Crear a mi manera' : 'Crear con mi estilo'}</button>
        <label>
          Lo que explicas en la diapositiva {cur + 1}
          <textarea rows={3} placeholder="No sale en la imagen." value={slide.script ?? ''} onChange={(e) => { const v = e.target.value; edit(onSlide(cur, (s) => ({ ...s, script: v })), false); }} />
        </label>
      </>
    ),
    estilo: () => (
      <>
        <div className="ds-tip">
          <b>{mine ? 'Ya conozco tu manera de editar' : 'Todavía no conozco tu manera'}</b>
          <p className="muted">{mine ? 'Los próximos carruseles salen con tus lugares, letras, colores y stickers.' : 'Haz un diseño a tu gusto y guárdalo: los próximos salen igual.'}</p>
          <button type="button" className="btn pink small" onClick={() => void learnThis()}>Aprender de este diseño</button>
          {maneraBefore(mode) && <button type="button" className="btn ghost small" onClick={() => void undoManera(mode).then(() => toast('Volví a tu manera anterior.')).catch(() => toast('Volví a la anterior solo en este dispositivo.', 'error'))}>Volver a la anterior</button>}
        </div>
        <p className="ds-sub">Estilos</p>
        <Chips>{(Object.keys(LOOKS) as Look[]).map((k) => <Chip key={k} on={brand.look === k} onClick={() => setBrand(withLook(brand, k))}>{LOOKS[k].label}</Chip>)}</Chips>
        <Chips>
          <Chip onClick={() => { edit((d) => applyBrand(d, brand)); toast('Tu estilo quedó en todo el diseño.'); }}>Aplicar a todo el diseño</Chip>
          {sel?.type === 'text' && <Chip onClick={() => { setBrand(brandFromText(brand, sel, doc.slides[home])); toast('Guardé ese texto como tu estilo.'); }}>Usar el texto elegido</Chip>}
        </Chips>
        <p className="ds-sub">Combinaciones de letras</p>
        <div className="ds-pairs">
          {FONT_PAIRS.map((x) => {
            const a = fontOf(x.title);
            const b = fontOf(x.body);
            return (
              <button key={x.label} type="button" className={brand.titleFont === x.title && brand.bodyFont === x.body ? 'on' : ''} onClick={() => pairFonts(x.title, x.body)}>
                <small>{x.label}</small>
                <b style={{ fontFamily: a.css, fontWeight: a.weight }}>Tu título aquí</b>
                <span style={{ fontFamily: b.css, fontWeight: b.weight }}>Y tu texto debajo.</span>
              </button>
            );
          })}
        </div>
        <p className="ds-sub">Letra de títulos</p>
        {fontRow(brand.titleFont, (f) => setBrand({ ...brand, titleFont: f }))}
        <p className="ds-sub">Letra de textos</p>
        {fontRow(brand.bodyFont, (f) => setBrand({ ...brand, bodyFont: f }), 'Para textos')}
        <p className="ds-sub">Letra a mano</p>
        {fontRow(brand.script, (f) => setBrand({ ...brand, script: f }), 'A mano')}
        {([['Fondo', 'bg'], ['Segundo color', 'bg2'], ['Texto', 'ink'], ['Acento', 'accent']] as [string, 'bg' | 'bg2' | 'ink' | 'accent'][]).map(([t, k]) => <div key={k}>{color(t, brand[k], (c) => setBrand({ ...brand, [k]: c }))}</div>)}
        <label>Tu usuario<input value={brand.handle} onChange={(e) => setBrand({ ...brand, handle: e.target.value })} /></label>
      </>
    ),
    animar: () => (
      <>
        {sel ? (
          <>
            <FxPicker fx={sel.fx ?? { in: 'none' }} typed={sel.type === 'text'} chars={sel.type === 'text' ? sel.text.length : 0} onChange={tryFx} />
            <Range label="Aparece en el segundo" min={0} max={Math.max(1, secsOf(doc.slides[home]) - 0.5)} step={0.1} value={sel.fx?.at ?? 0} onChange={(v) => patch({ fx: { in: 'none', ...sel.fx, at: v } })} />
          </>
        ) : <p className="muted">Toca un texto, una foto o un sticker del lienzo para animarlo a tu gusto, o anima todo de una vez.</p>}
        <div className="ds-tip">
          <b>Animar todo de un toque</b>
          <Chips>
            {FX_STYLES.map(([k, t]) => <Chip key={k} onClick={() => animateAll(k)}>{t}</Chip>)}
            {moves(doc) && <Chip onClick={() => { setPlay(null); edit((d) => ({ ...d, slides: d.slides.map((s) => ({ ...s, secs: undefined, bg: { ...s.bg, move: undefined }, layers: s.layers.map((l) => ({ ...l, fx: undefined }) as Layer) })) })); }}>Quitar</Chip>}
          </Chips>
          {moves(doc) && (
            <>
              <button type="button" className="btn dark small" onClick={() => (play ? setPlay(null) : run(0, secsOf(slide)))}>{play ? '■ Parar' : '▶ Ver con movimiento'}</button>
              <Range label={doc.slides.length > 1 ? 'Dura esta diapositiva' : 'Dura el video'} min={3} max={15} value={secsOf(slide)} onChange={(v) => edit(onSlide(cur, (s) => ({ ...s, secs: v })), false)} unit=" s" />
              <p className="muted">Al tocar «Guardar» sale como video.</p>
            </>
          )}
        </div>
      </>
    ),
    capas: () => (
      <div className="ds-layers">
        {stack(doc).filter((x) => Math.abs(x.j - cur) < 1).reverse().map(({ l, j }) => (
          <div key={l.id} className={l.id === selId ? 'on' : ''}>
            <button type="button" className="nm" onClick={() => { setSelId(l.id); goTo(j); }}>
              {l.type === 'text' ? `Aa  ${l.text.slice(0, 26) || 'Texto vacío'}` : l.type === 'shape' ? (l.panel ? `Panel · ${PANELS.find((x) => x.id === l.panel)?.label}` : SHAPE_ES[l.kind]) : !l.fileId ? 'Hueco para foto' : isSticker(l.fileId) ? 'Sticker' : l.cut ? 'Foto recortada' : 'Foto'}
            </button>
            <button type="button" aria-label="Traer adelante" onClick={() => reorder(l.id, 1)}>↑</button>
            <button type="button" aria-label="Llevar atrás" onClick={() => reorder(l.id, -1)}>↓</button>
          </div>
        ))}
        {!slide.layers.length && <p className="muted">Esta diapositiva está vacía.</p>}
      </div>
    ),
    disenos: () => (
      <>
        <button type="button" className="btn dark small" onClick={() => void keep().then(() => toast('Guardado. Lo verás en todos tus dispositivos.')).catch(() => toast('No hay espacio en este dispositivo.', 'error'))}>Guardar una copia</button>
        <button type="button" className="btn ghost small" onClick={() => void start({ size: doc.size, slides: [newSlide(brand)], cur: 0 }, 'Lienzo nuevo.')}>Empezar uno nuevo</button>
        <div className="ds-grid des">
          {designs.map((x) => (
            <div key={x.id}>
              <button type="button" onClick={() => { if (x.mode === mode) void start({ ...x.doc, cur: 0 }); else { sessionStorage.setItem('dc_design_open', JSON.stringify({ mode: x.mode, doc: x.doc })); setMode(x.mode); } }}>
                {x.thumb ? <img src={x.thumb} alt={x.name} /> : <i />}<small>{x.name}</small>
              </button>
              <button type="button" className="del" aria-label={`Borrar ${x.name}`} onClick={() => window.confirm('¿Borrar este diseño? Se borra en todos tus dispositivos.') && void forgetMine('design', x.id).then(refreshDesigns)}>✕</button>
            </div>
          ))}
        </div>
        <p className="muted">Tus diseños, tus fotos, tus letras y tu estilo se guardan en tu cuenta: están en todos tus dispositivos. Se guardan los últimos 40 diseños.</p>
      </>
    ),
    ajustes: () => (!sel ? <p className="muted">Toca algo del lienzo para ajustarlo.</p> : sel.type === 'text' ? textPanel(sel) : sel.type === 'img' ? imgPanel(sel) : sel.panel ? panelPanel(sel) : shapePanel(sel))
  };

  const place = (l: Layer) => (
    <details>
      <summary>Lugar y giro</summary>
      <Range label="Izquierda y derecha" min={-20} max={120} step={0.5} value={l.x} onChange={(v) => patch({ x: v })} />
      <Range label="Arriba y abajo" min={-10} max={110} step={0.5} value={l.y} onChange={(v) => patch({ y: v })} />
      <Range label="Giro" min={-180} max={180} value={l.rot} onChange={(v) => patch({ rot: v })} unit="°" />
      <Chips>
        <Chip onClick={() => patch({ x: 50 })}>Centrar a lo ancho</Chip>
        <Chip onClick={() => patch({ y: 50 })}>Centrar a lo alto</Chip>
        {doc.slides.length > 1 && home < doc.slides.length - 1 && <Chip onClick={() => patch({ x: 100 })}>Justo en el corte</Chip>}
      </Chips>
    </details>
  );
  const textPanel = (l: TextL) => (
    <>
      <textarea ref={textBox} className="ds-text" rows={2} aria-label="Texto" placeholder="Escribe aquí" value={l.text} onChange={(e) => patch({ text: e.target.value })} />
      {fontRow(l.font, (f) => patch({ font: f }))}
      {color('Color', l.color, (c) => patch({ color: c }))}
      <Range label="Tamaño" min={2} max={50} step={0.5} value={l.size} onChange={(v) => patch({ size: v })} />
      <Chips>
        <Chip on={(l.align ?? 'center') === 'left'} onClick={() => patch({ align: 'left' })}>Izquierda</Chip>
        <Chip on={(l.align ?? 'center') === 'center'} onClick={() => patch({ align: 'center' })}>Centro</Chip>
        <Chip on={l.align === 'right'} onClick={() => patch({ align: 'right' })}>Derecha</Chip>
        <Chip on={l.upper} onClick={() => patch({ upper: !l.upper })}>AA</Chip>
      </Chips>
      <p className="ds-sub">Detrás o delante de ti</p>
      <Chips>
        <Chip on={!l.behind} onClick={() => patch({ behind: false })}>Delante</Chip>
        <Chip on={l.behind} onClick={() => {
          const s = doc.slides[home];
          if (s.layers.some((x) => x.type === 'img' && x.cut)) return patch({ behind: true });
          const ph = s.layers.find((x) => x.type === 'img' && x.fileId && !isSticker(x.fileId));
          if (!ph) return toast('Pon primero una foto tuya como foto, no como fondo.');
          setSelId(ph.id);
          return toast('Ahora toca «Texto detrás de mí» para recortar tu figura.');
        }}>Detrás de mí</Chip>
      </Chips>
      <p className="ds-sub">Fondo del texto</p>
      <Chips>{([['none', 'Sin fondo'], ['pill', 'Burbuja'], ['box', 'Caja'], ['card', 'Nota'], ['cut', 'Recortada'], ['tag', 'Mini tag']] as [TextL['bg'], string][]).map(([k, t]) => <Chip key={k} on={l.bg === k} onClick={() => patch({ bg: k })}>{t}</Chip>)}</Chips>
      {l.bg === 'tag' && (
        <>
          <p className="ds-sub">Forma del tag</p>
          <Chips>{(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <Chip key={k} on={(l.tag ?? 'pildora') === k} onClick={() => patch({ tag: k })}>{TAG_SHAPES[k]}</Chip>)}</Chips>
        </>
      )}
      {l.bg !== 'none' && color('Color del fondo', l.bgColor, (c) => patch({ bgColor: c }))}
      {l.bg === 'tag' && <SaveTag tag={tagOf(l)} />}
      <details>
        <summary>Más ajustes</summary>
        <Chips>
          <Chip on={l.outline} onClick={() => patch({ outline: !l.outline })}>Contorno</Chip>
          <Chip on={l.shadow} onClick={() => patch({ shadow: !l.shadow })}>Sombra</Chip>
        </Chips>
        {l.outline && color('Color del contorno', l.outColor ?? '#000000', (c) => patch({ outColor: c }))}
        <Range label="Ancho del texto" min={10} max={200} value={l.wrap ?? (l.bg === 'card' ? 70 : 84)} onChange={(v) => patch({ wrap: v })} unit="%" />
        <Range label="Espacio entre líneas" min={0.8} max={2} step={0.02} value={l.lh ?? 1.18} onChange={(v) => patch({ lh: v })} />
        <Range label="Transparencia" min={10} max={100} value={(l.opacity ?? 1) * 100} onChange={(v) => patch({ opacity: v / 100 })} unit="%" />
        <label className="btn ghost small ds-up">Subir mi letra<input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void addFont(f); e.target.value = ''; }} /></label>
      </details>
      {place(l)}
    </>
  );
  const phonePanel = (l: ImgL) => (
    <>
      <b>{l.fileId ? 'Lo que se ve en la pantalla' : 'Ponle tu captura o tu foto'}</b>
      {uploadBtn(l.fileId ? 'Subir otra' : 'Subir captura o foto')}
      {photoGrid((id) => void fillSlot(id), l.fileId)}
      <Chips>
        <Chip onClick={() => writeIn(l)}>Escribir en la pantalla</Chip>
        <Chip onClick={() => setTool('stickers')}>Poner stickers</Chip>
        {l.fileId && <Chip onClick={() => patch({ fileId: '', origId: '' })}>Dejarla vacía</Chip>}
      </Chips>
      <Range label="Tamaño" min={15} max={Math.max(160, Math.ceil(l.w))} value={l.w} onChange={(v) => patch({ w: v })} unit="%" />
      <p className="ds-sub">Color del iPhone</p>
      <Chips>{SHELLS.map(([t, c]) => <Chip key={c} on={(l.borderColor ?? '#14110E') === c} onClick={() => patch({ borderColor: c })}><i className="ds-dot" style={{ background: c }} aria-hidden="true" />{t}</Chip>)}</Chips>
      {color('Otro color', l.borderColor ?? '#14110E', (c) => patch({ borderColor: c }))}
      {(!l.fileId || l.whole) && color('Color de la pantalla', l.screen ?? '#FFFFFF', (c) => patch({ screen: c }))}
      {l.fileId && (
        <>
          <p className="ds-sub">Tu foto en la pantalla</p>
          <Chips>
            <Chip on={!l.whole} onClick={() => patch({ whole: false, cz: 1, cx: 0, cy: 0 })}>Llena la pantalla</Chip>
            <Chip on={!!l.whole} onClick={() => patch({ whole: true, cz: 1, cx: 0, cy: 0 })}>Completa</Chip>
          </Chips>
          <details>
            <summary>Mover y ajustar la foto</summary>
            <Range label="Acercar" min={1} max={4} step={0.05} value={l.cz ?? 1} onChange={(v) => patch({ cz: v })} unit="×" />
            <Range label="Izquierda y derecha" min={-50} max={50} value={l.cx ?? 0} onChange={(v) => patch({ cx: v })} />
            <Range label="Arriba y abajo" min={-50} max={50} value={l.cy ?? 0} onChange={(v) => patch({ cy: v })} />
            {ADJ.map(([k, t]) => <Range key={k} label={t} min={-100} max={100} value={(l.adj ?? NOADJ)[k]} onChange={(v) => patch({ adj: { ...(l.adj ?? NOADJ), [k]: v } })} />)}
          </details>
        </>
      )}
      <details>
        <summary>Más ajustes del iPhone</summary>
        <Range label="Grosor del marco" min={1.5} max={9} step={0.1} value={l.border ?? 3.4} onChange={(v) => patch({ border: v })} />
        <Range label="Transparencia" min={10} max={100} value={l.opacity * 100} onChange={(v) => patch({ opacity: v / 100 })} unit="%" />
        <Chips>
          <Chip on={!l.noIsland} onClick={() => patch({ noIsland: !l.noIsland })}>Cámara de arriba</Chip>
          <Chip on={!!l.shadow} onClick={() => patch({ shadow: !l.shadow })}>Sombra</Chip>
          {l.fileId && <Chip onClick={() => patch({ shape: undefined, border: 0, whole: false })}>Quitar el iPhone y dejar la foto</Chip>}
        </Chips>
      </details>
      {place(l)}
      {phoneBgs}
    </>
  );
  const imgPanel = (l: ImgL) => {
    if (l.shape === 'phone') return phonePanel(l);
    const st = isSticker(l.fileId);
    const a = l.adj ?? NOADJ;
    if (!l.fileId) return (
      <>
        <b>Elige la foto que va aquí</b>
        {uploadBtn('Subir foto')}
        {photoGrid((id) => void fillSlot(id))}
      </>
    );
    return (
      <>
        {!st && (
          <>
            <Chips>
              <Chip onClick={() => edit(onSlide(home, (s) => fitPhoto({ ...s, layers: s.layers.map((x) => (x.id === l.id && x.type === 'img' ? { ...x, shape: undefined, frame: 'none' as const } : x)) }, { ...l, shape: undefined, frame: 'none' }, W, H, 'cover', cache.get)))}>Llenar el cuadro</Chip>
              <Chip onClick={() => edit(onSlide(home, (s) => fitPhoto({ ...s, layers: s.layers.map((x) => (x.id === l.id && x.type === 'img' ? { ...x, shape: undefined, frame: 'none' as const } : x)) }, { ...l, shape: undefined, frame: 'none' }, W, H, 'whole', cache.get)))}>Foto completa</Chip>
              {doc.slides.length > 1 && <Chip onClick={() => { const im = cache.get(l.fileId); if (im) edit((d0) => { const d = fixOrder(d0); const n = d.slides.length; const moved = { ...l, w: acrossWidth(im, d.size, n), x: n * 50, y: 50, rot: 0, shape: undefined, frame: 'none' as const, z: -1 }; return { ...d, cur: 0, slides: d.slides.map((s, j) => { const rest = s.layers.filter((x) => x.id !== l.id); return { ...s, layers: j === 0 ? [moved, ...rest] : rest }; }) }; }); }}>En todo el carrusel</Chip>}
            </Chips>
            <div className="ds-tip">
              <button type="button" className="btn pink small" disabled={!!busy} onClick={() => void cutPerson(true)}>Texto detrás de mí</button>
              <button type="button" className="btn dark small" disabled={!!busy} onClick={() => void cutPerson(false)}>Quitar fondo</button>
            </div>
            <p className="ds-sub">Forma</p>
            <Chips>
              {FRAMES.map(([k, t]) => <Chip key={t} on={(l.shape ?? '') === k && l.frame !== 'polaroid'} onClick={() => patch(k === 'phone' ? { shape: k, frame: 'none', fit: undefined, w: Math.min(l.w, 40), border: 3.4, borderColor: '#14110E', shadow: true, cx: 0, cy: 0, cz: 1 } : { shape: k || undefined, frame: 'none', fit: undefined })}>{t}</Chip>)}
              <Chip on={l.frame === 'polaroid'} onClick={() => patch({ frame: 'polaroid', shape: undefined, fit: undefined, w: Math.min(l.w, 70) })}>Polaroid</Chip>
            </Chips>
            {(l.shape || l.frame === 'polaroid') && (
              <details>
                <summary>Mover la foto dentro de la forma</summary>
                <Range label="Acercar" min={1} max={4} step={0.05} value={l.cz ?? 1} onChange={(v) => patch({ cz: v })} unit="×" />
                <Range label="Izquierda y derecha" min={-50} max={50} value={l.cx ?? 0} onChange={(v) => patch({ cx: v })} />
                <Range label="Arriba y abajo" min={-50} max={50} value={l.cy ?? 0} onChange={(v) => patch({ cy: v })} />
              </details>
            )}
            <p className="ds-sub">Ajustes de la foto</p>
            {ADJ.map(([k, t]) => <Range key={k} label={t} min={-100} max={100} value={a[k]} onChange={(v) => patch({ adj: { ...a, [k]: v } })} />)}
            {l.adj && <Chips><Chip onClick={() => patch({ adj: undefined })}>Quitar ajustes</Chip></Chips>}
          </>
        )}
        <Range label="Tamaño" min={4} max={Math.max(250, Math.ceil(l.w))} value={l.w} onChange={(v) => patch({ w: v, fit: undefined })} unit="%" />
        <Range label="Transparencia" min={10} max={100} value={l.opacity * 100} onChange={(v) => patch({ opacity: v / 100 })} unit="%" />
        <Chips>
          <Chip on={l.flip} onClick={() => patch({ flip: !l.flip })}>Voltear</Chip>
          <Chip on={!!l.shadow} onClick={() => patch({ shadow: !l.shadow })}>Sombra</Chip>
          <Chip on={!!l.border} onClick={() => patch({ border: l.border ? 0 : st || l.cut ? 2.5 : 3 })}>Borde</Chip>
        </Chips>
        {!!l.border && <><Range label="Grosor del borde" min={0.5} max={8} step={0.5} value={l.border} onChange={(v) => patch({ border: v })} />{color('Color del borde', l.borderColor ?? '#FFFFFF', (c) => patch({ borderColor: c }))}</>}
        {!st && (
          <details>
            <summary>Quitar un fondo liso</summary>
            <Range label="Fuerza" min={5} max={100} value={tol} onChange={setTol} />
            <Chips>
              <Chip disabled={!!busy} onClick={() => void cutFlat()}>Quitar fondo liso</Chip>
              {l.fileId !== l.origId && <Chip onClick={() => patch({ fileId: l.origId, cut: false })}>Volver a la original</Chip>}
            </Chips>
          </details>
        )}
        {st && stks.some((x) => x.id === l.fileId) && <Chips><Chip disabled={!!busy} onClick={() => void takeThem(l.fileId)}>Quitar de mi colección</Chip></Chips>}
        {place(l)}
      </>
    );
  };
  const panelPanel = (l: ShapeL) => {
    const glass = l.panel === 'cristal' || l.panel === 'humo';
    return (
      <>
        <button type="button" className="btn pink" onClick={() => writeOn(l)}>Escribir en este panel</button>
        <p className="ds-sub">Estilo</p>
        <Chips>{PANELS.map((x) => <Chip key={x.id} on={l.panel === x.id} onClick={() => patch({ panel: x.id, ...x.at, w: l.w, r: l.r, rot: l.rot })}>{x.label}</Chip>)}</Chips>
        {color('Color', l.color, (c) => patch({ color: c }))}
        {l.panel === 'marco' ? <Range label="Grosor" min={0.2} max={4} step={0.1} value={l.stroke || 0.6} onChange={(v) => patch({ stroke: v })} /> : <Range label="Transparencia" min={0} max={100} value={100 - (l.tint ?? 60)} onChange={(v) => patch({ tint: 100 - v })} unit="%" />}
        {glass && <Range label="Desenfocar lo de atrás" min={0} max={100} value={l.soft ?? 60} onChange={(v) => patch({ soft: v })} unit="%" />}
        <Range label="Esquinas redondas" min={0} max={50} value={l.round ?? 0} onChange={(v) => patch({ round: v })} />
        <Range label="Ancho" min={6} max={Math.max(120, Math.ceil(l.w))} value={l.w} onChange={(v) => patch({ w: v, r: (l.r * l.w) / v })} unit="%" />
        <Range label="Alto" min={4} max={Math.max(180, Math.ceil(l.w * l.r))} value={l.w * l.r} onChange={(v) => patch({ r: v / l.w })} unit="%" />
        <Chips>
          {l.panel !== 'marco' && <Chip on={!!l.shadow} onClick={() => patch({ shadow: !l.shadow })}>Sombra</Chip>}
          {l.panel !== 'marco' && <Chip on={!!l.edge} onClick={() => patch({ edge: !l.edge })}>Borde fino</Chip>}
          {doc.slides.length > 1 && <Chip onClick={() => edit((d) => ({ ...d, slides: d.slides.map((s, j) => (j === home ? s : { ...s, layers: [{ ...l, id: uid(), z: -0.5 + Math.min(0, ...s.layers.map((x) => x.z ?? 0)) }, ...s.layers] })) }))}>Este panel en todas</Chip>}
        </Chips>
        {place(l)}
      </>
    );
  };
  const shapePanel = (l: ShapeL) => (
    <>
      {color('Color', l.color, (c) => patch({ color: c }))}
      <Range label="Tamaño" min={3} max={Math.max(200, Math.ceil(l.w))} value={l.w} onChange={(v) => patch({ w: v })} unit="%" />
      <Range label="Alto" min={0.02} max={3} step={0.01} value={l.r} onChange={(v) => patch({ r: v })} />
      <Range label={isLine(l.kind) ? 'Grosor' : 'Solo borde'} min={isLine(l.kind) ? 0.2 : 0} max={isLine(l.kind) ? 30 : 6} step={0.1} value={l.stroke} onChange={(v) => patch({ stroke: v })} />
      <Range label="Transparencia" min={10} max={100} value={l.opacity * 100} onChange={(v) => patch({ opacity: v / 100 })} unit="%" />
      <Chips>
        <Chip on={!!l.shadow} onClick={() => patch({ shadow: !l.shadow })}>Sombra</Chip>
        {doc.slides.length > 1 && <Chip onClick={() => patch({ w: doc.slides.length * 106, x: (doc.slides.length / 2 - home) * 100, r: l.r * (l.w / (doc.slides.length * 106)) })}>De punta a punta</Chip>}
      </Chips>
      {place(l)}
    </>
  );

  // Con el teclado abierto, el editor se encoge al espacio que queda a la vista.
  const shell = useRef<HTMLDivElement>(null);
  // Solo se desliza la fila de números: `scrollIntoView` también movía la pantalla entera en el iPad.
  const nums = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = nums.current;
    const b = box?.children[cur] as HTMLElement | undefined;
    if (!box || !b) return;
    const x = b.offsetLeft - box.offsetLeft;
    if (x < box.scrollLeft) box.scrollLeft = x;
    else if (x + b.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = x + b.offsetWidth - box.clientWidth;
  }, [cur, doc.slides.length, mode]);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const fit = () => {
      shell.current?.style.setProperty('--vh', `${vv.height}px`);
      shell.current?.style.setProperty('--vt', `${vv.offsetTop}px`);
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    document.documentElement.classList.add('ds-open');
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      document.documentElement.classList.remove('ds-open');
    };
  }, []);

  const tabs = [...TOOLS.filter((t) => !t.only || t.only === mode), ...(post && capKey ? [{ id: 'caption' as Tool, label: 'Caption', icon: '¶' }] : [])];
  const modeTabs = (cls: string) => (
    <div className={cls} role="tablist" aria-label="Qué quieres editar">
      <button type="button" role="tab" aria-selected={mode === 'cover'} onClick={() => setMode('cover')}>Portada</button>
      <button type="button" role="tab" aria-selected={mode === 'carousel'} onClick={() => setMode('carousel')}>Carrusel</button>
    </div>
  );
  const empty = !doc.from && doc.slides.every((s) => !s.layers.length && s.bg.kind !== 'img');
  return (
    <div ref={shell} className="ds" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload(Array.from(e.dataTransfer.files)); }}>
      <div className="ds-top">
        <Link className="ds-i ds-exit" to={doc.from ? backTo(doc.from.pack) : '/centro'} aria-label="Salir del editor">‹</Link>
        {doc.from ? (
          <span className="ds-name"><b>{post?.title || (postId.startsWith('semana:') ? 'Carrusel de la semana' : 'Tu post')}</b><small role="status">{saved || 'Se guarda solo'}</small></span>
        ) : (
          modeTabs('ds-seg')
        )}
        <button type="button" className="ds-i" aria-label="Deshacer" onClick={undo}>↶</button>
        <button type="button" className="ds-i" aria-label="Rehacer" onClick={redo}>↷</button>
        <span className="ds-zoom">
            <button type="button" aria-label="Alejar" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}>−</button>
            <button type="button" aria-label="Ajustar a la pantalla" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button type="button" aria-label="Acercar" onClick={() => setZoom((z) => Math.min(4, z * 1.25))}>+</button>
          </span>
        <button type="button" className="btn pink small" onClick={() => { setPlay(null); setSelId(null); setSaving(doc); }}>Guardar</button>
      </div>
      {alone && !post && doc.from && modeTabs('ds-seg ds-parts')}
      {post && (
        <div className="ds-seg ds-parts" role="tablist" aria-label="Partes de tu post">
          {PARTS.filter(([k]) => post.parts[k]).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={doc.from?.part === k} disabled={going} onClick={() => void goPart(k)}>{t}</button>)}
        </div>
      )}
      <div className="ds-stage">
        {empty && !busy && <Link className="ds-empty" to="/centro/reutilizar"><b>Este lienzo es nuevo</b>Abrir un post ya hecho ›</Link>}
        <Stage
          doc={doc.cur === cur ? doc : { ...doc, cur }} getImg={cache.get} tick={tick} selId={selId} zoom={zoom} picking={Boolean(drop)} play={play} onPlayed={() => setPlay(null)}
          onSelect={pick} onCur={goTo} onZoom={setZoom} onStart={snap} change={change}
          onEdit={(id) => { setSelId(id); setTool('ajustes'); setTimeout(() => { textBox.current?.focus(); textBox.current?.select(); }, 60); }}
          onPick={(hex) => { drop?.(hex); setDrop(null); }}
        />
        {busy && <div className="ds-busy" role="status">{busy}</div>}
        {sel && !drop && (
          <div className="ds-quick" role="toolbar" aria-label="Elemento elegido">
            <button type="button" onClick={() => reorder(sel.id, 99)}>Al frente</button>
            <button type="button" aria-label="Un paso adelante" onClick={() => reorder(sel.id, 1)}>↑</button>
            <button type="button" aria-label="Un paso atrás" onClick={() => reorder(sel.id, -1)}>↓</button>
            <button type="button" onClick={() => reorder(sel.id, -99)}>Al fondo</button>
            <button type="button" onClick={copy}>Duplicar</button>
            <button type="button" aria-pressed={!!sel.lock} onClick={() => patch({ lock: !sel.lock })}>{sel.lock ? 'Soltar' : 'Fijar'}</button>
            <button type="button" className="red" onClick={remove}>Borrar</button>
          </div>
        )}
        <div className="ds-strip">
          <select aria-label="Tamaño" value={doc.size} onChange={(e) => void changeSize(e.target.value as SizeKey)}>{(Object.keys(SIZES) as SizeKey[]).map((k) => <option key={k} value={k}>{SIZES[k].label}</option>)}</select>
          {mode === 'carousel' && (
            <>
              <button type="button" className="step" aria-label="Diapositiva a la izquierda" disabled={cur === 0} onClick={() => goTo(cur - 1)}>‹</button>
              <div className="nums" ref={nums}>{doc.slides.map((s, i) => <button key={s.id} type="button" className={i === cur ? 'on' : ''} aria-label={`Diapositiva ${i + 1}`} onClick={() => goTo(i)}>{i + 1}</button>)}</div>
              <button type="button" className="step" aria-label="Diapositiva a la derecha" disabled={cur === doc.slides.length - 1} onClick={() => goTo(cur + 1)}>›</button>
              <button type="button" className="plus" onClick={() => addSlide()}>+ Nueva</button>
              <details className="ds-more">
                <summary aria-label="Opciones de la diapositiva">⋯</summary>
                <div onClick={(e) => { (e.currentTarget.parentElement as HTMLDetailsElement).open = false; }}>
                  <button type="button" onClick={() => addSlide(true)}>Duplicar esta</button>
                  <button type="button" disabled={cur === 0} onClick={() => moveSlide(-1)}>Mover antes</button>
                  <button type="button" disabled={cur === doc.slides.length - 1} onClick={() => moveSlide(1)}>Mover después</button>
                  <button type="button" onClick={() => edit((d) => dressUp(d, stks))}>Poner stickers por mí</button>
                  <button type="button" onClick={delSlide}>Eliminar esta</button>
                </div>
              </details>
            </>
          )}
        </div>
      </div>
      <nav className="ds-tools" aria-label="Herramientas">
        {sel && <button type="button" className={tool === 'ajustes' ? 'on sel' : 'sel'} onClick={() => setTool('ajustes')}><i aria-hidden="true">⚙</i>Ajustes</button>}
        {tabs.map((t) => <button key={t.id} type="button" className={tool === t.id ? 'on' : ''} onClick={() => setTool(t.id)}><i aria-hidden="true">{t.icon}</i>{t.label}</button>)}
      </nav>
      <section key={tool} className={`ds-panel card${tool === 'stickers' ? ' tall' : ''}`}>{panels[tool]()}</section>
      {saving && (
        <ExportSheet
          doc={saving} base={mode === 'cover' ? 'portada' : 'carrusel'} cache={cache} learn={learn} onLearn={(on) => { setLearn(on); setLearns(on); }}
          onClose={() => setSaving(null)}
          onSaved={() => { void keep().catch(() => undefined); if (learn) void learnThis(true); }}
        />
      )}
    </div>
  );
}

/** Guarda un diseño (máximo 40: se quita el más viejo). `mineChanged` lo lleva a los demás dispositivos. */
async function keepDesign(d: Doc, mode: DesignMode, thumb = '', name?: string) {
  const first = d.slides[0].layers.filter((l): l is TextL => l.type === 'text').sort((a, b) => b.size - a.size)[0]?.text;
  const all = await listFiles('design');
  const body = JSON.stringify({ mode, doc: { ...d, cur: 0, from: undefined }, thumb });
  const id = `des:${d.slides[0].id}`;
  await putFile('design', name ?? (first?.slice(0, 40) || 'Sin título'), new Blob([body], { type: 'application/json' }), id);
  for (const old of all.filter((x) => x.id !== id).slice(39)) await forgetMine('design', old.id);
}

const LAST = 'dc_design_last';
export function DesignStudio() {
  const [mode, setMode] = useState<DesignMode>(() => {
    const p = peekOpen();
    if (p) return p.mode;
    // Sin nada en espera vuelve a lo último que editaste, no a un lienzo vacío.
    const full = (m: DesignMode) => loadDoc(m).slides.some((x) => x.layers.length || x.bg.kind === 'img');
    let last: DesignMode = 'cover';
    try {
      if (localStorage.getItem(LAST) === 'carousel') last = 'carousel';
    } catch { /* sin almacenamiento */ }
    const other: DesignMode = last === 'cover' ? 'carousel' : 'cover';
    return full(last) || !full(other) ? last : other;
  });
  useEffect(() => {
    try {
      localStorage.setItem(LAST, mode);
    } catch { /* sin almacenamiento */ }
  }, [mode]);
  return (
    <div className="ds-page">
      <div className="ds-title"><h1 className="h1">Portadas y carruseles</h1><Link to="/centro/reutilizar">Posts y carruseles</Link></div>
      <Editor key={mode} mode={mode} setMode={setMode} />
    </div>
  );
}

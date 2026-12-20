import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { useToast } from '../lib/toast';
import { CUSTOM_FONTS, FONT_LABELS, fontOf, registerCustomFont } from '../lib/substyle';
import { cutoutFlat, cutoutPerson } from '../lib/segment';
import { deleteFile, getFile, listFiles, putFile, uid, type StoredFile } from '../lib/mediastore';

type TextL = {
  id: string;
  type: 'text';
  text: string;
  font: string;
  size: number; // % del ancho
  color: string;
  x: number; // % del ancho (centro)
  y: number; // % del alto (centro)
  rot: number;
  upper: boolean;
  outline: boolean;
  shadow: boolean;
  bg: 'none' | 'pill' | 'box';
  bgColor: string;
  behind: boolean;
};
type ImgL = { id: string; type: 'img'; fileId: string; origId: string; x: number; y: number; w: number; rot: number; opacity: number; flip: boolean; cut: boolean };
type Layer = TextL | ImgL;
type Bg = { kind: 'color' | 'grad' | 'img'; color: string; color2: string; fileId: string; zoom: number; ox: number; oy: number };
type Slide = { id: string; bg: Bg; layers: Layer[] };
type Patch = Partial<Omit<TextL, 'type'> & Omit<ImgL, 'type'>>;
type SizeKey = '916' | '45' | '11';
type Doc = { size: SizeKey; slides: Slide[]; cur: number };

const SIZES: Record<SizeKey, { w: number; h: number; label: string }> = {
  '916': { w: 1080, h: 1920, label: 'Reel / TikTok 9:16' },
  '45': { w: 1080, h: 1350, label: 'Instagram 4:5' },
  '11': { w: 1080, h: 1080, label: 'Cuadrado 1:1' }
};
const SWATCHES = ['#F4EEE2', '#E6DFCB', '#A9B88A', '#6B7A3A', '#2B2A26', '#111111', '#FFFFFF', '#F3C6D3'];
const PREVIEW = 0.5;

const newBg = (): Bg => ({ kind: 'color', color: '#F4EEE2', color2: '#E6DFCB', fileId: '', zoom: 1, ox: 0, oy: 0 });
const newSlide = (): Slide => ({ id: uid(), bg: newBg(), layers: [] });
const newText = (text = 'Tu título aquí'): TextL => ({
  id: uid(), type: 'text', text, font: 'playfair', size: 10, color: '#2B2A26', x: 50, y: 50, rot: 0,
  upper: false, outline: false, shadow: false, bg: 'none', bgColor: '#F4EEE2', behind: false
});
const newImg = (fileId: string, cut = false): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 80, rot: 0, opacity: 1, flip: false, cut });

const KEY = (m: string) => `dc_design_v1_${m}`;
function loadDoc(mode: string): Doc {
  try {
    const raw = localStorage.getItem(KEY(mode));
    if (raw) {
      const d = JSON.parse(raw) as Doc;
      if (d && Array.isArray(d.slides) && d.slides.length) return { ...d, cur: Math.min(d.cur ?? 0, d.slides.length - 1) };
    }
  } catch {
    /* sin almacenamiento */
  }
  return { size: mode === 'cover' ? '916' : '45', slides: [newSlide()], cur: 0 };
}
function saveDoc(mode: string, d: Doc) {
  try {
    localStorage.setItem(KEY(mode), JSON.stringify(d));
  } catch {
    /* ignorar */
  }
}

/** Los textos «detrás de mí» se dibujan justo antes del primer recorte. */
function order(layers: Layer[]): Layer[] {
  if (!layers.some((l) => l.type === 'img' && l.cut)) return layers;
  const behind = layers.filter((l) => l.type === 'text' && l.behind);
  const rest = layers.filter((l) => !(l.type === 'text' && l.behind));
  const i = rest.findIndex((l) => l.type === 'img' && l.cut);
  rest.splice(i, 0, ...behind);
  return rest;
}

type Lay = { lines: string[]; fs: number; lh: number; w: number; h: number };
function layoutText(g: CanvasRenderingContext2D, l: TextL, W: number): Lay {
  const fs = (W * l.size) / 100;
  const f = fontOf(l.font);
  g.font = `${f.weight} ${fs}px ${f.css}`;
  const raw = (l.upper ? l.text.toUpperCase() : l.text).split('\n');
  const maxW = W * 0.9;
  const lines: string[] = [];
  for (const para of raw) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && g.measureText(t).width > maxW) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    lines.push(cur);
  }
  const lh = fs * 1.18;
  let w = 0;
  for (const ln of lines) w = Math.max(w, g.measureText(ln).width);
  return { lines, fs, lh, w, h: lines.length * lh };
}

type GetImg = (id: string) => HTMLImageElement | undefined;

function boundsOf(g: CanvasRenderingContext2D, l: Layer, W: number, getImg: GetImg): { w: number; h: number } {
  if (l.type === 'text') {
    const t = layoutText(g, l, W);
    return { w: t.w + t.fs * 0.6, h: t.h + t.fs * 0.3 };
  }
  const im = getImg(l.fileId);
  const w = (l.w * W) / 100;
  return { w, h: im ? (w * im.naturalHeight) / im.naturalWidth : w };
}

function renderSlide(g: CanvasRenderingContext2D, s: Slide, W: number, H: number, getImg: GetImg, selId: string | null) {
  // fondo
  if (s.bg.kind === 'color') {
    g.fillStyle = s.bg.color;
    g.fillRect(0, 0, W, H);
  } else if (s.bg.kind === 'grad') {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, s.bg.color);
    gr.addColorStop(1, s.bg.color2);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = s.bg.color;
    g.fillRect(0, 0, W, H);
    const im = getImg(s.bg.fileId);
    if (im) {
      const k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * s.bg.zoom;
      const w = im.naturalWidth * k;
      const h = im.naturalHeight * k;
      g.drawImage(im, (W - w) / 2 + (s.bg.ox / 100) * W, (H - h) / 2 + (s.bg.oy / 100) * H, w, h);
    }
  }
  const list = order(s.layers);
  for (const l of list) {
    g.save();
    g.translate((l.x / 100) * W, (l.y / 100) * H);
    g.rotate((l.rot * Math.PI) / 180);
    if (l.type === 'img') {
      const im = getImg(l.fileId);
      if (im) {
        const w = (l.w * W) / 100;
        const h = (w * im.naturalHeight) / im.naturalWidth;
        g.globalAlpha = l.opacity;
        if (l.flip) g.scale(-1, 1);
        g.drawImage(im, -w / 2, -h / 2, w, h);
      }
    } else {
      const t = layoutText(g, l, W);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      const top = -t.h / 2;
      t.lines.forEach((ln, i) => {
        const y = top + (i + 0.5) * t.lh;
        if (l.bg !== 'none' && ln) {
          const mw = g.measureText(ln).width;
          const pad = t.fs * 0.3;
          g.fillStyle = l.bgColor;
          if (l.bg === 'pill') {
            g.beginPath();
            g.roundRect(-mw / 2 - pad, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1, t.fs * 0.4);
            g.fill();
          } else g.fillRect(-mw / 2 - pad, y - t.lh / 2 + t.fs * 0.05, mw + pad * 2, t.lh - t.fs * 0.1);
        }
        if (l.outline) {
          g.lineWidth = t.fs * 0.16;
          g.strokeStyle = '#000';
          g.strokeText(ln, 0, y);
        }
        if (l.shadow) {
          g.shadowColor = 'rgba(0,0,0,0.6)';
          g.shadowBlur = t.fs * 0.2;
          g.shadowOffsetY = t.fs * 0.05;
        }
        g.fillStyle = l.color;
        g.fillText(ln, 0, y);
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
        g.shadowOffsetY = 0;
      });
    }
    g.restore();
  }
  // marco de selección (solo en la vista previa)
  const sel = selId ? s.layers.find((l) => l.id === selId) : undefined;
  if (sel) {
    const b = boundsOf(g, sel, W, getImg);
    g.save();
    g.translate((sel.x / 100) * W, (sel.y / 100) * H);
    g.rotate((sel.rot * Math.PI) / 180);
    g.lineWidth = 5;
    g.strokeStyle = '#E6247C';
    g.setLineDash([18, 12]);
    g.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    g.restore();
  }
}

function Editor({ mode }: { mode: 'cover' | 'carousel' }) {
  const toast = useToast();
  const [doc, setDoc] = useState<Doc>(() => loadDoc(mode));
  const [selId, setSelId] = useState<string | null>(null);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState('');
  const [tol, setTol] = useState(40);
  const [exporting, setExporting] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const imgs = useRef(new Map<string, HTMLImageElement>());
  const loading = useRef(new Map<string, Promise<HTMLImageElement | null>>());
  const hist = useRef<string[]>([]);
  const lastSnap = useRef(0);
  const docRef = useRef(doc);
  docRef.current = doc;
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ id: string; sx: number; sy: number; lx: number; ly: number; d0: number; s0: number } | null>(null);
  const meas = useRef<CanvasRenderingContext2D | null>(null);

  const { w: W, h: H } = SIZES[doc.size];
  const slide = doc.slides[doc.cur];
  const sel = slide.layers.find((l) => l.id === selId) ?? null;
  const chip = (on: boolean) => (on ? 'btn dark small' : 'btn ghost small');

  function loadImg(id: string): Promise<HTMLImageElement | null> {
    if (!id) return Promise.resolve(null);
    let p = loading.current.get(id);
    if (!p) {
      p = (async () => {
        const f = await getFile(id);
        if (!f) return null;
        const im = new Image();
        im.src = URL.createObjectURL(f.blob);
        try {
          await im.decode();
        } catch {
          return null;
        }
        imgs.current.set(id, im);
        return im;
      })();
      loading.current.set(id, p);
    }
    return p;
  }
  const getImg: GetImg = (id) => imgs.current.get(id);

  async function refreshFiles() {
    const fs = await listFiles('img');
    setFiles(fs);
    setThumbs((old) => {
      const next: Record<string, string> = {};
      for (const f of fs) next[f.id] = old[f.id] ?? URL.createObjectURL(f.blob);
      for (const k of Object.keys(old)) if (!next[k]) URL.revokeObjectURL(old[k]);
      return next;
    });
  }
  useEffect(() => {
    void refreshFiles();
    void listFiles('font').then(async (fs) => {
      for (const f of fs) await registerCustomFont(f.id, f.name, f.blob).catch(() => undefined);
      setTick((n) => n + 1);
    });
    void document.fonts?.ready.then(() => setTick((n) => n + 1));
  }, []);

  // texto sugerido desde Publicaciones (solo portada)
  useEffect(() => {
    if (mode !== 'cover') return;
    try {
      const seed = sessionStorage.getItem('dc_cover_seed');
      if (!seed) return;
      sessionStorage.removeItem('dc_cover_seed');
      const t = newText(seed);
      setDoc((d) => {
        const slides = d.slides.map((sl, i) => (i === d.cur ? { ...sl, layers: [...sl.layers, t] } : sl));
        return { ...d, slides };
      });
      setSelId(t.id);
    } catch {
      /* sin almacenamiento */
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // guarda y precarga las imágenes de esta diapositiva
  useEffect(() => {
    saveDoc(mode, doc);
    const ids = new Set<string>();
    if (slide.bg.kind === 'img' && slide.bg.fileId) ids.add(slide.bg.fileId);
    for (const l of slide.layers) if (l.type === 'img') ids.add(l.fileId);
    void Promise.all([...ids].map(loadImg)).then(() => setTick((n) => n + 1));
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps

  // dibuja la vista previa
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    c.width = Math.round(W * PREVIEW);
    c.height = Math.round(H * PREVIEW);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(PREVIEW, 0, 0, PREVIEW, 0, 0);
    renderSlide(g, slide, W, H, getImg, selId);
  }, [doc, selId, tick, W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  function snap(force = false) {
    const now = Date.now();
    if (!force && now - lastSnap.current < 700) return;
    lastSnap.current = now;
    hist.current.push(JSON.stringify(docRef.current));
    if (hist.current.length > 40) hist.current.shift();
  }
  function undo() {
    const last = hist.current.pop();
    if (!last) return toast('No hay nada que deshacer.');
    setDoc(JSON.parse(last) as Doc);
    setSelId(null);
  }
  const patchDoc = (fn: (d: Doc) => Doc, record = true) => {
    if (record) snap();
    setDoc((d) => fn(d));
  };
  const patchSlide = (fn: (s: Slide) => Slide, record = true) =>
    patchDoc((d) => ({ ...d, slides: d.slides.map((s, i) => (i === d.cur ? fn(s) : s)) }), record);
  const patchLayer = (id: string, p: Patch, record = true) =>
    patchSlide((s) => ({ ...s, layers: s.layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)) }), record);
  const patchBg = (p: Partial<Bg>) => patchSlide((s) => ({ ...s, bg: { ...s.bg, ...p } }));

  function addLayer(l: Layer) {
    patchSlide((s) => ({ ...s, layers: [...s.layers, l] }), true);
    setSelId(l.id);
  }
  /** Ancho (en % del lienzo) para que la foto llene todo el cuadro, o quepa entera. */
  function fitW(fileId: string, mode: 'cover' | 'contain'): number {
    const im = imgs.current.get(fileId);
    if (!im) return 100;
    const kc = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const kn = Math.min(W / im.naturalWidth, H / im.naturalHeight);
    return ((im.naturalWidth * (mode === 'cover' ? kc : kn)) / W) * 100;
  }
  async function addPhoto(fileId: string) {
    await loadImg(fileId);
    const first = !slide.layers.some((l) => l.type === 'img');
    addLayer({ ...newImg(fileId), w: first ? fitW(fileId, 'cover') : Math.min(70, fitW(fileId, 'contain')) });
  }
  function moveLayer(id: string, dir: -1 | 1) {
    patchSlide((s) => {
      const i = s.layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.layers.length) return s;
      const a = [...s.layers];
      [a[i], a[j]] = [a[j], a[i]];
      return { ...s, layers: a };
    });
  }
  function removeLayer(id: string) {
    patchSlide((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== id) }));
    setSelId(null);
  }
  function dupLayer(l: Layer) {
    addLayer({ ...l, id: uid(), x: Math.min(95, l.x + 4), y: Math.min(95, l.y + 4) } as Layer);
  }

  // Slides
  function addSlide() {
    if (doc.slides.length >= 10) return toast('Instagram permite hasta 10 diapositivas.');
    patchDoc((d) => ({ ...d, slides: [...d.slides, { ...newSlide(), bg: { ...slide.bg } }], cur: d.slides.length }), true);
    setSelId(null);
  }
  function dupSlide() {
    if (doc.slides.length >= 10) return toast('Instagram permite hasta 10 diapositivas.');
    patchDoc((d) => {
      const copy: Slide = { ...slide, id: uid(), layers: slide.layers.map((l) => ({ ...l, id: uid() }) as Layer) };
      const a = [...d.slides];
      a.splice(d.cur + 1, 0, copy);
      return { ...d, slides: a, cur: d.cur + 1 };
    });
    setSelId(null);
  }
  function delSlide() {
    if (doc.slides.length === 1) return toast('Debe quedar al menos una.');
    patchDoc((d) => ({ ...d, slides: d.slides.filter((_, i) => i !== d.cur), cur: Math.max(0, d.cur - 1) }));
    setSelId(null);
  }
  function shiftSlide(dir: -1 | 1) {
    patchDoc((d) => {
      const j = d.cur + dir;
      if (j < 0 || j >= d.slides.length) return d;
      const a = [...d.slides];
      [a[d.cur], a[j]] = [a[j], a[d.cur]];
      return { ...d, slides: a, cur: j };
    });
  }

  // Biblioteca
  async function uploadImgs(list: FileList | null) {
    if (!list || !list.length) return;
    setBusy('Guardando tus fotos…');
    try {
      for (const f of Array.from(list)) await putFile('img', f.name.replace(/\.[^.]+$/, ''), f);
      await refreshFiles();
      toast(list.length > 1 ? 'Fotos agregadas.' : 'Foto agregada.');
    } catch {
      toast('No se pudo guardar. Puede que el almacenamiento del navegador esté lleno.');
    }
    setBusy('');
  }
  async function removeFile(id: string) {
    if (!window.confirm('¿Borrar esta foto de tu biblioteca? Se quitará también de los diseños donde esté.')) return;
    await deleteFile(id);
    imgs.current.delete(id);
    loading.current.delete(id);
    setDoc((d) => ({
      ...d,
      slides: d.slides.map((s) => ({
        ...s,
        bg: s.bg.fileId === id ? { ...s.bg, kind: 'color', fileId: '' } : s.bg,
        layers: s.layers.filter((l) => !(l.type === 'img' && (l.fileId === id || l.origId === id)))
      }))
    }));
    await refreshFiles();
  }
  async function addFont(file: File) {
    try {
      const f = await putFile('font', file.name.replace(/\.[^.]+$/, ''), file);
      await registerCustomFont(f.id, f.name, f.blob);
      if (sel && sel.type === 'text') patchLayer(sel.id, { font: `custom:${f.id}` });
      setTick((n) => n + 1);
      toast('Letra agregada.');
    } catch {
      toast('Ese archivo de letra no se pudo leer. Usa .ttf, .otf o .woff.');
    }
  }

  // Quitar fondo
  async function srcBlob(l: ImgL): Promise<{ blob: Blob; name: string } | null> {
    const f = await getFile(l.origId || l.fileId);
    return f ? { blob: f.blob, name: f.name } : null;
  }
  async function removePerson(l: ImgL, keepBehind: boolean) {
    setBusy('Recortando a la persona… la primera vez baja un archivo pequeño y tarda un poco.');
    try {
      const src = await srcBlob(l);
      if (!src) throw new Error('No encontré la foto original.');
      const out = await cutoutPerson(src.blob);
      const f = await putFile('img', `${src.name} (recorte)`, out);
      await loadImg(f.id);
      await refreshFiles();
      if (keepBehind) {
        const copy: ImgL = { ...l, id: uid(), fileId: f.id, cut: true };
        patchSlide((s) => {
          const i = s.layers.findIndex((x) => x.id === l.id);
          const a = [...s.layers];
          a.splice(i + 1, 0, copy);
          if (!a.some((x) => x.type === 'text')) a.splice(i + 1, 0, { ...newText('TU TÍTULO'), behind: true, size: 16, y: 38, color: '#FFFFFF', upper: true, font: 'anton' });
          return { ...s, layers: a };
        });
        setSelId(copy.id);
        toast('Listo. El texto quedó detrás de ti: tócalo para moverlo o cambiarlo.');
      } else {
        patchLayer(l.id, { fileId: f.id, cut: true });
        toast('Fondo quitado.');
      }
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : 'No se pudo quitar el fondo. Revisa tu internet y prueba con una foto donde se vea bien la persona.');
    }
    setBusy('');
  }
  async function removeFlat(l: ImgL) {
    setBusy('Quitando el fondo liso…');
    try {
      const src = await srcBlob(l);
      if (!src) throw new Error('No encontré la foto original.');
      const out = await cutoutFlat(src.blob, tol);
      const f = await putFile('img', `${src.name} (sin fondo)`, out);
      await loadImg(f.id);
      await refreshFiles();
      patchLayer(l.id, { fileId: f.id, cut: false });
      toast('Fondo quitado. Si quedó de más o de menos, cambia la fuerza y repite.');
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : 'No se pudo quitar el fondo.');
    }
    setBusy('');
  }

  // Tocar y arrastrar sobre el lienzo
  function ctx2d(): CanvasRenderingContext2D {
    if (!meas.current) meas.current = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    return meas.current;
  }
  function pt(e: RPE<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { px: ((e.clientX - r.left) / r.width) * W, py: ((e.clientY - r.top) / r.height) * H };
  }
  function hit(px: number, py: number): Layer | null {
    const g = ctx2d();
    const list = [...order(slide.layers)].reverse();
    const test = (l: Layer) => {
      const b = boundsOf(g, l, W, getImg);
      const dx = px - (l.x / 100) * W;
      const dy = py - (l.y / 100) * H;
      const a = (-l.rot * Math.PI) / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a);
      const ly = dx * Math.sin(a) + dy * Math.cos(a);
      return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
    };
    return list.find((l) => l.type === 'text' && test(l)) ?? list.find((l) => l.type === 'img' && !l.cut && test(l)) ?? list.find((l) => test(l)) ?? null;
  }
  function down(e: RPE<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { px, py } = pt(e);
    ptrs.current.set(e.pointerId, { x: px, y: py });
    if (ptrs.current.size === 2 && sel) {
      const [a, b] = [...ptrs.current.values()];
      drag.current = { id: sel.id, sx: 0, sy: 0, lx: sel.x, ly: sel.y, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: sel.type === 'text' ? sel.size : sel.w };
      return;
    }
    const h = hit(px, py);
    if (!h) {
      setSelId(null);
      drag.current = null;
      return;
    }
    snap(true);
    setSelId(h.id);
    drag.current = { id: h.id, sx: px, sy: py, lx: h.x, ly: h.y, d0: 0, s0: 0 };
  }
  function move(e: RPE<HTMLCanvasElement>) {
    if (!ptrs.current.has(e.pointerId)) return;
    const { px, py } = pt(e);
    ptrs.current.set(e.pointerId, { x: px, y: py });
    const d = drag.current;
    if (!d) return;
    const l = docRef.current.slides[docRef.current.cur].layers.find((x) => x.id === d.id);
    if (!l) return;
    if (ptrs.current.size >= 2 && d.d0) {
      const [a, b] = [...ptrs.current.values()];
      const k = (Math.hypot(a.x - b.x, a.y - b.y) || 1) / d.d0;
      if (l.type === 'text') patchLayer(l.id, { size: Math.min(40, Math.max(2, d.s0 * k)) }, false);
      else patchLayer(l.id, { w: Math.min(300, Math.max(5, d.s0 * k)) }, false);
      return;
    }
    if (ptrs.current.size === 1 && !d.d0) {
      patchLayer(l.id, { x: Math.min(110, Math.max(-10, d.lx + ((px - d.sx) / W) * 100)), y: Math.min(110, Math.max(-10, d.ly + ((py - d.sy) / H) * 100)) }, false);
    }
  }
  function up(e: RPE<HTMLCanvasElement>) {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size === 0) drag.current = null;
    else if (ptrs.current.size === 1) drag.current = null;
  }

  // Exportar
  async function renderBlob(s: Slide): Promise<Blob> {
    const ids = new Set<string>();
    if (s.bg.kind === 'img' && s.bg.fileId) ids.add(s.bg.fileId);
    for (const l of s.layers) if (l.type === 'img') ids.add(l.fileId);
    await Promise.all([...ids].map(loadImg));
    await document.fonts?.ready;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    renderSlide(g, s, W, H, getImg, null);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen.'))), 'image/png'));
  }
  async function exportSlides(list: Slide[]) {
    setExporting(true);
    try {
      const base = mode === 'cover' ? 'portada' : 'carrusel';
      const blobs = await Promise.all(list.map(renderBlob));
      const fs = blobs.map((b, i) => new File([b], `${base}-${i + 1}.png`, { type: 'image/png' }));
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare && nav.canShare({ files: fs })) {
        try {
          await nav.share({ files: fs });
          setExporting(false);
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') {
            setExporting(false);
            return;
          }
        }
      }
      fs.forEach((f, i) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(f);
        a.download = f.name;
        setTimeout(() => a.click(), i * 400);
      });
      toast('Descargando las imágenes.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo exportar.');
    }
    setExporting(false);
  }

  const fontOptions = useMemo(
    () => [...Object.entries(FONT_LABELS), ...Object.entries(CUSTOM_FONTS).map(([k, v]) => [k, `Mía: ${v.label}`] as [string, string])],
    [tick] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const hasCut = slide.layers.some((l) => l.type === 'img' && l.cut);

  return (
    <div>
      <div className="card sticky-preview" style={{ padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <canvas
            ref={cv}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            style={{ maxWidth: '100%', maxHeight: 'min(52vh, 560px)', borderRadius: 14, background: '#fff', touchAction: 'none', boxShadow: '0 2px 18px rgba(0,0,0,.12)' }}
          />
        </div>
        <p className="muted">Toca un elemento y arrástralo. Con dos dedos lo haces más grande o más pequeño.</p>
        <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
          <button className="btn dark small" onClick={() => addLayer(newText(''))}>+ Texto</button>
          {slide.layers.filter((l) => l.type === 'text').length > 0 && !sel && <small className="muted">Toca un texto para editarlo.</small>}
        </div>
        {sel && sel.type === 'text' && (
          <label style={{ display: 'block', marginBottom: 8 }}>
            Escribe tu texto
            <textarea
              rows={2}
              autoFocus
              placeholder="Escribe aquí lo que quieras"
              value={sel.text}
              onChange={(e) => patchLayer(sel.id, { text: e.target.value })}
              style={{ width: '100%', fontSize: 16 }}
            />
          </label>
        )}
        {busy && <p className="muted">{busy}</p>}
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn ghost small" onClick={undo}>
            Deshacer
          </button>
          <button className={`btn pink small${exporting ? ' busy' : ''}`} disabled={exporting} onClick={() => void exportSlides([slide])}>
            {mode === 'carousel' ? 'Guardar esta' : 'Guardar imagen'}
          </button>
          {mode === 'carousel' && doc.slides.length > 1 && (
            <button className="btn dark small" disabled={exporting} onClick={() => void exportSlides(doc.slides)}>
              Guardar las {doc.slides.length}
            </button>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <p className="muted" style={{ marginTop: 0 }}>Tamaño</p>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {(Object.keys(SIZES) as SizeKey[]).map((k) => (
            <button key={k} className={chip(doc.size === k)} onClick={() => patchDoc((d) => ({ ...d, size: k }))}>
              {SIZES[k].label}
            </button>
          ))}
        </div>
        {mode === 'carousel' && (
          <>
            <p className="muted">Diapositivas</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {doc.slides.map((s, i) => (
                <button key={s.id} className={chip(i === doc.cur)} onClick={() => { patchDoc((d) => ({ ...d, cur: i }), false); setSelId(null); }}>
                  {i + 1}
                </button>
              ))}
              <button className="btn ghost small" onClick={addSlide}>+ Nueva</button>
              <button className="btn ghost small" onClick={dupSlide}>Duplicar</button>
              <button className="btn ghost small" onClick={() => shiftSlide(-1)}>◀</button>
              <button className="btn ghost small" onClick={() => shiftSlide(1)}>▶</button>
              <button className="btn ghost small" onClick={delSlide}>Eliminar</button>
            </div>
          </>
        )}
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h2>Fondo</h2>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className={chip(slide.bg.kind === 'color')} onClick={() => patchBg({ kind: 'color' })}>Color</button>
          <button className={chip(slide.bg.kind === 'grad')} onClick={() => patchBg({ kind: 'grad' })}>Degradado</button>
          <button className={chip(slide.bg.kind === 'img')} onClick={() => patchBg({ kind: 'img' })}>Mi foto</button>
        </div>
        {slide.bg.kind !== 'img' && (
          <>
            <div className="actions" style={{ flexWrap: 'wrap', marginTop: 10 }}>
              {SWATCHES.map((c) => (
                <button key={c} aria-label={`Color ${c}`} onClick={() => patchBg({ color: c })} style={{ width: 44, height: 44, borderRadius: 999, background: c, border: slide.bg.color === c ? '3px solid #111' : '1.5px solid #cfc8b8' }} />
              ))}
              <input type="color" value={slide.bg.color} onChange={(e) => patchBg({ color: e.target.value })} style={{ width: 52, height: 44 }} />
            </div>
            {slide.bg.kind === 'grad' && (
              <label>
                Color de abajo
                <input type="color" value={slide.bg.color2} onChange={(e) => patchBg({ color2: e.target.value })} style={{ width: '100%', height: 44 }} />
              </label>
            )}
          </>
        )}
        {slide.bg.kind === 'img' && (
          <>
            {!slide.bg.fileId && <p className="muted">Sube una foto abajo en «Mis fotos» y toca «De fondo».</p>}
            <label>Zoom<input type="range" min={1} max={3} step={0.05} value={slide.bg.zoom} onChange={(e) => patchBg({ zoom: Number(e.target.value) })} /></label>
            <label>Izquierda ↔ derecha<input type="range" min={-50} max={50} step={1} value={slide.bg.ox} onChange={(e) => patchBg({ ox: Number(e.target.value) })} /></label>
            <label>Arriba ↔ abajo<input type="range" min={-50} max={50} step={1} value={slide.bg.oy} onChange={(e) => patchBg({ oy: Number(e.target.value) })} /></label>
          </>
        )}
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h2>Capas</h2>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn dark small" onClick={() => addLayer(newText())}>+ Texto</button>
        </div>
        {slide.layers.length === 0 && <p className="muted">Aún no hay nada. Agrega un texto o toca una foto de «Mis fotos».</p>}
        {[...slide.layers].reverse().map((l) => (
          <div key={l.id} className="row" style={{ cursor: 'pointer', borderColor: l.id === selId ? '#111' : undefined }} onClick={() => setSelId(l.id)}>
            <b>{l.type === 'text' ? `Texto: ${l.text.slice(0, 22)}` : l.cut ? 'Foto recortada' : 'Foto'}</b>
            {l.type === 'text' && l.behind && <small>detrás de mí</small>}
          </div>
        ))}
        <p className="muted">Arriba de la lista = delante en el diseño.</p>
      </div>

      {sel && (
        <div className="card" style={{ padding: 14 }}>
          <h2>{sel.type === 'text' ? 'Texto seleccionado' : 'Foto seleccionada'}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button className="btn ghost small" onClick={() => moveLayer(sel.id, 1)}>Subir capa</button>
            <button className="btn ghost small" onClick={() => moveLayer(sel.id, -1)}>Bajar capa</button>
            <button className="btn ghost small" onClick={() => dupLayer(sel)}>Duplicar</button>
            <button className="btn ghost small" onClick={() => removeLayer(sel.id)}>Quitar</button>
          </div>
          <label>Giro<input type="range" min={-90} max={90} step={1} value={sel.rot} onChange={(e) => patchLayer(sel.id, { rot: Number(e.target.value) })} /></label>

          {sel.type === 'text' && (
            <>
              <label>
                Texto
                <textarea rows={3} value={sel.text} onChange={(e) => patchLayer(sel.id, { text: e.target.value })} />
              </label>
              <label>
                Letra
                <select value={sel.font} onChange={(e) => patchLayer(sel.id, { font: e.target.value })}>
                  {fontOptions.map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                Subir mi letra
                <input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void addFont(f); e.target.value = ''; }} />
              </label>
              <label>Tamaño<input type="range" min={2} max={40} step={0.5} value={sel.size} onChange={(e) => patchLayer(sel.id, { size: Number(e.target.value) })} /></label>
              <label>Color<input type="color" value={sel.color} onChange={(e) => patchLayer(sel.id, { color: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className={chip(sel.upper)} onClick={() => patchLayer(sel.id, { upper: !sel.upper })}>MAYÚSCULAS</button>
                <button className={chip(sel.outline)} onClick={() => patchLayer(sel.id, { outline: !sel.outline })}>Contorno</button>
                <button className={chip(sel.shadow)} onClick={() => patchLayer(sel.id, { shadow: !sel.shadow })}>Sombra</button>
              </div>
              <label>
                Fondo del texto
                <select value={sel.bg} onChange={(e) => patchLayer(sel.id, { bg: e.target.value as TextL['bg'] })}>
                  <option value="none">Sin fondo</option>
                  <option value="pill">Burbuja</option>
                  <option value="box">Caja recta</option>
                </select>
              </label>
              {sel.bg !== 'none' && (
                <label>Color del fondo<input type="color" value={sel.bgColor} onChange={(e) => patchLayer(sel.id, { bgColor: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
              )}
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  className={chip(sel.behind)}
                  onClick={() => {
                    if (!hasCut && !sel.behind) return toast('Primero toca una foto tuya y usa «Texto detrás de mí».');
                    patchLayer(sel.id, { behind: !sel.behind });
                  }}
                >
                  {sel.behind ? 'Detrás de mí: sí' : 'Detrás de mí: no'}
                </button>
              </div>
            </>
          )}

          {sel.type === 'img' && (
            <>
              <label>Tamaño<input type="range" min={5} max={250} step={1} value={sel.w} onChange={(e) => patchLayer(sel.id, { w: Number(e.target.value) })} /></label>
              <label>Transparencia<input type="range" min={0.1} max={1} step={0.05} value={sel.opacity} onChange={(e) => patchLayer(sel.id, { opacity: Number(e.target.value) })} /></label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn ghost small" onClick={() => patchLayer(sel.id, { w: fitW(sel.fileId, 'cover'), x: 50, y: 50 })}>Llenar el cuadro</button>
                <button className="btn ghost small" onClick={() => patchLayer(sel.id, { w: fitW(sel.fileId, 'contain'), x: 50, y: 50 })}>Que quepa entera</button>
                <button className={chip(sel.flip)} onClick={() => patchLayer(sel.id, { flip: !sel.flip })}>Voltear</button>
                <button className="btn ghost small" onClick={() => patchSlide((s) => ({ ...s, bg: { ...s.bg, kind: 'img', fileId: sel.origId } }))}>Usar de fondo</button>
              </div>
              <h2 style={{ marginTop: 14 }}>Texto detrás de ti / quitar fondo</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn pink small" disabled={!!busy} onClick={() => void removePerson(sel, true)}>Texto detrás de mí</button>
                <button className="btn ghost small" disabled={!!busy} onClick={() => void removePerson(sel, false)}>Quitar fondo (persona)</button>
              </div>
              <p className="muted">«Texto detrás de mí» recorta tu figura y deja un texto entre tú y el fondo. Detecta personas; para un producto sobre fondo liso usa lo de abajo.</p>
              <label>Fuerza para fondo liso: {tol}<input type="range" min={5} max={100} step={1} value={tol} onChange={(e) => setTol(Number(e.target.value))} /></label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn ghost small" disabled={!!busy} onClick={() => void removeFlat(sel)}>Quitar fondo liso</button>
                {sel.fileId !== sel.origId && (
                  <button className="btn ghost small" onClick={() => patchLayer(sel.id, { fileId: sel.origId, cut: false })}>Restaurar original</button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="card" style={{ padding: 14 }}>
        <h2>Mis fotos y elementos</h2>
        <label className="btn pink small" style={{ cursor: 'pointer' }}>
          Subir fotos
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { void uploadImgs(e.target.files); e.target.value = ''; }} />
        </label>
        <p className="muted">Fotos, fondos, stickers o logos (PNG con transparencia también). Se guardan en este dispositivo.</p>
        {files.length === 0 && <p className="muted">Todavía no has subido nada.</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 10 }}>
          {files.map((f) => (
            <div key={f.id} style={{ border: '1px solid #ddd6c6', borderRadius: 14, padding: 6, background: 'repeating-conic-gradient(#eee 0% 25%, #fff 0% 50%) 50% / 16px 16px' }}>
              {thumbs[f.id] && <img src={thumbs[f.id]} alt={f.name} style={{ width: '100%', aspectRatio: '1', objectFit: 'contain', borderRadius: 8 }} />}
              <div style={{ display: 'grid', gap: 4, marginTop: 4 }}>
                <button className="btn dark small" style={{ minHeight: 36, padding: '0 8px' }} onClick={() => void addPhoto(f.id)}>Agregar</button>
                <button className="btn ghost small" style={{ minHeight: 36, padding: '0 8px' }} onClick={() => patchBg({ kind: 'img', fileId: f.id })}>De fondo</button>
                <button className="btn ghost small" style={{ minHeight: 36, padding: '0 8px' }} onClick={() => void removeFile(f.id)}>Borrar</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DesignStudio() {
  const [mode, setMode] = useState<'cover' | 'carousel'>('cover');
  return (
    <div>
      <h1 className="h1">Portadas y carruseles</h1>
      <p className="lead">Diseña la portada de tus videos y los carruseles de Instagram con tus fotos, tus letras y texto detrás de ti.</p>
      <div className="actions" style={{ marginBottom: 14 }}>
        <button className={mode === 'cover' ? 'btn dark small' : 'btn ghost small'} onClick={() => setMode('cover')}>Cover Studio</button>
        <button className={mode === 'carousel' ? 'btn dark small' : 'btn ghost small'} onClick={() => setMode('carousel')}>Carrusel Studio</button>
      </div>
      <Editor key={mode} mode={mode} />
    </div>
  );
}

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../lib/toast';
import { CUSTOM_FONTS, FONT_LABELS, fontOf, registerCustomFont } from '../lib/substyle';
import { cutoutFlat, cutoutPerson } from '../lib/segment';
import { deleteFile, getFile, listFiles, putFile, uid, type StoredFile } from '../lib/mediastore';
import {
  SIZES, applyBrand, autoFit, boundsOf, brandFromText, brandText, exportPngs, fitPhoto, refitSlide, loadBrand, loadDoc, makeImgCache, newSlide, order, peekOpen,
  renderSlide, saveBrand, saveDoc, slideImgIds, swatchesFor, takeOpen, LOOKS, withLook, type Look,
  type Bg, type Brand, type DesignMode, type Doc, type GetImg, type ImgL, type Layer, type SizeKey, type Slide, type TextL
} from '../lib/design';
import { carouselFromScript } from '../lib/repurpose';

type Patch = Partial<Omit<TextL, 'type'> & Omit<ImgL, 'type'>>;
const PREVIEW = 0.5;
const newText = (text = 'Tu título aquí', b: Brand = loadBrand()): TextL => brandText(b, 'title', text, { size: 10 });
const newImg = (fileId: string, cut = false): ImgL => ({ id: uid(), type: 'img', fileId, origId: fileId, x: 50, y: 50, w: 80, rot: 0, opacity: 1, flip: false, cut });

function Editor({ mode }: { mode: DesignMode }) {
  const toast = useToast();
  const [doc, setDoc] = useState<Doc>(() => {
    const queued = takeOpen(mode);
    if (queued && Array.isArray(queued.slides) && queued.slides.length) {
      const prev = loadDoc(mode);
      try {
        sessionStorage.setItem(`dc_design_prev_${mode}`, JSON.stringify(prev));
      } catch {
        /* ignorar */
      }
      return { ...queued, cur: 0 };
    }
    return loadDoc(mode);
  });
  const [selId, setSelId] = useState<string | null>(null);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState('');
  const [tol, setTol] = useState(40);
  const [exporting, setExporting] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const cache = useMemo(() => makeImgCache(), []);
  const [brand, setBrandState] = useState<Brand>(() => loadBrand());
  const setBrand = (b: Brand) => {
    setBrandState(b);
    saveBrand(b);
  };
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

  const loadImg = (id: string) => cache.load(id);
  const getImg: GetImg = cache.get;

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
    void Promise.all(slideImgIds(slide).map(loadImg)).then(() => setTick((n) => n + 1));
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
  async function addPhoto(fileId: string) {
    const im = await loadImg(fileId);
    const l = newImg(fileId);
    const first = !slide.layers.some((x) => x.type === 'img');
    patchSlide((s) => {
      const next = { ...s, layers: [...s.layers, l] };
      if (first) return fitPhoto(next, l, W, H, 'auto', getImg);
      const whole = im ? Math.min(100, (100 * im.naturalWidth * H) / (im.naturalHeight * W)) : 70;
      return { ...s, layers: [...s.layers, { ...l, w: Math.min(70, whole) }] };
    });
    setSelId(l.id);
  }
  const fitTo = (l: ImgL, fit: 'cover' | 'whole') => patchSlide((s) => fitPhoto(s, l, W, H, fit, getImg));
  /** Cambia el tamaño y reajusta las fotos de todas las diapositivas. */
  async function changeSize(k: SizeKey) {
    if (k === docRef.current.size) return;
    await Promise.all(docRef.current.slides.flatMap(slideImgIds).map(loadImg));
    patchDoc((d) => ({ ...d, size: k, slides: d.slides.map((s) => refitSlide(s, d.size, k, getImg)) }));
  }
  /** Quita el relleno desenfocado si ya no hace falta. */
  const dropFill = (s: Slide): Slide => (s.bg.kind === 'img' && s.bg.fit === 'blur' ? { ...s, bg: { ...s.bg, kind: 'color', fileId: '', fit: 'cover' } } : s);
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
    patchSlide((s) => {
      const next = { ...s, layers: s.layers.filter((l) => l.id !== id) };
      return next.layers.some((l) => l.type === 'img' && l.origId === s.bg.fileId) ? next : dropFill(next);
    });
    setSelId(null);
  }
  function dupLayer(l: Layer) {
    addLayer({ ...l, id: uid(), x: Math.min(95, l.x + 4), y: Math.min(95, l.y + 4) } as Layer);
  }

  // Slides
  function addSlide() {
    if (doc.slides.length >= 10) return toast('Instagram permite hasta 10 diapositivas.');
    patchDoc((d) => ({ ...d, slides: [...d.slides, { ...newSlide(brand), bg: slide.bg.kind === 'img' ? newSlide(brand).bg : { ...slide.bg } }], cur: d.slides.length }), true);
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
    cache.forget(id);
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
        patchSlide((s) => dropFill({ ...s, layers: s.layers.map((x) => (x.id === l.id ? ({ ...x, fileId: f.id, cut: true } as Layer) : x)) }));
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
      patchSlide((s) => dropFill({ ...s, layers: s.layers.map((x) => (x.id === l.id ? ({ ...x, fileId: f.id, cut: false } as Layer) : x)) }));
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
      else patchLayer(l.id, { w: Math.min(300, Math.max(5, d.s0 * k)), fit: undefined }, false);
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
  async function exportSlides(list: Slide[]) {
    setExporting(true);
    try {
      const r = await exportPngs(list, doc.size, mode === 'cover' ? 'portada' : 'carrusel', cache);
      if (r === 'downloaded') toast('Descargando las imágenes.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo exportar.');
    }
    setExporting(false);
  }

  // Mi estilo
  function applyMine() {
    snap(true);
    setDoc((d) => applyBrand(d, brand));
    toast('Tu estilo quedó aplicado en todo el diseño.');
  }
  function takeStyle() {
    if (!sel || sel.type !== 'text') return toast('Toca primero un texto que te guste.');
    setBrand(brandFromText(brand, sel, slide));
    toast('Guardé ese estilo como el tuyo. Los diseños nuevos salen así.');
  }
  // Guion del carrusel
  const fullScript = doc.script ?? '';
  function buildFromScript() {
    const d = carouselFromScript(fullScript, brand, doc.size);
    if (!d) return toast('Escribe el guion primero: un bloque por diapositiva, separados por una línea en blanco.');
    if (d.slides.length > 10) d.slides = [...d.slides.slice(0, 9), d.slides[d.slides.length - 1]];
    snap(true);
    setDoc({ ...d, script: fullScript });
    setSelId(null);
    toast(`Listo: ${d.slides.length} diapositivas con tu estilo. Cada una lleva su parte del guion.`);
  }
  async function copyScript() {
    const t = doc.slides.map((s, i) => `${i + 1}. ${(s.script ?? '').trim() || '(sin guion)'}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(t);
      toast('Guion copiado.');
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }
  function restorePrev() {
    try {
      const raw = sessionStorage.getItem(`dc_design_prev_${mode}`);
      if (!raw) return;
      snap(true);
      setDoc(JSON.parse(raw) as Doc);
      sessionStorage.removeItem(`dc_design_prev_${mode}`);
      setSelId(null);
      toast('Volviste a tu diseño anterior.');
    } catch {
      /* ignorar */
    }
  }
  const hasPrev = (() => {
    try {
      return Boolean(sessionStorage.getItem(`dc_design_prev_${mode}`));
    } catch {
      return false;
    }
  })();

  const fontOptions = useMemo(
    () => [...Object.entries(FONT_LABELS), ...Object.entries(CUSTOM_FONTS).map(([k, v]) => [k, `Mía: ${v.label}`] as [string, string])],
    [tick] // eslint-disable-line react-hooks/exhaustive-deps
  );
  // foto que controlan los botones de ajuste: la seleccionada o la primera
  const mainPhoto = (sel?.type === 'img' ? sel : slide.layers.find((l) => l.type === 'img')) as ImgL | undefined;
  const mainImg = mainPhoto && getImg(mainPhoto.fileId);
  const fitNow = mainImg && mainPhoto.fit === 'auto' ? autoFit(mainImg, W, H) : mainPhoto?.fit;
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
        {mainPhoto && (
          <div className="actions" style={{ flexWrap: 'wrap', marginTop: 10 }}>
            <button className={chip(fitNow === 'whole')} onClick={() => fitTo(mainPhoto, 'whole')}>Foto completa</button>
            <button className={chip(fitNow === 'cover')} onClick={() => fitTo(mainPhoto, 'cover')}>Llenar el cuadro</button>
          </div>
        )}
        <p className="muted">Toca un elemento y arrástralo. Con dos dedos lo haces más grande o más pequeño.</p>
        <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
          <button className="btn dark small" onClick={() => addLayer(newText('', brand))}>+ Texto</button>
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
            <button key={k} className={chip(doc.size === k)} onClick={() => void changeSize(k)}>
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

      {mode === 'carousel' && (
        <div className="card" style={{ padding: 14 }}>
          <h2>Guion del carrusel</h2>
          <label>
            Guion de la diapositiva {doc.cur + 1}
            <textarea
              rows={3}
              placeholder="Lo que explicas o dices en esta diapositiva. No sale en la imagen."
              value={slide.script ?? ''}
              onChange={(e) => patchSlide((s) => ({ ...s, script: e.target.value }))}
              style={{ width: '100%', fontSize: 16 }}
            />
          </label>
          <label>
            Guion completo
            <textarea
              rows={7}
              placeholder={'Gancho de la portada\n\nPunto 1\n\nPunto 2\n\nPunto 3\n\nCierre (CTA)'}
              value={fullScript}
              onChange={(e) => patchDoc((d) => ({ ...d, script: e.target.value }))}
              style={{ width: '100%', fontSize: 16 }}
            />
          </label>
          <p className="muted">Un bloque por diapositiva, separados por una línea en blanco. El primero es la portada y el último el cierre. Máximo 10.</p>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button className="btn pink small" onClick={buildFromScript}>Crear diapositivas con mi estilo</button>
            <button className="btn ghost small" onClick={() => void copyScript()}>Copiar guion</button>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 14 }}>
        <h2>Mi estilo</h2>
        <p className="muted" style={{ marginTop: 0 }}>Todo lo nuevo sale con estas letras y colores. Se guarda en este dispositivo.</p>
        <p className="muted">Estilos de tus referencias</p>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {(Object.keys(LOOKS) as Look[]).map((k) => (
            <button key={k} className={chip(brand.look === k)} title={LOOKS[k].note} onClick={() => setBrand(withLook(brand, k))}>
              {LOOKS[k].label}
            </button>
          ))}
        </div>
        <p className="muted">{LOOKS[brand.look].note}. Toca «Aplicar mi estilo a todo» para cambiar el diseño abierto.</p>
        <label>
          Letra a mano (acentos)
          <select value={brand.script} onChange={(e) => setBrand({ ...brand, script: e.target.value })}>
            {fontOptions.map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn pink small" onClick={applyMine}>Aplicar mi estilo a todo</button>
          {sel && sel.type === 'text' && <button className="btn dark small" onClick={takeStyle}>Usar este texto como mi estilo</button>}
          {hasPrev && <button className="btn ghost small" onClick={restorePrev}>Volver a mi diseño anterior</button>}
        </div>
        <label>
          Letra de títulos
          <select value={brand.titleFont} onChange={(e) => setBrand({ ...brand, titleFont: e.target.value })}>
            {fontOptions.map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Letra de textos
          <select value={brand.bodyFont} onChange={(e) => setBrand({ ...brand, bodyFont: e.target.value })}>
            {fontOptions.map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <label>Fondo<input type="color" value={brand.bg} onChange={(e) => setBrand({ ...brand, bg: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
          <label>Segundo color<input type="color" value={brand.bg2} onChange={(e) => setBrand({ ...brand, bg2: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
          <label>Texto<input type="color" value={brand.ink} onChange={(e) => setBrand({ ...brand, ink: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
          <label>Acento<input type="color" value={brand.accent} onChange={(e) => setBrand({ ...brand, accent: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
          <label>Estrellitas<input type="color" value={brand.star} onChange={(e) => setBrand({ ...brand, star: e.target.value })} style={{ width: '100%', height: 44 }} /></label>
        </div>
        <label>
          Fondo de los títulos
          <select value={brand.textBg} onChange={(e) => setBrand({ ...brand, textBg: e.target.value as Brand['textBg'] })}>
            <option value="none">Sin fondo</option>
            <option value="pill">Burbuja</option>
            <option value="box">Caja recta</option>
          </select>
        </label>
        <label>
          Tu usuario
          <input value={brand.handle} onChange={(e) => setBrand({ ...brand, handle: e.target.value })} style={{ fontSize: 16 }} />
        </label>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className={chip(brand.upper)} onClick={() => setBrand({ ...brand, upper: !brand.upper })}>Títulos en MAYÚSCULAS</button>
        </div>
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
              {swatchesFor(brand).map((c) => (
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
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={chip(slide.bg.fit === 'whole')} onClick={() => patchBg({ fit: 'whole', zoom: 1, ox: 0, oy: 0 })}>Foto completa</button>
              <button className={chip(!slide.bg.fit || slide.bg.fit === 'cover')} onClick={() => patchBg({ fit: 'cover', zoom: 1, ox: 0, oy: 0 })}>Llenar el cuadro</button>
              <button className={chip(slide.bg.fit === 'blur')} onClick={() => patchBg({ fit: 'blur' })}>Desenfocada</button>
            </div>
            <label>Zoom<input type="range" min={1} max={3} step={0.05} value={slide.bg.zoom} onChange={(e) => patchBg({ zoom: Number(e.target.value) })} /></label>
            <label>Izquierda ↔ derecha<input type="range" min={-50} max={50} step={1} value={slide.bg.ox} onChange={(e) => patchBg({ ox: Number(e.target.value) })} /></label>
            <label>Arriba ↔ abajo<input type="range" min={-50} max={50} step={1} value={slide.bg.oy} onChange={(e) => patchBg({ oy: Number(e.target.value) })} /></label>
          </>
        )}
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h2>Capas</h2>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn dark small" onClick={() => addLayer(newText('Tu título aquí', brand))}>+ Texto</button>
          <button className="btn ghost small" onClick={() => addLayer(brandText(brand, 'label', brand.look === 'pop' ? '[ tu etiqueta ]' : 'tu etiqueta', { y: 60 }))}>+ Etiqueta</button>
          <button className="btn ghost small" onClick={() => addLayer(brandText(brand, 'deco', brand.look === 'butter' ? '✦' : '★', { x: 80, y: 20 }))}>+ Estrellita</button>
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
                  <option value="card">Tarjeta (nota)</option>
                </select>
              </label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className={chip(sel.align !== 'left')} onClick={() => patchLayer(sel.id, { align: 'center' })}>Centrado</button>
                <button className={chip(sel.align === 'left')} onClick={() => patchLayer(sel.id, { align: 'left' })}>A la izquierda</button>
              </div>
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
              <label>Tamaño<input type="range" min={5} max={250} step={1} value={sel.w} onChange={(e) => patchLayer(sel.id, { w: Number(e.target.value), fit: undefined })} /></label>
              <label>Transparencia<input type="range" min={0.1} max={1} step={0.05} value={sel.opacity} onChange={(e) => patchLayer(sel.id, { opacity: Number(e.target.value) })} /></label>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className={chip(sel.flip)} onClick={() => patchLayer(sel.id, { flip: !sel.flip })}>Voltear</button>
                <button className={chip(sel.frame === 'polaroid')} onClick={() => patchLayer(sel.id, { frame: sel.frame === 'polaroid' ? 'none' : 'polaroid' })}>Marco polaroid</button>
                <button className="btn ghost small" onClick={() => patchSlide((s) => ({ ...s, bg: { ...s.bg, kind: 'img', fileId: sel.origId, fit: 'cover' } }))}>Usar de fondo</button>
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
                <button className="btn ghost small" style={{ minHeight: 36, padding: '0 8px' }} onClick={() => patchBg({ kind: 'img', fileId: f.id, fit: 'cover' })}>De fondo</button>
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
  const [mode, setMode] = useState<DesignMode>(() => peekOpen()?.mode ?? 'cover');
  return (
    <div>
      <h1 className="h1">Portadas y carruseles</h1>
      <p className="lead">Portadas y carruseles con tu estilo, tus fotos y texto detrás de ti. Para sacar 6 piezas de un video usa <Link to="/centro/reutilizar" style={{ textDecoration: 'underline' }}>1 video → 6 piezas</Link>.</p>
      <div className="actions" style={{ marginBottom: 14 }}>
        <button className={mode === 'cover' ? 'btn dark small' : 'btn ghost small'} onClick={() => setMode('cover')}>Cover Studio</button>
        <button className={mode === 'carousel' ? 'btn dark small' : 'btn ghost small'} onClick={() => setMode('carousel')}>Carrusel Studio</button>
      </div>
      <Editor key={mode} mode={mode} />
    </div>
  );
}

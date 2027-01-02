import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { TypeTag } from '../components/TypeTag';
import { useToast } from '../lib/toast';
import { HOUSE, LOOKS, exportPngs, loadBrand, saveBrand, withLook, type Look, makeImgCache, queueOpen, shareFiles, swapPhoto, type DesignMode, type Doc, type ImgCache } from '../lib/design';
import { grabFrames, type Pieces, type Source } from '../lib/repurpose';
import { fetchFile, fitImage } from '../lib/cloudfiles';
import { putFile } from '../lib/mediastore';
import { connectDrive, driveConnected } from '../lib/drive';
import { brandSet, isPub } from '../lib/brandphotos';
import { BgPicker } from '../components/BgPicker';
import { ProductShots } from '../components/ProductShots';
import { CarouselStudio, SlideView, VersionRow, type Version } from '../components/CarouselStudio';
import { preloadFonts } from '../lib/substyle';
import { ReelPlan } from '../components/ReelPlan';
import type { Scene, Who } from '../lib/reel';
import { MANO, dropWeek, savePart, weekEdits } from '../lib/bundle';
import { maneraAuto } from '../lib/manera';
import { bestLook } from '../lib/estudio';
import { PieceTexts } from '../components/PieceTexts';
import { PostList, Verdict } from '../components/PostList';
import { askChange, dayOf, dropAsk, openAsks, postDates, type Ask, type Dates } from '../lib/postreq';
import { addPhotos, withShot, coversIn, carLook, carouselIn, syncArt, backsOf, weekDoc, brandOfPack, early, renderClips, setPic, setWho, buildMine, changePack, finishPack, listPacks, makePacks, readCta, readPack, settle, sourceOf, writeSaid, type PackRow, type Part } from '../lib/paquete';

type Script = { id: string; title: string; hook: string | null; body: string; cta: string | null };
type Draft = { id: string; title: string; topic: string | null; script: string; caption: string | null; sources: string | null; week: string };
type Saved = { car?: Look; src: Source; frames: string[]; pieces: Pieces | null };
const KEY = 'dc_repurpose_v1';
/** Las plantillas de cada carrusel: primero la de su marca y las dos que ella guardó como suyas. */
const CARS: Look[] = [...new Set<Look>([HOUSE, 'limpio'])].concat([ 'truck', 'recortes', 'cursiva', 'pantalla', 'marcador', 'degradado', 'guia', 'editorial', 'pop']);

function loadSaved(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Saved;
  } catch {
    /* sin almacenamiento */
  }
  return { src: { title: '', hook: '', body: '', cta: '' }, frames: [], pieces: null };
}

export function Repurpose() {
  const toast = useToast();
  const nav = useNavigate();
  const cache = useMemo(() => makeImgCache(), []);
  const [params, setParams] = useSearchParams();
  const packId = params.get('p') ?? '';
  const init = useMemo(() => (packId ? { src: { title: '', hook: '', body: '', cta: '' }, frames: [], pieces: null } : loadSaved()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [rows, setRows] = useState<PackRow[] | null>(null);
  const [rowErr, setRowErr] = useState('');
  const [said, setSaid] = useState<Record<string, string>>({});
  // `mine`: el paquete que está cargado en pantalla. `calm`: lo que se acaba de leer no se vuelve a guardar.
  const [mine, setMine] = useState('');
  const calm = useRef<Pieces | null>(null);
  const loadRows = useCallback(() => listPacks().then((x) => { setRows(x); setRowErr(''); }).catch(() => setRowErr('No pude ver tus paquetes. Revisa tu conexión.')), []);
  useEffect(() => {
    const go = () => void loadRows();
    go();
    window.addEventListener('dc:paquetes', go);
    return () => window.removeEventListener('dc:paquetes', go);
  }, [loadRows]);
  const row = rows?.find((x) => x.id === packId);
  const [asks, setAsks] = useState<Ask[]>([]);
  const [dates, setDates] = useState<Dates>(new Map());
  const loadAsks = useCallback(() => openAsks().then(setAsks).catch(() => undefined), []);
  useEffect(() => {
    void loadAsks();
    void postDates().then(setDates).catch(() => undefined);
  }, [loadAsks]);
  // Portada, reel, historias y textos: guardados aparte para que aquí solo se vea el post y el carrusel.
  const [more, setMore] = useState(params.get('v') === 'todo');
  useEffect(() => setMore(params.get('v') === 'todo'), [packId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Abre el paquete: sus textos, fotos y piezas llenan esta misma pantalla.
  useEffect(() => {
    let on = true;
    if (!packId) {
      if (mine) {
        const old = loadSaved();
        setMine('');
        setScenes([]);
        setBrandState(loadBrand());
        setSrc(old.src);
        setFrames(old.frames);
        setPieces(old.pieces);
        setCar(old.car);
      }
      return undefined;
    }
    // Si las fotos del video llegan mientras lo miras, se vuelve a leer.
    if ((mine === packId && !(row?.photos && !frames.length)) || row?.state !== 'listo') return undefined;
    void settle().then(() => readPack(packId)).then((p) => {
      if (!on || !p) return;
      calm.current = p.pieces;
      setSrc(p.src);
      setBrandState(brandOfPack(p));
      setScenes(p.scenes ?? []);
      setFrames(p.frames);
      setPieces(p.pieces);
      setCar(p.car);
      setMine(p.id);
      if (!p.opened) void changePack(p.id, (x) => ({ ...x, opened: true })).catch(() => undefined);
    });
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packId, row?.state, row?.photos]);
  const inPack = Boolean(packId && mine === packId);
  const [src, setSrc] = useState<Source>(init.src);
  const [frames, setFrames] = useState<string[]>(init.frames);
  const [frameUrls, setFrameUrls] = useState<string[]>([]);
  const [pieces, setPieces] = useState<Pieces | null>(init.pieces);
  // El estilo del carrusel de este post; sin elegir, el que va con su tema.
  const [car, setCar] = useState<Look | undefined>((init as Saved).car);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [brand, setBrandState] = useState(loadBrand);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [film, setFilm] = useState('');
  const [films, setFilms] = useState<File[]>([]);
  const stopFilm = useRef(false);
  useEffect(() => () => { stopFilm.current = true; }, []);
  const [bgOf, setBgOf] = useState<Part | ''>('');
  const formBox = useRef<HTMLDetailsElement>(null);
  const upBox = useRef<HTMLInputElement>(null);
  /** Lo que editaste a mano no se pierde sin preguntar. */
  const okToRebuild = () => !pieces || ![pieces.reel, pieces.post, pieces.carousel, pieces.stories].some((d) => d.touched) || window.confirm('Ya editaste estos posts a mano. Si los creas otra vez, se pierden esos cambios. ¿Crear de nuevo?');
  function pickLook(k: Look) {
    const b = withLook(brand, k);
    if (packId) {
      // El estilo es de este post: los demás no cambian.
      if (!okToRebuild()) return;
      setCar(k);
      setBrandState(b);
      setPieces((p) => ({ ...buildMine(src, b, frames, 'es', false, true, k), clips: p?.clips, texts: p?.texts, ...(p ? { captions: p.captions } : {}) }));
      void changePack(packId, (x) => ({ ...x, look: k, car: k })).catch(() => undefined);
      return;
    }
    setBrandState(b);
    saveBrand(b);
    if (pieces && okToRebuild()) {
      setCar(k);
      setPieces(buildMine(src, b, frames, 'es', false, true, k));
    }
  }
  // Stickers y manera guardados en otro dispositivo: al llegar, los carruseles se vuelven a armar.
  const [kit, setKit] = useState(0);
  // Los que ya cambiaste en el editor se muestran como los dejaste.
  const [week, setWeek] = useState<Record<string, Doc>>({});
  useEffect(() => {
    void Promise.all([syncArt(), preloadFonts()]).then(() => setKit((n) => n + 1));
  }, []);
  const [weekCar, setWeekCar] = useState<Record<string, Look>>({});
  const weekLook = (d: Draft): Look | undefined => weekCar[d.id] ?? (maneraAuto('carousel') ? undefined : bestLook(d.script.split(/\n\s*\n/)[0], d.script));
  const draftDocs = useMemo(() => drafts.map((d) => week[d.id] ?? weekDoc(d.script, brand, [], undefined, weekLook(d))), [drafts, brand, kit, week, weekCar]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void supabase
      .from('carousel_drafts')
      .select('id,title,topic,script,caption,sources,week')
      .eq('status', 'new')
      .order('week', { ascending: false })
      .order('created_at')
      .then(({ data, error }) => {
        if (error) toast(`No pude cargar los carruseles de la semana: ${error.message}`);
        else {
          const ds = (data ?? []) as Draft[];
          setDrafts(ds);
          if (ds.length) void weekEdits(ds.map((x) => x.id)).then(setWeek).catch(() => undefined);
        }
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [openWeek, setOpenWeek] = useState('');
  const weekVersions = (d: Draft): Version[] => CARS.flatMap((k) => { const x = weekDoc(d.script, brand, [], undefined, k); return x ? [{ key: k, doc: x }] : []; });
  function pickWeek(d: Draft, v: Version) {
    if (v.key === 'manera') return;
    if (week[d.id]?.touched && !window.confirm('Ya editaste este carrusel a mano. Si cambias de versión, se pierden esos cambios. ¿Cambiar?')) return;
    const look = v.key;
    setWeekCar((x) => ({ ...x, [d.id]: look }));
    setWeek((x) => ({ ...x, [d.id]: { ...v.doc, touched: false } }));
    // Queda guardado como el carrusel de ese tema en todos tus dispositivos.
    void savePart(`semana:${d.id}`, 'carousel', v.doc, false).catch(() => toast('No pude guardar el cambio. Revisa tu conexión.', 'error'));
  }
  // Las versiones del carrusel que está abierto: el mismo texto en cada estilo.
  const versions = useMemo<Version[]>(() => {
    if (!pieces || brandSet(src.title).length) return [];
    const looks = [...new Set<Look>([...CARS, brand.look])];
    return looks.map((k) => ({ key: k, doc: carouselIn(src, brand, k, frames) }));
  }, [src, brand, frames, kit, Boolean(pieces)]); // eslint-disable-line react-hooks/exhaustive-deps
  function pickVersion(v: Version) {
    if (!pieces || v.key === 'manera') return;
    if (pieces.carousel.touched && !window.confirm('Ya editaste este carrusel a mano. Si cambias de versión, se pierden esos cambios. ¿Cambiar?')) return;
    const look = v.key;
    const next = { ...pieces, carousel: v.doc };
    setCar(look);
    if (inPack) {
      // Elegir un estilo no cuenta como edición a mano: si cambia el guion, se sigue armando solo.
      calm.current = next;
      void changePack(packId, (x) => ({ ...x, car: look, pieces: { ...x.pieces, carousel: v.doc } })).catch(() => toast('No pude guardar el cambio. Revisa tu conexión.', 'error'));
    }
    setPieces(next);
  }

  // La portada y el post en varios estilos; cada versión enseña otra de tus fotos.
  const covers = useMemo(() => {
    if (!pieces || brandSet(src.title).length) return [];
    const own = frames.length ? frames : backsOf(src, []);
    const looks = [...new Set<Look>([...CARS, brand.look])];
    return looks.map((k, i) => ({ key: k, ...coversIn(src, brand, k, own.map((_, j) => own[(i + j) % own.length])) }));
  }, [src, brand, frames, kit, Boolean(pieces)]); // eslint-disable-line react-hooks/exhaustive-deps
  function pickCover(part: 'reel' | 'post', v: Version) {
    if (!pieces || v.key === 'manera') return;
    const was = pieces[part];
    if (was.touched && !was.ver && !window.confirm('Ya editaste esta imagen a mano. Si cambias de versión, se pierden esos cambios. ¿Cambiar?')) return;
    setPieces({ ...pieces, [part]: { ...v.doc, touched: true, ver: v.key } });
  }
  const coverRow = (part: 'reel' | 'post', name: string) => pieces && covers.length > 1 && <VersionRow name={name} versions={covers.map((c) => ({ key: c.key, doc: c[part] }))} now={pieces[part].ver ?? (pieces[part].touched || (part === 'reel' && maneraAuto('cover')) ? '' : (part === 'post' && src.side?.look) || brand.look)} cache={cache} busy={!!busy} onVersion={(v) => pickCover(part, v)} />;

  async function closeDraft(d: Draft, status: 'done' | 'discarded') {
    const { error } = await supabase.from('carousel_drafts').update({ status, updated_at: new Date().toISOString() }).eq('id', d.id);
    if (error) return toast(error.message);
    setDrafts((x) => x.filter((y) => y.id !== d.id));
    void dropWeek(d.id).catch(() => undefined);
    toast(status === 'done' ? 'Marcado como hecho.' : 'Descartado.');
  }
  function openDraft(d: Draft, doc: Doc) {
    queueOpen('carousel', { ...doc, script: doc.script ?? d.script, from: { pack: `semana:${d.id}`, part: 'carousel' } });
    nav('/centro/portadas');
  }

  useEffect(() => {
    void supabase
      .from('scripts')
      .select('id,title,hook,body,cta')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) toast(`No pude cargar tus guiones: ${error.message}`);
        else setScripts((data ?? []) as Script[]);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (packId || mine) {
      // Un caption cambiado o piezas creadas otra vez se guardan en su paquete.
      if (!inPack || !pieces || calm.current === pieces) return undefined;
      const t = setTimeout(() => {
        calm.current = pieces;
        void changePack(packId, (x) => ({ ...x, src, frames, pieces, touched: true })).catch(() => toast('No pude guardar los cambios. Revisa tu conexión.', 'error'));
      }, 900);
      return () => clearTimeout(t);
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ src, frames, pieces, car }));
    } catch {
      /* ignorar */
    }
    return undefined;
  }, [src, frames, pieces, car, packId, mine, inPack]); // eslint-disable-line react-hooks/exhaustive-deps

  // miniaturas de los cuadros del video
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    void Promise.all(frames.map((id) => fetchFile(id).catch(() => null))).then((fs) => {
      if (!live) return;
      for (const f of fs) if (f) urls.push(URL.createObjectURL(f.blob));
      setFrameUrls(urls);
    });
    return () => {
      live = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [frames]);

  function pick(id: string) {
    const s = scripts.find((x) => x.id === id);
    if (!s) return;
    setSrc(sourceOf(s.title, s.hook, s.body, s.cta));
    setCar(undefined);
    setPieces(null);
  }

  /** Tu video o tus fotos, tal como los eliges: pasan a ser los fondos y las piezas que no tocaste se arman otra vez. */
  async function addMedia(fs: File[]) {
    if (!fs.length) return;
    setBusy('Preparando tus fondos…');
    const ids: string[] = [];
    let bad = '';
    const vids = fs.filter((f) => f.type.startsWith('video/')).length;
    for (const f of fs.slice(0, 12)) {
      try {
        if (f.type.startsWith('video/')) ids.push(...(await grabFrames(f, vids > 1 ? [0.3, 0.7] : [0.1, 0.25, 0.4, 0.55, 0.7, 0.85])));
        else ids.push((await putFile('img', f.name, await fitImage(f, 2200))).id);
      } catch (e) {
        bad = e instanceof Error ? e.message : 'No pude leer uno de tus archivos.';
      }
    }
    setBusy('');
    if (ids.length) {
      setFrames(ids);
      setPieces((p) => {
        if (!p) return p;
        const now = buildMine(src, brand, ids, 'es', false, true, car ?? carLook(src));
        const keep = (a: Doc, b: Doc) => (a.touched ? a : b);
        return { clips: p.clips, texts: p.texts, reel: keep(p.reel, now.reel), post: keep(p.post, now.post), carousel: keep(p.carousel, now.carousel), stories: keep(p.stories, now.stories), captions: p.captions };
      });
    }
    if (bad || !ids.length) toast(bad || 'No pude sacar fotos de ese archivo.', 'error');
    else toast(`Listo: ${ids.length} ${ids.length === 1 ? 'fondo' : 'fondos'}.`);
  }

  function create() {
    if (!src.body.trim() && !src.hook.trim()) return toast('Elige un guion o pega lo que dices en el video.');
    if (!okToRebuild()) return undefined;
    const c = readCta(src.cta);
    const clean = c.caption ? { ...src, cta: c.cta, caption: c.caption } : src;
    setSrc(clean);
    setPieces((p) => ({ ...buildMine(clean, brand, frames, 'es', false, true, car ?? carLook(clean)), clips: p?.clips }));
    toast('Tu post y tu carrusel están listos abajo.');
  }

  async function save(d: Doc, base: string, only?: number) {
    setBusy('Preparando las imágenes…');
    try {
      const r = await exportPngs(d, base, cache, only === undefined ? undefined : [only]);
      if (r === 'downloaded') toast('Descargando las imágenes.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo guardar.');
    }
    setBusy('');
  }
  function edit(mode: DesignMode, d: Doc, part: Part, cur = 0) {
    queueOpen(mode, { ...d, cur, from: { pack: inPack ? packId : MANO, part } });
    nav('/centro/portadas');
  }
  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t);
      toast('Caption copiado.');
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }
  const setCap = (k: keyof Pieces['captions'], v: string) => setPieces((p) => (p ? { ...p, captions: { ...p.captions, [k]: v } } : p));

  const capBox = (k: keyof Pieces['captions']) =>
    pieces && (
      <>
        <label>
          Caption
          <textarea rows={4} value={pieces.captions[k]} onChange={(e) => setCap(k, e.target.value)} style={{ width: '100%', fontSize: 16 }} />
        </label>
        <button className="btn ghost small" onClick={() => void copy(pieces.captions[k])}>Copiar caption</button>
      </>
    );
  type Half = 'post' | 'carousel';
  async function approve(part: Half, v: boolean) {
    setBusy('Guardando…');
    try {
      await changePack(packId, (x) => ({ ...x, ok: { ...x.ok, [part]: v } }));
      await loadRows();
      if (v) toast(part === 'post' ? 'Post aprobado.' : 'Carrusel aprobado.');
    } catch {
      toast('No pude guardar. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  async function ask(part: Half, t: string): Promise<boolean> {
    if (!pieces || (pieces[part].touched && !window.confirm('Ya lo editaste a mano. Cuando el agente cambie el texto se arma otra vez y se pierden esos cambios. ¿Seguir?'))) return false;
    setBusy('Enviando…');
    let y = true;
    try {
      await askChange(row?.title ?? src.title, part, t);
      const next = { ...pieces, [part]: { ...pieces[part], touched: false } };
      calm.current = next;
      setPieces(next);
      await changePack(packId, (x) => ({ ...x, ok: { ...x.ok, [part]: false }, pieces: { ...x.pieces, [part]: { ...x.pieces[part], touched: false } } }));
      await Promise.all([loadAsks(), loadRows()]);
      toast('Listo. El agente lo cambia en su próximo turno.');
    } catch {
      y = false;
      toast('No pude enviarlo. Revisa tu conexión.', 'error');
    }
    setBusy('');
    return y;
  }
  const verdict = (part: Half, name: string) => inPack && (
    <Verdict key={`${packId}-${part}`} name={name} ok={Boolean(row?.ok?.[part])} ask={asks.find((a) => a.title === row?.title && a.body.startsWith(part === 'post' ? 'Post:' : 'Carrusel:'))} busy={!!busy} onOk={(v) => void approve(part, v)} onAsk={(t) => ask(part, t)} onDrop={(id) => void dropAsk(id).then(loadAsks).catch(() => toast('No pude quitarlo. Revisa tu conexión.', 'error'))} />
  );
  async function finish() {
    if (!window.confirm('¿Quitar este paquete de la lista? Guarda antes las imágenes que quieras conservar.')) return;
    setBusy('Guardando…');
    try {
      await finishPack(packId);
      setParams({});
      toast('Listo. Lo quité de tus paquetes.');
    } catch {
      toast('No pude quitarlo. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  /** Abrir un video 4K pesa: solo se hace cuando tú lo pides. */
  async function photos(quiet = false) {
    setBusy('Poniendo fotos… no cierres');
    try {
      const n = await addPhotos(packId);
      if (typeof n === 'number') {
        await settle();
        const p = await readPack(packId);
        if (p) {
          calm.current = p.pieces;
          setScenes(p.scenes ?? []);
          setFrames(p.frames);
          setPieces(p.pieces);
          setMine(p.id);
        }
        await loadRows();
        if (!quiet) toast(`Listo: ${n} fotos para tus fondos.`);
      } else if (!quiet) {
        toast(n === 'nada' ? 'Este post no tiene un video conectado en el Centro. Sube el video o tus fotos aquí abajo.' : n === 'drive' ? 'Tu Drive está desconectado. Conéctalo en Biblioteca, o sube el video o tus fotos aquí abajo.' : 'Encontré tu video, pero no pude leerlo. Súbelo desde tu iPad aquí abajo.', 'error');
        if (formBox.current) {
          formBox.current.open = true;
          formBox.current.scrollIntoView({ block: 'start' });
        }
      }
    } catch {
      if (!quiet) toast('No pude sacar las fotos. Prueba otra vez.', 'error');
    }
    setBusy('');
  }
  // Las marcas de la serie traen sus fotos: se ponen solas al abrir el post.
  const auto = useRef('');
  useEffect(() => {
    if (!inPack || !row || row.photos || frames.length || auto.current === packId || !brandSet(row.title).length) return;
    auto.current = packId;
    void photos(true);
  }, [inPack, row, packId, frames.length]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Pone la foto de un producto en su lámina y la guarda en este post. */
  async function putShot(what: string, fileId: string) {
    setBusy('Poniendo la foto…');
    try {
      await changePack(packId, (x) => withShot({ ...x, ...(pieces && calm.current !== pieces ? { src, frames, pieces, touched: true } : {}) }, what, fileId));
      const p = await readPack(packId);
      if (p) {
        calm.current = p.pieces;
        setSrc(p.src);
        setPieces(p.pieces);
      }
    } catch {
      toast('No pude guardar la foto. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  const shots = (part: 'post' | 'carousel') => inPack && <ProductShots list={(src.side?.shots ?? []).filter((x) => (part === 'post' ? x.at < 0 : x.at >= 0))} pics={src.pics ?? {}} frames={frames} busy={!!busy} onPick={(w, f) => void putShot(w, f)} onError={(t) => toast(t, 'error')} />;
  const changeWho = (id: string, who: Who) => changeScene((x) => setWho(x, id, who));
  async function changeScene(fn: Parameters<typeof changePack>[1]) {
    setBusy('Guardando…');
    try {
      await changePack(packId, fn);
      const p = await readPack(packId);
      if (p) {
        calm.current = p.pieces;
        setScenes(p.scenes ?? []);
        setPieces(p.pieces);
      }
    } catch {
      toast('No pude guardar el cambio. Revisa tu conexión.', 'error');
    }
    setBusy('');
  }
  async function makeFilms(toDrive: boolean) {
    stopFilm.current = false;
    setFilm('Preparando…');
    try {
      // La ventana de Google solo se puede abrir desde tu toque, antes de empezar.
      if (toDrive && !driveConnected()) await connectDrive();
      await settle();
      const p = await readPack(packId);
      if (!p) throw new Error('No pude leer este post. Revisa tu conexión.');
      const fs = await renderClips(p, cache, { toDrive, isCancelled: () => stopFilm.current, onStep: (n, of, q) => setFilm(`${of > 1 ? `Video ${n} de ${of} · ` : ''}${Math.round(q * 100)} %`) });
      if (!fs.length) toast(stopFilm.current ? 'Paré antes de terminar. No se guardó ninguno.' : 'Sus animaciones ya estaban en tu Biblioteca.');
      else if (toDrive) toast(`${fs.length === 1 ? '1 animación guardada' : `${fs.length} animaciones guardadas`} en tu Biblioteca y en Drive.`);
      else setFilms(fs);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudieron crear los videos.', 'error');
    }
    setFilm('');
  }
  function setBg(part: Exclude<Part, 'clips'>, i: number, fileId: string) {
    setPieces((p) => (p ? { ...p, [part]: { ...p[part], touched: true, ver: undefined, slides: p[part].slides.map((s, j) => (j === i ? swapPhoto(s, fileId, brand) : s)) } } : p));
  }
  const bgBtn = (part: Exclude<Part, 'clips'>) => <button type="button" className="btn ghost small" aria-expanded={bgOf === part} onClick={() => setBgOf(bgOf === part ? '' : part)}>{bgOf === part ? 'Cerrar fondos' : 'Cambiar fondo'}</button>;
  const bgBox = (part: Exclude<Part, 'clips'>) => pieces && bgOf === part && <BgPicker doc={pieces[part]} frames={[...frames, ...(brandSet(src.title).length ? [] : backsOf(src, []))]} onPick={(i, id) => setBg(part, i, id)} onError={(t) => toast(t, 'error')} />;
  /** Lo que falta para poder crear el paquete, ahí mismo. */
  const need = (x: PackRow) =>
    x.state === 'espacios' ? (
      <Link className="btn dark small" to={x.scriptId ? `/centro/guiones?g=${x.scriptId}&editar=1` : '/centro/guiones'}>Llenar {x.slots.slice(0, 2).join(', ')}</Link>
    ) : x.state === 'guion' ? (
      <form onSubmit={(e) => {
        e.preventDefault();
        const t = (said[x.id] ?? '').trim();
        if (t.length < 40) return void toast('Escribe un poco más: dos o tres frases de lo que dices.');
        setBusy('Guardando…');
        void writeSaid(x.title, x.scriptId, t).then(loadRows).then(() => makePacks()).catch(() => toast('No se pudo guardar. Revisa tu conexión.', 'error')).finally(() => setBusy(''));
        return undefined;
      }}>
        <textarea rows={4} aria-label={`Lo que dices en ${x.title}`} placeholder="Escribe o dicta lo que dices en el video. Con eso se crea todo." value={said[x.id] ?? ''} onChange={(e) => setSaid({ ...said, [x.id]: e.target.value })} />
        <button className="btn pink small" disabled={!!busy}>Crear su paquete</button>
      </form>
    ) : null;
  const strip = (d: Doc, open: (i: number) => void, w = 120) => (
    <div className="pz-strip">
      {d.slides.map((s, i) => (
        <button key={s.id} type="button" aria-label={d.slides.length > 1 ? `Editar la ${i + 1} en el lienzo` : 'Editar en el lienzo'} onClick={() => open(i)}><SlideView doc={d} i={i} cache={cache} w={w} /></button>
      ))}
    </div>
  );

  const form = (
    <>
        {scripts.length > 0 && (
          <label>
            Usar un guion que ya tengo
            <select value="" onChange={(e) => pick(e.target.value)}>
              <option value="">Elige un guion…</option>
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Título
          <input value={src.title} onChange={(e) => setSrc({ ...src, title: e.target.value })} style={{ fontSize: 16 }} />
        </label>
        <label>
          Gancho (la primera frase)
          <input value={src.hook} onChange={(e) => setSrc({ ...src, hook: e.target.value })} style={{ fontSize: 16 }} />
        </label>
        <label>
          Lo que dices en el video
          <textarea rows={8} placeholder="Pega el guion o la transcripción. Separa las ideas con una línea en blanco." value={src.body} onChange={(e) => setSrc({ ...src, body: e.target.value })} style={{ width: '100%', fontSize: 16 }} />
        </label>
        <label>
          Cierre (CTA)
          <input value={src.cta} placeholder="Guárdalo para cuando lo necesites." onChange={(e) => setSrc({ ...src, cta: e.target.value })} style={{ fontSize: 16 }} />
        </label>
        <button type="button" className="btn ghost small" style={{ marginTop: 8 }} disabled={!!busy} onClick={() => upBox.current?.click()}>{frames.length ? 'Cambiar el video o las fotos' : 'Subir el video o tus fotos'}</button>
        <input ref={upBox} type="file" accept="video/*,image/*" multiple hidden style={{ display: 'none' }} onChange={(e) => { void addMedia([...(e.target.files ?? [])]); e.target.value = ''; }} />
        <p className="muted">Puedes elegir varias. De cada video saco cuadros y cada pieza lleva un fondo distinto. El video no se sube a ningún lado.</p>
        {frameUrls.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>
            {frameUrls.map((u, i) => (
              <img key={u} src={u} alt={`Cuadro ${i + 1}`} style={{ width: 64, height: 96, objectFit: 'cover', borderRadius: 8 }} />
            ))}
            <button className="btn ghost small" onClick={() => { if (okToRebuild()) { setFrames([]); setPieces((p) => ({ ...buildMine(src, brand, [], 'es', false, false, car ?? carLook(src)), clips: p?.clips })); } }}>Sin fondos</button>
          </div>
        )}
        <p className="muted">Estilo</p>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {(Object.keys(LOOKS) as Look[]).map((k) => (
            <button key={k} className={brand.look === k ? 'btn dark small' : 'btn ghost small'} onClick={() => pickLook(k)}>
              {LOOKS[k].label}
            </button>
          ))}
        </div>
        <p className="muted">{LOOKS[brand.look].note}. Recortes, Food truck, Rosa pop, Libreta y Mantequilla lucen más con el video subido (usan sus cuadros).</p>
        {busy && <p className="muted">{busy}</p>}
        <div className="actions" style={{ flexWrap: 'wrap', marginTop: 8 }}>
          <button className="btn pink" onClick={create}>{pieces ? 'Volver a crearlos' : 'Crear post y carrusel'}</button>
          <Link className="btn ghost small" to="/centro/portadas">Ajustar mi estilo</Link>
        </div>
      </>
  );

  return (
    <div>
      <h1 className="h1">Posts y carruseles</h1>
      {!packId && <p className="lead">Cada tema trae un post y un carrusel. Ábrelo, apruébalo o pide un cambio.</p>}

      {packId ? (
        <div className="card" style={{ padding: 14 }}>
          <button type="button" className="chip-btn" onClick={() => setParams({})}>‹ Todos</button>
          <h2 style={{ marginTop: 12 }}>{row?.title ?? src.title ?? ''}</h2>
          {rowErr && <p role="alert">{rowErr}</p>}
          {rows && !row && <p className="muted">Este post ya no está en la lista: no tiene guion o ya lo usaste.</p>}
          {row?.state === 'creando' && <p className="muted" role="status">Creando su post y su carrusel… deja la app abierta un momento.</p>}
          {row && need(row)}
          {row && dates.get(row.title) && <p className="muted">{[['Post', dates.get(row.title)?.post], ['Carrusel', dates.get(row.title)?.carousel]].filter((x) => x[1]).map(([n, d]) => `${n}: ${dayOf(d!)}`).join(' · ')}. No se publica solo.</p>}
          {inPack && (
            <>
              <p className="muted">{busy || (!frames.length ? 'Con fondos de su tema. Si pones fotos de tu video, van primero.' : frames.every(isPub) ? 'Con las fotos de esta marca, una distinta en cada pieza.' : 'Con fotos de tu video.')} Lo que edites se guarda aquí.</p>
              {!src.side && <p className="muted" role="note">Este post y su carrusel todavía salen del guion. Para que cuenten otra cosa, escribe sus textos en el guion, en las partes POST y CARRUSEL. {row?.scriptId && <Link to={`/centro/guiones?g=${row.scriptId}`}>Abrir el guion</Link>}</p>}
              <div className="actions">
                {!frames.length && <button type="button" className="btn pink small" disabled={!!busy} onClick={() => void photos()}>{brandSet(src.title).length ? 'Poner fotos de la marca' : 'Poner fotos de mi video'}</button>}
                <button type="button" className="btn dark small" disabled={!!busy} onClick={() => void finish()}>Ya lo usé</button>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {rowErr && <p role="alert">{rowErr}</p>}
          {!rows && !rowErr && <p className="muted">Buscando tus posts y carruseles…</p>}
          {rows && <PostList rows={rows.filter((x) => x.state === 'listo' && x.side)} dates={dates} asks={asks} cache={cache} onOpen={(id) => setParams({ p: id })} />}
          {rows && rows.some((x) => !(x.state === 'listo' && x.side)) && (
            <details className="card po po-more">
              <summary>Todavía sin su propio post y carrusel ({rows.filter((x) => !(x.state === 'listo' && x.side)).length})</summary>
              {rows.filter((x) => !(x.state === 'listo' && x.side)).map((x) => (
                <div className="pk-row" key={x.id}>
                  <div><TypeTag id={x.id} title={x.title} /><b>{x.title}</b><small>{x.state === 'listo' ? 'Falta escribir su post y su carrusel' : x.state === 'creando' ? 'Creándose…' : x.state === 'guion' ? 'Falta lo que dices en el video' : 'El guion tiene espacios sin llenar'}</small></div>
                  {x.state === 'listo' ? <button type="button" className="btn ghost small" onClick={() => setParams({ p: x.id })}>Ver</button> : need(x)}
                </div>
              ))}
            </details>
          )}
        </>
      )}

      {!packId && drafts.length > 0 && (
        <details className="card po po-more">
          <summary>Carruseles sueltos ({drafts.length})</summary>
          <p className="muted" style={{ marginTop: 0 }}>Los que dejó antes el agente, sin un post que los acompañe. {maneraAuto('carousel') ? 'Salen a tu manera, con tus stickers.' : 'Salen con tu estilo y tus stickers.'} Ábrelos para ajustar.</p>
          {drafts.map((d, i) => {
            const doc = draftDocs[i];
            if (!doc) return null;
            return (
              <div key={d.id} style={{ borderTop: i ? '1px solid var(--line)' : 'none', paddingTop: i ? 12 : 0, marginTop: i ? 12 : 0 }}>
                <b>{d.title}</b>
                {d.topic && <p className="muted" style={{ marginTop: 2 }}>{d.topic}</p>}
                <CarouselStudio doc={doc} cache={cache} name={d.title} busy={!!busy} versions={openWeek === d.id ? weekVersions(d) : []} now={week[d.id]?.touched ? '' : weekLook(d) ?? 'manera'} onVersion={(v) => pickWeek(d, v)} onEdit={(i) => openDraft(d, { ...doc, cur: i })} onSave={(only) => void save(doc, 'carrusel', only)} side={openWeek !== d.id && <button type="button" className="btn ghost small" onClick={() => setOpenWeek(d.id)}>Ver otras versiones</button>} />
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {d.caption && <button className="btn ghost small" onClick={() => void copy(d.caption ?? '')}>Copiar caption</button>}
                  <button className="btn ghost small" onClick={() => void closeDraft(d, 'done')}>Hecho</button>
                  <button className="btn ghost small" onClick={() => void closeDraft(d, 'discarded')}>Descartar</button>
                </div>
                {d.sources && (
                  <details>
                    <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>Fuentes de la investigación</summary>
                    <p className="muted" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{d.sources}</p>
                  </details>
                )}
              </div>
            );
          })}
        </details>
      )}

      {!packId && <details className="card po po-more"><summary>Hacer uno a mano</summary>{form}</details>}

      {pieces && (!packId || inPack) && (
        <>
          <div className="card" style={{ padding: 14 }}>
            <h2>Post</h2>
            <div className="po-post"><button type="button" aria-label="Editar el post en el lienzo" onClick={() => edit('cover', pieces.post, 'post')}><SlideView doc={pieces.post} i={0} cache={cache} w={340} fluid /></button></div>
            {shots('post')}
            {verdict('post', 'el post')}
            <p className="muted">Cambia de estilo:</p>
            {coverRow('post', 'Post')}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn dark small" disabled={!!busy} onClick={() => void save(pieces.post, 'post')}>Guardar post</button>
              <button className="btn ghost small" onClick={() => edit('cover', pieces.post, 'post')}>Editar en el lienzo</button>
              {bgBtn('post')}
            </div>
            {bgBox('post')}
            {capBox('post')}
          </div>

          <div className="card" style={{ padding: 14 }}>
            <h2>Carrusel ({pieces.carousel.slides.length} láminas)</h2>
            {shots('carousel')}
            {versions.length > 0 && <p className="muted" style={{ marginTop: 0 }}>El mismo texto en varios estilos. Toca el que más te guste.</p>}
            <CarouselStudio doc={pieces.carousel} cache={cache} name="Carrusel" busy={!!busy} versions={versions} now={pieces.carousel.touched ? '' : (inPack ? car : car ?? carLook(src)) ?? ''} onVersion={pickVersion} onEdit={(i) => edit('carousel', pieces.carousel, 'carousel', i)} onSave={(only) => void save(pieces.carousel, 'carrusel', only)} side={<>{verdict('carousel', 'el carrusel')}{capBox('carousel')}</>} />
            <details>
              <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>Ver el guion de cada diapositiva</summary>
              <ol style={{ paddingLeft: 20 }}>
                {pieces.carousel.slides.map((s) => (
                  <li key={s.id} style={{ marginBottom: 6 }}>{s.script}</li>
                ))}
              </ol>
            </details>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {bgBtn('carousel')}
            </div>
            {bgBox('carousel')}
          </div>

          <details className="card po po-more" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
            <summary>Lo demás de este video: portada, tomas, historias y textos</summary>
            {more && <>
              <button className="btn dark small" onClick={() => edit('cover', pieces.reel, 'reel')}>Abrir todo en el lienzo</button>
          {inPack && scenes.length > 0 && (
            <ReelPlan scenes={scenes} doc={pieces.clips} cache={cache} scriptId={row?.scriptId ?? null} busy={film || busy} frames={frames} onPic={(id, pic) => void changeScene((x) => setPic(x, id, pic))} onError={(t) => toast(t, 'error')} onWho={(id, who) => void changeWho(id, who)} onEdit={(i) => pieces.clips && edit('carousel', pieces.clips, 'clips', i)} onRender={(d) => void makeFilms(d)} onStop={() => { stopFilm.current = true; }} />
          )}
          {films.length > 0 && (
            <div className="card" role="status" style={{ padding: 14 }}>
              <p style={{ marginTop: 0 }}>{films.length === 1 ? 'Tu animación está lista.' : `Tus ${films.length} animaciones están listas.`}</p>
              <button type="button" className="btn pink" onClick={() => void shareFiles(films).then((r) => r !== 'cancelled' && setFilms([]))}>Guardar en este dispositivo</button>
            </div>
          )}
          <div className="card" style={{ padding: 14 }}>
            <h2>Portada del reel</h2>
            {coverRow('reel', 'Portada')}
            {strip(pieces.reel, () => edit('cover', pieces.reel, 'reel'), 170)}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.reel, 'reel-portada')}>Guardar portada</button>
              <button className="btn dark small" onClick={() => edit('cover', pieces.reel, 'reel')}>Editar en el lienzo</button>
              {bgBtn('reel')}
            </div>
            {bgBox('reel')}
            {capBox('reel')}
          </div>

          {pieces.stories.slides.map((s, i) => (
            <div key={s.id} className="card" style={{ padding: 14 }}>
              <h2>Historia {i + 1}: {['avance', 'tip', 'pregunta'][i]}</h2>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="pz-strip"><button type="button" aria-label={`Editar la historia ${i + 1} en el lienzo`} onClick={() => edit('carousel', pieces.stories, 'stories', i)}><SlideView doc={pieces.stories} i={i} cache={cache} w={130} /></button></div>
                <p className="muted" style={{ flex: '1 1 160px' }}>{s.script}</p>
              </div>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.stories, `historia-${i + 1}`, i)}>Guardar historia</button>
                <button className="btn dark small" onClick={() => edit('carousel', pieces.stories, 'stories', i)}>Editar en el lienzo</button>
                {i === 0 && bgBtn('stories')}
              </div>
              {i === 0 && bgBox('stories')}
            </div>
          ))}
          <PieceTexts src={src} pieces={pieces} onChange={(texts) => setPieces((p) => (p ? { ...p, texts } : p))} />
            </>}
          </details>
        </>
      )}

      {inPack && <details ref={formBox} className="card" style={{ padding: 14 }}><summary><b>Cambiar textos, fotos o estilo</b></summary>{form}</details>}
    </div>
  );
}

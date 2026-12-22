import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { LOOKS, SIZES, exportPngs, loadBrand, saveBrand, withLook, type Look, makeImgCache, queueOpen, loadDocAll, renderSlideOf, type DesignMode, type Doc, type ImgCache } from '../lib/design';
import { buildAll, grabFrames, type Pieces, type Source } from '../lib/repurpose';
import { getFile } from '../lib/mediastore';
import { knownStickers, listStickers } from '../lib/cloudfiles';
import { autoCarousel, dressUp, fromManera, maneraOf, syncManera } from '../lib/manera';

type Script = { id: string; title: string; hook: string | null; body: string; cta: string | null };
type Draft = { id: string; title: string; topic: string | null; script: string; caption: string | null; sources: string | null; week: string };
type Saved = { src: Source; frames: string[]; pieces: Pieces | null };
const KEY = 'dc_repurpose_v1';

function loadSaved(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Saved;
  } catch {
    /* sin almacenamiento */
  }
  return { src: { title: '', hook: '', body: '', cta: '' }, frames: [], pieces: null };
}

function Thumb({ doc, i, cache, w = 120 }: { doc: Doc; i: number; cache: ImgCache; w?: number }) {
  const size = doc.size;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const { w: W, h: H } = SIZES[size];
    const k = (w * 2) / W;
    void loadDocAll(doc, cache).then(() => {
      const c = ref.current;
      if (!live || !c) return;
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      const g = c.getContext('2d');
      if (!g) return;
      g.setTransform(k, 0, 0, k, 0, 0);
      renderSlideOf(g, doc, i, cache.get);
    });
    return () => {
      live = false;
    };
  }, [doc, i, size, cache, w]);
  return <canvas ref={ref} style={{ width: w, borderRadius: 10, boxShadow: '0 2px 10px rgba(0,0,0,.12)', background: '#fff', flex: '0 0 auto' }} />;
}

/** Las 6 piezas con tu manera de editar: el carrusel siempre; la portada, si tu molde es del mismo tamaño. */
function buildMine(src: Source, b: ReturnType<typeof loadBrand>, frames: string[]): Pieces {
  const p = buildAll(src, b, frames);
  const list = knownStickers();
  const script = p.carousel.slides.map((s) => s.script ?? '').join('\n\n');
  const cover = maneraOf('cover')?.doc;
  return {
    ...p,
    carousel: maneraOf('carousel') ? (autoCarousel(script, b, frames, list) ?? p.carousel) : dressUp(p.carousel, list),
    reel: cover?.size === '916' ? fromManera(cover, [p.reel.slides[0].script ?? src.hook], frames, list) : dressUp(p.reel, list)
  };
}

export function Repurpose() {
  const toast = useToast();
  const nav = useNavigate();
  const cache = useMemo(() => makeImgCache(), []);
  const init = useMemo(loadSaved, []);
  const [src, setSrc] = useState<Source>(init.src);
  const [frames, setFrames] = useState<string[]>(init.frames);
  const [frameUrls, setFrameUrls] = useState<string[]>([]);
  const [pieces, setPieces] = useState<Pieces | null>(init.pieces);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [brand, setBrandState] = useState(loadBrand);
  function pickLook(k: Look) {
    const b = withLook(brand, k);
    setBrandState(b);
    saveBrand(b);
    if (pieces) setPieces(buildMine(src, b, frames));
  }
  // Stickers y manera guardados en otro dispositivo: al llegar, los carruseles se vuelven a armar.
  const [kit, setKit] = useState(0);
  useEffect(() => {
    void Promise.allSettled([listStickers(), syncManera('carousel'), syncManera('cover')]).then(() => setKit((n) => n + 1));
  }, []);
  const draftDocs = useMemo(() => drafts.map((d) => autoCarousel(d.script, brand)), [drafts, brand, kit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void supabase
      .from('carousel_drafts')
      .select('id,title,topic,script,caption,sources,week')
      .eq('status', 'new')
      .order('week', { ascending: false })
      .order('created_at')
      .then(({ data, error }) => {
        if (error) toast(`No pude cargar los carruseles de la semana: ${error.message}`);
        else setDrafts((data ?? []) as Draft[]);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function closeDraft(d: Draft, status: 'done' | 'discarded') {
    const { error } = await supabase.from('carousel_drafts').update({ status, updated_at: new Date().toISOString() }).eq('id', d.id);
    if (error) return toast(error.message);
    setDrafts((x) => x.filter((y) => y.id !== d.id));
    toast(status === 'done' ? 'Marcado como hecho.' : 'Descartado.');
  }
  function openDraft(d: Draft, doc: Doc) {
    queueOpen('carousel', { ...doc, script: d.script });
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
    try {
      localStorage.setItem(KEY, JSON.stringify({ src, frames, pieces }));
    } catch {
      /* ignorar */
    }
  }, [src, frames, pieces]);

  // miniaturas de los cuadros del video
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    void Promise.all(frames.map((id) => getFile(id))).then((fs) => {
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
    setSrc({ title: s.title, hook: s.hook ?? '', body: s.body, cta: s.cta ?? '' });
    setPieces(null);
  }

  async function addVideo(f: File | undefined) {
    if (!f) return;
    setBusy('Sacando 3 cuadros de tu video…');
    try {
      const ids = await grabFrames(f);
      setFrames(ids);
      setPieces(null);
      toast(ids.length ? `Listo: ${ids.length} cuadros guardados en «Mis fotos».` : 'No pude sacar cuadros de ese video.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No pude leer ese video.');
    }
    setBusy('');
  }

  function create() {
    if (!src.body.trim() && !src.hook.trim()) return toast('Elige un guion o pega lo que dices en el video.');
    setPieces(buildMine(src, brand, frames));
    toast('Tus 6 piezas están listas abajo.');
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
  function edit(mode: DesignMode, d: Doc) {
    queueOpen(mode, d);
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
  const strip = (d: Doc, w = 120) => (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '4px 2px 10px', WebkitOverflowScrolling: 'touch' }}>
      {d.slides.map((s, i) => (
        <Thumb key={s.id} doc={d} i={i} cache={cache} w={w} />
      ))}
    </div>
  );

  return (
    <div>
      <h1 className="h1">1 video → 6 piezas</h1>
      <p className="lead">De un solo video salen la portada del reel, un post, un carrusel con guion y 3 historias, todo con tu estilo. El texto sale de tu guion; revísalo antes de publicar.</p>

      {drafts.length > 0 && (
        <div className="card" style={{ padding: 14 }}>
          <h2>Carruseles de la semana ({drafts.length})</h2>
          <p className="muted" style={{ marginTop: 0 }}>Los prepara el agente cada domingo con lo que ya grabaste y una investigación del tema. {maneraOf('carousel') ? 'Salen a tu manera, con tus stickers.' : 'Salen con tu estilo y tus stickers.'} Ábrelos para ajustar.</p>
          {drafts.map((d, i) => {
            const doc = draftDocs[i];
            if (!doc) return null;
            return (
              <div key={d.id} style={{ borderTop: i ? '1px solid var(--line)' : 'none', paddingTop: i ? 12 : 0, marginTop: i ? 12 : 0 }}>
                <b>{d.title}</b>
                {d.topic && <p className="muted" style={{ marginTop: 2 }}>{d.topic}</p>}
                {strip(doc, 96)}
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button className="btn pink small" onClick={() => openDraft(d, doc)}>Abrir y ajustar</button>
                  <button className="btn dark small" disabled={!!busy} onClick={() => void save(doc, 'carrusel')}>Guardar las {doc.slides.length}</button>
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
        </div>
      )}

      <div className="card" style={{ padding: 14 }}>
        <h2>1. El video</h2>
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
        <label className="btn ghost small" style={{ cursor: 'pointer', marginTop: 8 }}>
          {frames.length ? 'Cambiar video (para fondos)' : 'Subir el video (para fondos)'}
          <input type="file" accept="video/*" hidden onChange={(e) => { void addVideo(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <p className="muted">Opcional. Saco 3 cuadros del video y los uso de fondo en la portada, el carrusel y las historias. El video no se sube a ningún lado.</p>
        {frameUrls.length > 0 && (
          <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
            {frameUrls.map((u, i) => (
              <img key={u} src={u} alt={`Cuadro ${i + 1}`} style={{ width: 64, height: 96, objectFit: 'cover', borderRadius: 8 }} />
            ))}
            <button className="btn ghost small" onClick={() => { setFrames([]); setPieces(null); }}>Sin fondos</button>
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
        <p className="muted">{LOOKS[brand.look].note}. Rosa pop, Libreta y Mantequilla lucen más con el video subido (usan sus cuadros).</p>
        {busy && <p className="muted">{busy}</p>}
        <div className="actions" style={{ flexWrap: 'wrap', marginTop: 8 }}>
          <button className="btn pink" onClick={create}>{pieces ? 'Volver a crear las 6 piezas' : 'Crear las 6 piezas'}</button>
          <Link className="btn ghost small" to="/centro/portadas">Ajustar mi estilo</Link>
        </div>
      </div>

      {pieces && (
        <>
          <div className="card" style={{ padding: 14 }}>
            <h2>1 · Reel: portada</h2>
            {strip(pieces.reel, 140)}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.reel, 'reel-portada')}>Guardar portada</button>
              <button className="btn dark small" onClick={() => edit('cover', pieces.reel)}>Editar</button>
            </div>
            {capBox('reel')}
          </div>

          <div className="card" style={{ padding: 14 }}>
            <h2>2 · Post</h2>
            {strip(pieces.post, 150)}
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.post, 'post')}>Guardar post</button>
              <button className="btn dark small" onClick={() => edit('cover', pieces.post)}>Editar</button>
            </div>
            {capBox('post')}
          </div>

          <div className="card" style={{ padding: 14 }}>
            <h2>3 · Carrusel ({pieces.carousel.slides.length} diapositivas)</h2>
            {strip(pieces.carousel)}
            <details>
              <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>Ver el guion de cada diapositiva</summary>
              <ol style={{ paddingLeft: 20 }}>
                {pieces.carousel.slides.map((s) => (
                  <li key={s.id} style={{ marginBottom: 6 }}>{s.script}</li>
                ))}
              </ol>
            </details>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.carousel, 'carrusel')}>Guardar las {pieces.carousel.slides.length}</button>
              <button className="btn dark small" onClick={() => edit('carousel', pieces.carousel)}>Editar y cambiar guion</button>
            </div>
            {capBox('carousel')}
          </div>

          {pieces.stories.slides.map((s, i) => (
            <div key={s.id} className="card" style={{ padding: 14 }}>
              <h2>{4 + i} · Historia {i + 1}: {['avance', 'tip', 'pregunta'][i]}</h2>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <Thumb doc={pieces.stories} i={i} cache={cache} w={110} />
                <p className="muted" style={{ flex: '1 1 160px' }}>{s.script}</p>
              </div>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn pink small" disabled={!!busy} onClick={() => void save(pieces.stories, `historia-${i + 1}`, i)}>Guardar historia</button>
                <button className="btn dark small" onClick={() => edit('carousel', { ...pieces.stories, cur: i })}>Editar las 3</button>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

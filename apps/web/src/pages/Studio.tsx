import { shrinkImage } from '../lib/shrink';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandPosts } from '../components/BrandPosts';
import { editScript, postUrl } from '../lib/post';
import { recorded } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { archivePiece, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { TypeTag } from '../components/TypeTag';
import { getClip } from '../lib/clipcache';
import { planPublish } from '../lib/publishPlan';
import { PieceBoard } from '../components/PieceBoard';
import { SceneProduction, type SceneRow } from './SceneProduction';
import './studio.css';

type Series = { id: string; name: string; kind: 'ugc' | 'ai_series' | 'social'; description: string | null };
type Piece = {
  id: string;
  series_id: string | null;
  episode: number | null;
  title: string;
  hook: string | null;
  script: string | null;
  scenes: string | null;
  resource: string | null;
  format: string | null;
  platform: string | null;
  duration: string | null;
  status: Stage;
  project_name?: string | null;
  final_asset_id?: string | null;
  notes: string | null;
  drive_url: string | null;
  script_id?: string | null;
  campaign_id?: string | null;
  on_hold?: boolean;
};
type Scene = SceneRow;
type Stage = 'idea' | 'script' | 'shoot' | 'edit' | 'ready' | 'published';

const STAGES: readonly (readonly [Stage, string])[] = [
  ['idea', 'Idea'],
  ['script', 'Guion'],
  ['shoot', 'Grabación'],
  ['edit', 'Edición'],
  ['ready', 'Listo'],
  ['published', 'Publicado']
];
const stageLabel = (s: Stage) => STAGES.find(([k]) => k === s)?.[1] ?? s;

const FIELDS: readonly (readonly [keyof Piece, string, boolean])[] = [
  ['title', 'Título', false],
  ['hook', 'Hook', false],
  ['script', 'Guion', true],
  ['scenes', 'Escenas / tomas', true],
  ['resource', 'Producto o recurso', false],
  ['format', 'Formato', false],
  ['platform', 'Plataforma', false],
  ['duration', 'Duración', false],
  ['notes', 'Notas', true]
];

export function Studio({ ai = false }: { ai?: boolean }) {
  const toast = useToast();
  const nav = useNavigate();
  const [whose, setWhose] = useState<'mine' | 'brand'>(() => (new URLSearchParams(window.location.search).get('de') === 'marcas' ? 'brand' : 'mine'));
  const [series, setSeries] = useState<Series[]>([]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [serie, setSerie] = useState<string>('all');
  const [stage, setStage] = useState<Stage | 'all'>(() => STAGES.find(([k]) => k === new URLSearchParams(window.location.search).get('etapa'))?.[0] ?? 'all');
  const [openId, setOpenId] = useState<string | null>(null);
  // Tablero para organizar; lista para editar. Si llegas a una pieza o etapa concreta, abre la lista.
  const [view, setView] = useState<'board' | 'list'>(() => {
    if (ai || /[?&](p|etapa)=/.test(window.location.search)) return 'list';
    try { return localStorage.getItem('dc-studio-view') === 'list' ? 'list' : 'board'; } catch { return 'board'; }
  });
  function pickView(v: 'board' | 'list') {
    setView(v);
    try { localStorage.setItem('dc-studio-view', v); } catch { /* sin almacenamiento */ }
  }
  const [draft, setDraft] = useState<Partial<Piece>>({});
  const wanted = useRef(new URLSearchParams(window.location.search).get('p'));
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSerie, setNewSerie] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Videos terminados en Montaje: portada, ver aquí mismo y volver a editar.
  type Final = { id: string; drive_file_id: string | null; drive_web_link: string | null; thumbnail: string | null };
  const [finals, setFinals] = useState<Record<string, Final>>({});
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [loadingFinal, setLoadingFinal] = useState('');
  async function watchFinal(f: Final) {
    if (!f.drive_file_id) return;
    setLoadingFinal(f.id);
    try {
      const url = URL.createObjectURL(await getClip(f.drive_file_id));
      setPlaying((p) => {
        if (p) URL.revokeObjectURL(p.url);
        return { id: f.id, url };
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingFinal('');
    }
  }

  const load = useCallback(async () => {
    const [s, p, sc] = await Promise.all([
      supabase.from('studio_series').select('id,name,kind,description').order('sort_order'),
      supabase.from('studio_pieces').select('*').is('archived_at', null).order('sort_order'),
      supabase.from('studio_scenes').select('*').order('sort_order')
    ]);
    if (s.error || p.error || sc.error) {
      setError('No se pudo cargar el Studio.');
      return;
    }
    const mine = (s.data as Series[]).filter((x) => (x.kind === 'ai_series') === ai);
    const ids = new Set(mine.map((x) => x.id));
    setSeries(mine);
    if (ai && mine.length === 1) setSerie(mine[0].id);
    const myPieces = (p.data as Piece[]).filter((x) => (x.series_id ? ids.has(x.series_id) : !ai));
    setPieces(myPieces);
    // Llega desde el buscador con una pieza elegida: se abre una sola vez.
    const want = wanted.current && myPieces.find((x) => x.id === wanted.current);
    if (want) {
      setOpenId(want.id);
      setDraft({ ...want });
    }
    wanted.current = null;
    const fIds = myPieces.map((x) => x.final_asset_id).filter((x): x is string => Boolean(x));
    if (fIds.length) {
      const { data: fs } = await supabase.from('media_assets').select('id,drive_file_id,drive_web_link,thumbnail').in('id', fIds);
      setFinals(Object.fromEntries(((fs ?? []) as Final[]).map((f) => [f.id, f])));
    }
    const pieceIds = new Set(myPieces.map((x) => x.id));
    const list = (sc.data as Scene[]).filter((x) => pieceIds.has(x.piece_id));
    setScenes(list);
    const paths = list.flatMap((x) => [x.image_path, x.clip_path]).filter((x): x is string => Boolean(x));
    if (paths.length) {
      const signed = await supabase.storage.from('studio').createSignedUrls(paths, 3600);
      const map: Record<string, string> = {};
      signed.data?.forEach((x) => {
        if (x.path && x.signedUrl) map[x.path] = x.signedUrl;
      });
      setUrls(map);
    }
    setLoaded(true);
  }, [ai]);

  useEffect(() => {
    void load();
  }, [load]);

  const seriesName = useMemo(() => new Map(series.map((s) => [s.id, s.name])), [series]);
  const mine = useMemo(() => pieces.filter((p) => !p.campaign_id), [pieces]);
  const brand = useMemo(() => pieces.filter((p) => p.campaign_id), [pieces]);
  const inSerie = useMemo(() => mine.filter((p) => serie === 'all' || p.series_id === serie), [mine, serie]);
  const shown = useMemo(() => inSerie.filter((p) => stage === 'all' || p.status === stage), [inSerie, stage]);

  async function setStatus(p: Piece, status: Stage) {
    setPieces((ps) => ps.map((x) => (x.id === p.id ? { ...x, status } : x)));
    const { error: e } = await supabase.from('studio_pieces').update({ status }).eq('id', p.id);
    if (e) {
      setError('No se pudo cambiar la etapa.');
      await load();
    } else if (status === 'edit') recorded();
    else if (status === 'ready') {
      recorded();
      setMsg(await planPublish(p.id, p.title));
    }
  }

  function toggle(p: Piece) {
    if (openId === p.id) {
      setOpenId(null);
      return;
    }
    setOpenId(p.id);
    setDraft({ ...p });
  }

  async function savePiece(e: FormEvent) {
    e.preventDefault();
    if (!openId) return;
    setError(null);
    const payload: Record<string, unknown> = {};
    const linked = pieces.find((x) => x.id === openId)?.script_id;
    for (const [k] of FIELDS) {
      if (k === 'script' && linked) continue;
      const v = String(draft[k] ?? '').trim();
      payload[k] = k === 'title' ? v : v === '' ? null : v;
    }
    if (!payload.title) {
      setError('El título no puede quedar vacío.');
      return;
    }
    const { error: err } = await supabase.from('studio_pieces').update(payload).eq('id', openId);
    if (err) setError('No se pudo guardar.');
    else {
      setMsg('Guardado.');
      await load();
    }
  }

  async function toScripts(p: Piece) {
    const body = (draft.id === p.id ? draft.script : p.script) ?? '';
    if (!body.trim()) {
      setError('Esta pieza aún no tiene guion para pasar.');
      return;
    }
    const { error: err } = await supabase.from('scripts').insert({
      title: p.title,
      hook: p.hook,
      body,
      language: /[áéíóúñ¿¡]/i.test(body) ? 'es' : 'en'
    });
    if (err) setError('No se pudo pasar a Guiones.');
    else setMsg('Copiado a Guiones: ya puedes abrirlo en el Teleprompter.');
  }

  async function archive(p: Piece) {
    const ok = await archivePiece(p.id);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (!ok) return;
    setOpenId(null);
    setPieces((x) => x.filter((y) => y.id !== p.id));
  }

  async function removePiece(p: Piece) {
    if (!window.confirm(`¿Borrar "${p.title}"? No se puede deshacer.`)) return;
    const { error: err } = await supabase.from('studio_pieces').delete().eq('id', p.id);
    if (err) setError('No se pudo borrar.');
    setOpenId(null);
    await load();
  }

  async function createPiece(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const { error: err } = await supabase.from('studio_pieces').insert({
      title: newTitle.trim(),
      series_id: newSerie || (serie !== 'all' ? serie : null),
      sort_order: pieces.length + 1
    });
    if (err) setError('No se pudo crear.');
    else {
      setNewTitle('');
      setCreating(false);
      await load();
    }
  }

  async function uploadScenes(files: FileList | null, only?: Scene) {
    if (!files || files.length === 0) return;
    setError(null);
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) return;
    let ok = 0;
    const skipped: string[] = [];
    for (const f0 of Array.from(files)) {
      const f = await shrinkImage(f0);
      const key = only ? only.scene_key : /ep\d{2}-s\d{2}/i.exec(f.name)?.[0].toLowerCase();
      const scene = only ?? scenes.find((s) => s.scene_key === key);
      if (!scene) {
        skipped.push(f.name);
        continue;
      }
      const ext = (f.name.split('.').pop() ?? 'png').toLowerCase();
      const path = `${uid}/scenes/${scene.scene_key}.${ext}`;
      const up = await supabase.storage.from('studio').upload(path, f, { upsert: true, contentType: f.type || undefined });
      if (up.error) {
        skipped.push(f.name);
        continue;
      }
      await supabase.from('studio_scenes').update({ image_path: path }).eq('id', scene.id);
      ok += 1;
    }
    setMsg(`${ok} imagen(es) subida(s).` + (skipped.length ? ` No se pudieron ubicar: ${skipped.join(', ')}.` : ''));
    await load();
  }

  if (!loaded && !error) return <p className="muted">Cargando…</p>;

  return (
    <>
      <h1 className="h1">{ai ? 'Series IA' : 'Studio'}</h1>
      <p className="lead">
        {ai
          ? 'Tus series animadas con IA. Por escena: copia el prompt, genera en Higgsfield, sube el clip y apruébalo.'
          : 'Tus piezas, de la idea a publicado. Pásalas de etapa con un toque o arrastra desde ⠿. Toca el nombre para abrir su ficha.'}
      </p>
      {error && <div className="error">{error}</div>}
      {msg && (
        <div className="card" onClick={() => setMsg(null)}>
          {msg}
        </div>
      )}

      {!ai && (
        <div className="bk-bar">
          <div className="bk-seg" role="group" aria-label="De quién son">
            <button type="button" aria-pressed={whose === 'mine'} className={whose === 'mine' ? 'on' : ''} onClick={() => setWhose('mine')}>Mis posts</button>
            <button type="button" aria-pressed={whose === 'brand'} className={whose === 'brand' ? 'on' : ''} onClick={() => setWhose('brand')}>De marcas{brand.length ? ` (${brand.length})` : ''}</button>
          </div>
        </div>
      )}
      {!ai && whose === 'brand' && <BrandPosts list={brand} stage={(s) => stageLabel(s as Stage)} />}
      {whose === 'mine' && <>
      <div className="st-chips" role="tablist" aria-label="Series">
        <button className={`st-chip ${serie === 'all' ? 'on' : ''}`} onClick={() => setSerie('all')}>
          Todo<small>{mine.length}</small>
        </button>
        {series.filter((s) => ai || !pieces.some((p) => p.series_id === s.id) || mine.some((p) => p.series_id === s.id)).map((s) => (
          <button key={s.id} className={`st-chip ${serie === s.id ? 'on' : ''}`} onClick={() => setSerie(s.id)}>
            {s.name}
            <small>{mine.filter((p) => p.series_id === s.id).length}</small>
          </button>
        ))}
      </div>
      {!ai && (
        <div className="bk-bar">
          <div className="bk-seg" role="group" aria-label="Vista">
            <button type="button" aria-pressed={view === 'board'} className={view === 'board' ? 'on' : ''} onClick={() => pickView('board')}>Tablero</button>
            <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => pickView('list')}>Lista</button>
          </div>
        </div>
      )}
      {view === 'list' && <div className="st-chips" aria-label="Etapas">
        <button className={`st-chip ${stage === 'all' ? 'on' : ''}`} onClick={() => setStage('all')}>
          Todas las etapas
        </button>
        {STAGES.map(([k, l]) => (
          <button key={k} className={`st-chip ${stage === k ? 'on' : ''}`} onClick={() => setStage(k)}>
            {l}
            <small>{inSerie.filter((p) => p.status === k).length}</small>
          </button>
        ))}
      </div>}

      {!creating ? (
        <button className="btn pink" onClick={() => setCreating(true)}>
          Nueva pieza
        </button>
      ) : (
        <form className="card form" onSubmit={createPiece}>
          <h2>Nueva pieza</h2>
          <label>
            Título
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          </label>
          <label>
            Serie
            <select value={newSerie} onChange={(e) => setNewSerie(e.target.value)}>
              <option value="">{serie !== 'all' ? (seriesName.get(serie) ?? 'Sin serie') : 'Sin serie'}</option>
              {series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button className="btn pink">Crear</button>
            <button type="button" className="btn ghost" onClick={() => setCreating(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {view === 'board' && (
        <PieceBoard
          list={inSerie}
          stages={STAGES}
          names={seriesName}
          onMove={(p, s) => void setStatus(p, s as Stage)}
          onOpen={(p) => nav(postUrl(p.id))}
        />
      )}
      {view === 'list' && shown.length === 0 && <div className="empty">No hay piezas en esta vista.</div>}

      {view === 'list' && shown.map((p) => {
        const isOpen = openId === p.id;
        const pScenes = scenes.filter((s) => s.piece_id === p.id);
        return (
          <article key={p.id} id={`pz-${p.id}`} className="card st-piece">
            <button className="st-head" onClick={() => toggle(p)} aria-expanded={isOpen}>
              <span>
                {p.series_id && <span className="st-tag">{seriesName.get(p.series_id)}</span>}
                <span className="st-tag">{stageLabel(p.status)}</span>
                <TypeTag id={p.id} title={p.title} />
                <h3>{p.title}</h3>
                {p.hook && p.hook !== p.title && <p className="st-hook">{p.hook}</p>}
                {!isOpen && (p.duration || p.platform) && <p className="st-hook">{[p.duration, p.platform].filter(Boolean).join(' · ')}</p>}
              </span>
            </button>
            <div className="st-stage">
              {STAGES.map(([k, l]) => (
                <button key={k} className={`st-chip ${p.status === k ? 'on' : ''}`} onClick={() => void setStatus(p, k)}>
                  {l}
                </button>
              ))}
            </div>

            {(() => {
              const f = p.final_asset_id ? finals[p.final_asset_id] : undefined;
              if (!f && !p.project_name) return null;
              return (
                <div className="st-final">
                  {f && (playing?.id === f.id ? (
                    <video src={playing.url} controls autoPlay playsInline />
                  ) : (
                    <button type="button" className="st-final-thumb" onClick={() => void watchFinal(f)} aria-label="Ver video terminado">
                      {f.thumbnail ? <img src={f.thumbnail} alt="" /> : <i />}
                      <span>{loadingFinal === f.id ? '…' : '▶'}</span>
                    </button>
                  ))}
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    {f && <span className="st-tag">★ Video terminado</span>}
                    {f?.drive_web_link && <a className="btn ghost small" href={f.drive_web_link} target="_blank" rel="noreferrer">Abrir en Drive</a>}
                    {(f || p.project_name) && <Link className="btn pink small" to={f ? `/centro/montaje?v=${f.id}` : `/centro/montaje?p=${encodeURIComponent(p.project_name ?? '')}`}>{f ? 'Arreglar en Montaje' : 'Editar en Montaje'}</Link>}
                  </div>
                </div>
              );
            })()}

            {!ai && <Link className="btn dark small" to={postUrl(p.id)}>Abrir ficha</Link>}
            {!ai && p.script_id && <Link className="btn ghost small" to={editScript(p.script_id)}>Editar guion</Link>}
            {!ai && ['edit', 'ready'].includes(p.status) && <Link className="btn ghost small" to={`/centro/reutilizar?p=${p.id}`}>Ver su post y carrusel</Link>}
            {!ai && p.status !== 'published' && <button type="button" className="btn ghost small" aria-label={`Archivar ${p.title}`} onClick={() => void archive(p)}>Archivar</button>}
            {p.drive_url && (
              <a className="btn ghost small" href={p.drive_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center' }}>
                Abrir carpeta en Drive
              </a>
            )}

            {pScenes.length > 0 && (
              <>
                <label className="btn ghost small" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  Subir varias imágenes
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => void uploadScenes(e.target.files)} />
                </label>
                <p className="muted">Se asignan solas por el nombre (ejemplo: ep01-s03-…). </p>
                {ai ? (
                  <SceneProduction scenes={pScenes} urls={urls} onImage={(f, s) => uploadScenes(f, s)} onChange={load} setMsg={setMsg} setError={setError} />
                ) : (
                <div className="st-scenes">
                  {pScenes.map((s) => (
                    <div key={s.id} className="st-scene">
                      {s.image_path && urls[s.image_path] ? <img src={urls[s.image_path]} alt={s.title ?? s.scene_key} loading="lazy" /> : <div className="ph">{s.scene_key}</div>}
                      <div className="cap">{s.title ?? 'Sin título'}</div>
                      <label className="up">
                        {s.image_path ? 'Cambiar' : 'Subir'}
                        <input type="file" accept="image/*" onChange={(e) => void uploadScenes(e.target.files, s)} />
                      </label>
                    </div>
                  ))}
                </div>
                )}
              </>
            )}

            {isOpen && (
              <form className="st-body form" onSubmit={savePiece}>
                {FIELDS.filter(([k]) => k !== 'script' || !p.script_id).map(([k, label, long]) => (
                  <label key={k}>
                    {label}
                    {long ? (
                      <textarea value={String(draft[k] ?? '')} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
                    ) : (
                      <input value={String(draft[k] ?? '')} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
                    )}
                  </label>
                ))}
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button className="btn pink">Guardar</button>
                  {!p.script_id && <button type="button" className="btn dark small" onClick={() => void toScripts(p)}>
                    Pasar a Guiones
                  </button>}
                  <button type="button" className="btn ghost small" onClick={() => void removePiece(p)}>
                    Borrar
                  </button>
                </div>
              </form>
            )}
          </article>
        );
      })}
      </>}
    </>
  );
}

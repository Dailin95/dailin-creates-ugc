import { shrinkImage } from '../lib/shrink';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { AI_TAG, aboutPhotoUrl, mediaUrl, titleOf } from '../lib/portfolio';
import { Muestras, type Into, type Item } from './Muestras';
import { HeroEditor } from './HeroEditor';
import { ShareRow } from '../components/ShareLinks';
import { portfolioLink } from '../lib/share';
import { TagStage } from '../components/TagStage';
import { SectionsEditor } from './SectionsEditor';
import { ProjectsEditor } from './ProjectsEditor';
import { EMPTY_FORM, fullDraft, formToRow, rowToForm, sig, type DraftForm, type SettingsRow } from '../lib/draft';
import { accentFor } from '../lib/site';
import './portfolio.css';

const MAX_MB = 50;
const COLS = 'id,title,title_en,description,brand_name,category,media_path,media_kind,sort_order,is_published';

type Form = DraftForm;
const EMPTY: Form = EMPTY_FORM;

type View = 'portada' | 'secciones' | 'fotos' | 'textos';
const TABS: [View, string][] = [['portada', 'Portada'], ['secciones', 'Secciones'], ['fotos', 'Fotos'], ['textos', 'Textos']];
const VIEW_KEY = 'dc-pa-view';

export function PortfolioAdmin() {
  const [view, setViewRaw] = useState<View>(() => {
    // El buscador lleva directo a una muestra o a un proyecto web.
    if (new URLSearchParams(window.location.search).get('abrir')) return 'fotos';
    try {
      const v = sessionStorage.getItem(VIEW_KEY) as View | null;
      return TABS.some((t) => t[0] === v) ? (v as View) : 'portada';
    } catch {
      return 'portada';
    }
  });
  const setView = (v: View) => {
    setViewRaw(v);
    try {
      sessionStorage.setItem(VIEW_KEY, v);
    } catch {
      /* sin almacenamiento */
    }
  };
  const toast = useToast();
  const [stage, setStage] = useState(() => new URLSearchParams(window.location.search).get('tags') === '1');
  /** El borrador ya llegó: antes de eso no se puede cambiar nada. */
  const [open, setOpen] = useState(false);
  const [f, setFRaw] = useState<Form>(EMPTY);
  const fRef = useRef<Form>(EMPTY);
  const [pub, setPub] = useState<Form>(EMPTY);
  const [live, setLive] = useState(false);
  const [state, setState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'conflict'>('idle');
  const stateRef = useRef(state);
  stateRef.current = state;
  const revRef = useRef<number | null>(null);
  const past = useRef<Form[]>([]);
  const future = useRef<Form[]>([]);
  const lastPush = useRef(0);
  const [, bump] = useState(0);

  // Todo cambio del formulario va al borrador privado, nunca a la página pública.
  function setF(next: Form | ((x: Form) => Form)) {
    const cur = fRef.current;
    const val = typeof next === 'function' ? next(cur) : next;
    if (val === cur) return;
    const now = Date.now();
    if (now - lastPush.current > 1500) {
      past.current.push(cur);
      if (past.current.length > 60) past.current.shift();
      lastPush.current = now;
    }
    future.current = [];
    fRef.current = val;
    setFRaw(val);
    setState('dirty');
    bump((n) => n + 1);
  }

  function undo() {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(fRef.current);
    fRef.current = p;
    setFRaw(p);
    setState('dirty');
    lastPush.current = 0;
    bump((n) => n + 1);
  }

  function redo() {
    const n = future.current.pop();
    if (!n) return;
    past.current.push(fRef.current);
    fRef.current = n;
    setFRaw(n);
    setState('dirty');
    lastPush.current = 0;
    bump((k) => k + 1);
  }

  const saveDraft = useCallback(async (): Promise<boolean> => {
    const content = fRef.current;
    setState('saving');
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setState('dirty');
      return false;
    }
    let ok = false;
    let nextRev = 1;
    if (revRef.current === null) {
      const r = await supabase.from('portfolio_drafts').insert({ owner_id: u.user.id, content, rev: 1 });
      ok = !r.error;
    } else {
      nextRev = revRef.current + 1;
      const r = await supabase.from('portfolio_drafts').update({ content, rev: nextRev, updated_at: new Date().toISOString() }).eq('owner_id', u.user.id).eq('rev', revRef.current).select('rev');
      ok = !r.error && (r.data?.length ?? 0) === 1;
    }
    if (!ok) {
      setState('conflict');
      return false;
    }
    revRef.current = nextRev;
    setState(fRef.current === content ? 'saved' : 'dirty');
    return true;
  }, []);

  const reloadDraft = useCallback(async () => {
    const dr = await supabase.from('portfolio_drafts').select('content,rev').maybeSingle();
    const d = dr.data as { content: Partial<Form>; rev: number } | null;
    if (!d) return;
    const v = fullDraft(d.content);
    fRef.current = v;
    setFRaw(v);
    revRef.current = d.rev;
    past.current = [];
    future.current = [];
    setState('saved');
    bump((n) => n + 1);
  }, []);

  // Autoguardado del borrador.
  useEffect(() => {
    if (state !== 'dirty') return undefined;
    const t = setTimeout(() => void saveDraft(), 1200);
    return () => clearTimeout(t);
  }, [state, f, saveDraft]);

  // Al volver a esta pantalla (por ejemplo desde el otro dispositivo) trae lo más reciente si no estás editando.
  useEffect(() => {
    const on = () => {
      if (document.visibilityState !== 'visible') return;
      void supabase
        .from('portfolio_drafts')
        .select('rev')
        .maybeSingle()
        .then(({ data }) => {
          const r = (data as { rev: number } | null)?.rev;
          if (r === undefined || revRef.current === null || r <= revRef.current) return;
          if (stateRef.current === 'dirty' || stateRef.current === 'saving') return;
          void reloadDraft().then(() => toast('Se actualizó con los cambios de otro dispositivo.'));
        });
    };
    document.addEventListener('visibilitychange', on);
    window.addEventListener('focus', on);
    return () => {
      document.removeEventListener('visibilitychange', on);
      window.removeEventListener('focus', on);
    };
  }, [reloadDraft, toast]);
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    const { data } = await supabase.from('portfolio_items').select(COLS).order('sort_order').order('created_at');
    setItems((data as Item[] | null) ?? []);
  }, []);

  useEffect(() => {
    void loadItems();
    void (async () => {
      const [st, dr] = await Promise.all([
        supabase.from('portfolio_settings').select('display_name,headline,bio,contact_email,socials,sections,is_published').maybeSingle(),
        supabase.from('portfolio_drafts').select('content,rev').maybeSingle()
      ]);
      const base = st.data ? rowToForm(st.data as SettingsRow) : EMPTY_FORM;
      setPub(base);
      setLive(Boolean((st.data as SettingsRow | null)?.is_published));
      let cur = base;
      const d = dr.data as { content: Partial<Form>; rev: number } | null;
      if (d) {
        cur = fullDraft(d.content);
        revRef.current = d.rev;
      }
      fRef.current = cur;
      setFRaw(cur);
      setState('idle');
      setOpen(true);
    })();
  }, [loadItems]);

  async function publish() {
    if (state === 'conflict') return toast('Otro dispositivo editó esto. Carga la versión más reciente.', 'error');
    setBusy(true);
    const saved = await saveDraft();
    if (!saved) {
      setBusy(false);
      return toast('No se pudo guardar el borrador. No publiqué nada.', 'error');
    }
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setBusy(false);
      return toast('Sesión vencida. Entra de nuevo.', 'error');
    }
    const cur = fRef.current;
    const { error } = await supabase.from('portfolio_settings').upsert({ owner_id: u.user.id, ...formToRow(cur), is_published: true, published_at: new Date().toISOString() }, { onConflict: 'owner_id' });
    setBusy(false);
    if (error) return toast('No se pudo publicar', 'error');
    setPub(cur);
    setLive(true);
    toast('Publicado. Ya se ve en tu página.');
  }

  async function unpublish() {
    if (!window.confirm('¿Ocultar tu portafolio al público? Tu contenido no se borra.')) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    const { error } = await supabase.from('portfolio_settings').update({ is_published: false }).eq('owner_id', u.user.id);
    if (error) return toast('No se pudo ocultar', 'error');
    setLive(false);
    toast('Tu portafolio ya no es público.');
  }

  function discard() {
    if (!window.confirm('¿Descartar los cambios y volver a lo último publicado? Puedes deshacerlo.')) return;
    setF(pub);
  }

  /** Sube una foto o PNG para la portada y devuelve su ruta. */
  async function uploadHero(file: File): Promise<string | null> {
    if (!file.type.startsWith('image/')) return toast('Debe ser una foto o PNG', 'error'), null;
    if (file.size > MAX_MB * 1024 * 1024) return toast(`Máximo ${MAX_MB} MB`, 'error'), null;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error'), null;
    setUp('portada');
    file = await shrinkImage(file);
    const path = `${u.user.id}/hero/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error } = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type });
    setUp(null);
    if (error) return toast('No se pudo subir', 'error'), null;
    return path;
  }

  async function uploadPortrait(e: ChangeEvent<HTMLInputElement>, field: 'portrait' | 'about_photo' = 'portrait') {
    let file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Debe ser una foto', 'error');
    if (file.size > MAX_MB * 1024 * 1024) return toast(`Máximo ${MAX_MB} MB`, 'error');
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    setUp('retrato');
    file = await shrinkImage(file);
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${u.user.id}/portrait/${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type });
    setUp(null);
    if (error) return toast('No se pudo subir', 'error');
    setF((x) => ({ ...x, [field]: path }));
    toast('Foto subida. Quedó en tu borrador; publica para que se vea.');
  }

  async function upload(files: File[], into: Into | null) {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    let order = (items?.reduce((m, x) => Math.max(m, x.sort_order), -1) ?? -1) + 1;
    for (let file of files) {
      const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : null;
      if (!kind) {
        toast(`${file.name}: solo video o foto`, 'error');
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast(`${file.name} pesa más de ${MAX_MB} MB. Expórtalo más liviano (1080p) e inténtalo otra vez.`, 'error');
        continue;
      }
      setUp(file.name);
      if (kind === 'image') file = await shrinkImage(file);
      const safe = file.name.replace(/[^\w.-]+/g, '_');
      const path = `${u.user.id}/portfolio/${Date.now()}-${safe}`;
      const r = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type, upsert: false });
      if (r.error) {
        toast(`No se pudo subir ${file.name}`, 'error');
        continue;
      }
      const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Sin título';
      const extra = into && kind === 'image' ? { title: titleOf(into.collection, title), category: into.category, description: into.ai ? AI_TAG : null } : { title };
      const ins = await supabase.from('portfolio_items').insert({ ...extra, media_path: path, media_kind: kind, sort_order: order++, is_published: false });
      if (ins.error) {
        await supabase.storage.from('portfolio').remove([path]);
        toast('No se pudo guardar la pieza', 'error');
      }
    }
    setUp(null);
    await loadItems();
    toast('Listo. Quedó oculta: tócala y márcala para que se vea.');
  }

  async function change(id: string, p: Partial<Item>) {
    setItems((xs) => xs && xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
    const { error } = await supabase.from('portfolio_items').update(p).eq('id', id);
    if (error) {
      toast('No se pudo guardar', 'error');
      void loadItems();
    }
  }

  async function changeMany(cs: { id: string; p: Partial<Item> }[]) {
    const by = new Map(cs.map((c) => [c.id, c.p]));
    setItems((xs) => xs && xs.map((x) => ({ ...x, ...by.get(x.id) })));
    const res = await Promise.all(cs.map((c) => supabase.from('portfolio_items').update(c.p).eq('id', c.id)));
    if (res.some((r) => r.error)) {
      toast('No se pudo guardar todo', 'error');
      void loadItems();
    }
  }

  async function reorder(next: Item[]) {
    const old = new Map((items ?? []).map((x) => [x.id, x.sort_order]));
    const re = next.map((x, k) => ({ ...x, sort_order: k }));
    setItems(re);
    const res = await Promise.all(re.filter((x) => old.get(x.id) !== x.sort_order).map((x) => supabase.from('portfolio_items').update({ sort_order: x.sort_order }).eq('id', x.id)));
    if (res.some((r) => r.error)) {
      toast('No se pudo reordenar', 'error');
      void loadItems();
    }
  }

  async function del(it: Item) {
    if (!window.confirm(`¿Borrar "${it.title}" y su archivo? No se puede deshacer.`)) return;
    const { error } = await supabase.from('portfolio_items').delete().eq('id', it.id);
    if (error) return toast('No se pudo borrar', 'error');
    if (it.media_path && !it.media_path.startsWith('site/')) await supabase.storage.from('portfolio').remove([it.media_path]);
    setItems((xs) => xs && xs.filter((x) => x.id !== it.id));
    toast('Borrado');
  }

  const changed = sig(f) !== sig(pub);
  const label =
    state === 'conflict'
      ? 'Otro dispositivo editó esto. Carga la versión más reciente.'
      : state === 'saving'
        ? 'Guardando borrador…'
        : state === 'dirty'
          ? 'Cambios sin guardar…'
          : changed
            ? 'Borrador guardado · hay cambios sin publicar'
            : live
              ? 'Todo publicado'
              : 'Aún no publicado';

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <h1 className="h1">Portafolio</h1>
      <p className="lead">Todo lo que ve el público se edita aquí. Nada aparece hasta que lo publiques.</p>
        <div className="card pa-top">
          <p className="muted" role="status">{label}</p>
          {state === 'conflict' && (
            <button type="button" className="btn dark small" onClick={() => void reloadDraft()}>
              Cargar la versión más reciente
            </button>
          )}
          <div className="pa-bar">
            <button type="button" className={`btn pink small${busy ? ' busy' : ''}`} disabled={busy || state === 'conflict' || (live && !changed)} onClick={() => void publish()}>
              {live ? 'Actualizar página' : 'Publicar'}
            </button>
            <button type="button" className="btn ghost small" disabled={past.current.length === 0} onClick={undo}>Deshacer</button>
          </div>
          {live && <ShareRow name="Portafolio" url={portfolioLink()} />}
          <details>
            <summary>Más opciones</summary>
            <div className="pa-bar">
              <button type="button" className="btn ghost small" disabled={future.current.length === 0} onClick={redo}>Rehacer</button>
              <button type="button" className="btn ghost small" disabled={!changed} onClick={discard}>Descartar cambios</button>
              <Link className="btn ghost small" to="/centro/portafolio/vista">Vista previa</Link>
              <a className="btn ghost small" href="/?yo=1" target="_blank" rel="noreferrer">Página pública</a>
              {live && <button type="button" className="btn ghost small" onClick={() => void unpublish()}>Ocultar página</button>}
            </div>
          </details>
        </div>
      <div className="pa-tabs" role="group" aria-label="Qué editar">
        {TABS.map(([k, n]) => <button key={k} type="button" className={`chip-btn${view === k ? ' on' : ''}`} aria-pressed={view === k} onClick={() => setView(k)}>{n}</button>)}
      </div>

      {view === 'portada' && <HeroEditor f={f} onType={(type) => setF((x) => ({ ...x, site: { ...x.site, type } }))} onChange={(hero) => setF((x) => ({ ...x, hero, site: { ...x.site, accent: accentFor(x.hero.style, hero.style, x.site.accent) } }))} onUpload={uploadHero} uploading={!!up} works={(items ?? []).filter((i) => i.is_published && i.media_path).sort((a, b) => Number(b.media_kind === 'video') - Number(a.media_kind === 'video')).map((i) => ({ path: i.media_path as string, name: `${i.media_kind === 'video' ? 'Video · ' : ''}${i.title}`, ai: i.description === AI_TAG }))} />}
      {view === 'secciones' && (
        <section className="card form">
          <h2>Mini tags en tu página</h2>
          <p className="muted">Ponlos en cualquier sección, encima de tu página de verdad. En el teléfono y en la computadora pueden ir en lugares distintos.</p>
          <button type="button" className="btn pink" disabled={!open} onClick={() => setStage(true)}>{f.site.tags.length ? `Mover mis tags (${f.site.tags.length})` : 'Poner mini tags'}</button>
        </section>
      )}
      {stage && open && <TagStage f={f} onChange={(fn) => setF((x) => ({ ...x, site: fn(x.site) }))} onClose={() => { setStage(false); setView('secciones'); }} />}
      {view === 'secciones' && <SectionsEditor site={f.site} onChange={(site) => setF((x) => ({ ...x, site }))} />}
      {view === 'fotos' && <>

      <h2 className="ov-h">Colecciones y videos</h2>
      <p className="muted">Toca una colección para ver sus fotos y toca una foto para editarla. Máx. {MAX_MB} MB por archivo.</p>
      {items === null ? <div className="skeleton" /> : <Muestras items={items} uploading={up} onUpload={(fs, into) => void upload(fs, into)} onChange={(id, p) => void change(id, p)} onMany={(cs) => void changeMany(cs)} onOrder={(n) => void reorder(n)} onDelete={(x) => void del(x)} />}
      <ProjectsEditor list={f.projects} uploading={!!up} onUpload={uploadHero} onChange={(projects) => setF((x) => ({ ...x, projects }))} />
      </>}

      {view === 'textos' && <form className="card form" onSubmit={(e) => e.preventDefault()}>
        <h2>Textos de la página</h2>
        <label>
          Nombre
          <input value={f.display_name} onChange={set('display_name')} />
        </label>
        <label>
          Frase principal
          <input value={f.headline} onChange={set('headline')} />
        </label>
        <label>
          Línea pequeña sobre el nombre (ej: UGC y dirección creativa)
          <input value={f.kicker} onChange={set('kicker')} />
        </label>
        <div>
          <span className="muted">Tu retrato (opcional)</span>
          {f.portrait && <img src={mediaUrl(f.portrait)} alt="Retrato" style={{ display: 'block', width: 120, borderRadius: 16, margin: '8px 0' }} />}
          <div className="pa-bar">
            <label className={`btn ghost small${up ? ' busy' : ''}`}>
              {f.portrait ? 'Cambiar retrato' : 'Subir retrato'}
              <input type="file" accept="image/*" hidden disabled={!!up} onChange={(e) => void uploadPortrait(e)} />
            </label>
            {f.portrait && <button type="button" className="btn ghost small" onClick={() => setF({ ...f, portrait: '' })}>Quitar</button>}
          </div>
        </div>
        <label>
          Especialidades (una por línea; salen en la cinta verde)
          <textarea rows={3} value={f.specialties} onChange={set('specialties')} />
        </label>
        <label>
          Lo que creo (una por línea: tipos de video o foto)
          <textarea rows={4} value={f.formats} onChange={set('formats')} />
        </label>
        <label>
          Qué hago (uno por línea)
          <textarea rows={4} value={f.services} onChange={set('services')} />
        </label>
        <label>
          Paquetes (uno por línea: Nombre | descripción | precio). El precio es opcional
          <textarea rows={4} value={f.packages} onChange={set('packages')} placeholder="Nombre | qué incluye | $100 USD" />
        </label>
        <label>
          Proceso (un paso por línea, en orden)
          <textarea rows={4} value={f.process} onChange={set('process')} />
        </label>
        <div>
          <span className="muted">Foto de Sobre mí</span>
          <img src={aboutPhotoUrl(f.about_photo)} alt="Foto de Sobre mí" style={{ display: 'block', width: 120, borderRadius: 16, margin: '8px 0' }} />
          <div className="pa-bar">
            <label className={`btn ghost small${up ? ' busy' : ''}`}>
              Cambiar foto
              <input type="file" accept="image/*" hidden disabled={!!up} onChange={(e) => void uploadPortrait(e, 'about_photo')} />
            </label>
            {f.about_photo && <button type="button" className="btn ghost small" onClick={() => setF({ ...f, about_photo: '' })}>Volver a la original</button>}
          </div>
        </div>
        <label>
          Sobre mí
          <textarea rows={4} value={f.bio} onChange={set('bio')} />
        </label>
        <label>
          Preguntas frecuentes: pregunta en la primera línea, respuesta debajo, y una línea en blanco entre cada una
          <textarea rows={6} value={f.faq} onChange={set('faq')} placeholder="Escribe solo lo que de verdad ofreces" />
        </label>
        <details className="pa-en">
          <summary>English version (for brands in English)</summary>
          <p className="muted">Tu portafolio tiene botón ES / EN. Lo que dejes vacío aquí se muestra en español.</p>
          <label>Headline<input value={f.en_headline} onChange={set('en_headline')} /></label>
          <label>Small line above your name<input value={f.en_kicker} onChange={set('en_kicker')} placeholder="UGC & creative direction" /></label>
          <label>Specialties (one per line, same order as Spanish)<textarea rows={3} value={f.en_specialties} onChange={set('en_specialties')} /></label>
          <label>What I create (one per line)<textarea rows={4} value={f.en_formats} onChange={set('en_formats')} /></label>
          <label>What I do (one per line)<textarea rows={4} value={f.en_services} onChange={set('en_services')} /></label>
          <label>Packages (Name | what's included | price)<textarea rows={4} value={f.en_packages} onChange={set('en_packages')} /></label>
          <label>Process (one step per line)<textarea rows={4} value={f.en_process} onChange={set('en_process')} /></label>
          <label>About me<textarea rows={4} value={f.en_bio} onChange={set('en_bio')} /></label>
          <label>FAQ (question, answer below, blank line between)<textarea rows={6} value={f.en_faq} onChange={set('en_faq')} /></label>
        </details>
        <label>
          Correo de contacto público
          <input type="email" value={f.contact_email} onChange={set('contact_email')} />
        </label>
        <label>
          Instagram
          <input value={f.instagram} onChange={set('instagram')} placeholder="@usuario" />
        </label>
        <label>
          TikTok
          <input value={f.tiktok} onChange={set('tiktok')} placeholder="@usuario" />
        </label>
      </form>}
    </>
  );
}

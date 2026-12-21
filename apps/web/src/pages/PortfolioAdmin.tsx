import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { aboutPhotoUrl, mediaUrl } from '../lib/portfolio';
import { EMPTY_FORM, formToRow, rowToForm, sig, type DraftForm, type SettingsRow } from '../lib/draft';
import './portfolio.css';

type Item = {
  id: string;
  title: string;
  description: string | null;
  brand_name: string | null;
  category: string | null;
  media_path: string | null;
  media_kind: 'video' | 'image' | null;
  sort_order: number;
  is_published: boolean;
};

const MAX_MB = 50;
const COLS = 'id,title,description,brand_name,category,media_path,media_kind,sort_order,is_published';

type Form = DraftForm;
const EMPTY: Form = EMPTY_FORM;

function ItemRow({ it, first, last, onChange, onMove, onDelete }: { it: Item; first: boolean; last: boolean; onChange: (id: string, p: Partial<Item>) => void; onMove: (id: string, d: -1 | 1) => void; onDelete: (it: Item) => void }) {
  const [t, setT] = useState(it.title);
  const [b, setB] = useState(it.brand_name ?? '');
  const [c, setC] = useState(it.category ?? '');
  const [d, setD] = useState(it.description ?? '');
  const flush = () => {
    const p: Partial<Item> = {};
    if (t.trim() && t.trim() !== it.title) p.title = t.trim();
    if (b.trim() !== (it.brand_name ?? '')) p.brand_name = b.trim() || null;
    if (c.trim() !== (it.category ?? '')) p.category = c.trim() || null;
    if (d.trim() !== (it.description ?? '')) p.description = d.trim() || null;
    if (Object.keys(p).length) onChange(it.id, p);
  };
  const src = it.media_path ? mediaUrl(it.media_path) : '';
  return (
    <div className="card pa-item">
      <div className="pa-thumb">
        {src && it.media_kind === 'video' && <video src={`${src}#t=0.1`} muted playsInline preload="metadata" />}
        {src && it.media_kind === 'image' && <img src={src} alt="" />}
      </div>
      <div className="form">
        <input value={t} onChange={(e) => setT(e.target.value)} onBlur={flush} placeholder="Título" aria-label="Título" />
        <input value={b} onChange={(e) => setB(e.target.value)} onBlur={flush} placeholder="Marca (solo si fue colaboración real)" aria-label="Marca" />
        <input value={c} onChange={(e) => setC(e.target.value)} onBlur={flush} placeholder="Categoría (ej. Perfumes)" aria-label="Categoría" />
        <textarea rows={2} value={d} onChange={(e) => setD(e.target.value)} onBlur={flush} placeholder="Descripción corta" aria-label="Descripción" />
        <div className="pa-actions">
          <label>
            <input type="checkbox" checked={it.is_published} onChange={(e) => onChange(it.id, { is_published: e.target.checked })} /> Publicado
          </label>
          <button type="button" className="btn ghost small" disabled={first} onClick={() => onMove(it.id, -1)} aria-label="Subir">↑</button>
          <button type="button" className="btn ghost small" disabled={last} onClick={() => onMove(it.id, 1)} aria-label="Bajar">↓</button>
          <button type="button" className="btn ghost small" onClick={() => onDelete(it)}>Borrar</button>
        </div>
      </div>
    </div>
  );
}

export function PortfolioAdmin() {
  const toast = useToast();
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
    const v = { ...EMPTY_FORM, ...d.content };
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
        cur = { ...EMPTY_FORM, ...d.content };
        revRef.current = d.rev;
      }
      fRef.current = cur;
      setFRaw(cur);
      setState('idle');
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

  async function uploadPortrait(e: ChangeEvent<HTMLInputElement>, field: 'portrait' | 'about_photo' = 'portrait') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Debe ser una foto', 'error');
    if (file.size > MAX_MB * 1024 * 1024) return toast(`Máximo ${MAX_MB} MB`, 'error');
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    setUp('retrato');
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${u.user.id}/portrait/${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type });
    setUp(null);
    if (error) return toast('No se pudo subir', 'error');
    setF((x) => ({ ...x, [field]: path }));
    toast('Foto subida. Quedó en tu borrador; publica para que se vea.');
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    let order = (items?.reduce((m, x) => Math.max(m, x.sort_order), -1) ?? -1) + 1;
    for (const file of files) {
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
      const safe = file.name.replace(/[^\w.-]+/g, '_');
      const path = `${u.user.id}/portfolio/${Date.now()}-${safe}`;
      const r = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type, upsert: false });
      if (r.error) {
        toast(`No se pudo subir ${file.name}`, 'error');
        continue;
      }
      const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Sin título';
      const ins = await supabase.from('portfolio_items').insert({ title, media_path: path, media_kind: kind, sort_order: order++, is_published: false });
      if (ins.error) {
        await supabase.storage.from('portfolio').remove([path]);
        toast('No se pudo guardar la pieza', 'error');
      }
    }
    setUp(null);
    await loadItems();
    toast('Listo. Ponle título y márcala "Publicado".');
  }

  async function change(id: string, p: Partial<Item>) {
    setItems((xs) => xs && xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
    const { error } = await supabase.from('portfolio_items').update(p).eq('id', id);
    if (error) {
      toast('No se pudo guardar', 'error');
      void loadItems();
    }
  }

  async function move(id: string, d: -1 | 1) {
    if (!items) return;
    const i = items.findIndex((x) => x.id === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    const re = next.map((x, k) => ({ ...x, sort_order: k }));
    setItems(re);
    const res = await Promise.all(re.map((x) => supabase.from('portfolio_items').update({ sort_order: x.sort_order }).eq('id', x.id)));
    if (res.some((r) => r.error)) {
      toast('No se pudo reordenar', 'error');
      void loadItems();
    }
  }

  async function del(it: Item) {
    if (!window.confirm(`¿Borrar "${it.title}" y su archivo? No se puede deshacer.`)) return;
    const { error } = await supabase.from('portfolio_items').delete().eq('id', it.id);
    if (error) return toast('No se pudo borrar', 'error');
    if (it.media_path) await supabase.storage.from('portfolio').remove([it.media_path]);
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
      <div className="pa-bar">
        <Link className="btn dark small" to="/centro/portafolio/vista">Ver vista previa</Link>
        <a className="btn ghost small" href="/" target="_blank" rel="noreferrer">Ver página pública</a>
      </div>

      <h2 className="ov-h">Muestras</h2>
      <p className="muted">Sube videos o fotos tuyos (máx. {MAX_MB} MB cada uno). Aparecen en la página solo cuando marcas "Publicado".</p>
      <div className="pa-bar">
        <label className={`btn pink${up ? ' busy' : ''}`}>
          {up ? `Subiendo ${up}…` : 'Subir video o foto'}
          <input type="file" accept="video/*,image/*" multiple hidden disabled={!!up} onChange={(e) => void upload(e)} />
        </label>
      </div>
      <div className="pa-grid">
        {items === null && <div className="skeleton" />}
        {items?.length === 0 && <p className="muted">Aún no hay muestras. Sube solo trabajo real tuyo.</p>}
        {items?.map((it, i) => (
          <ItemRow key={it.id} it={it} first={i === 0} last={i === items.length - 1} onChange={(id, p) => void change(id, p)} onMove={(id, d) => void move(id, d)} onDelete={(x) => void del(x)} />
        ))}
      </div>

      <form className="card form" onSubmit={(e) => e.preventDefault()} style={{ marginTop: 22 }}>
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
          Especialidades (una por línea; salen como chips, tarjetas numeradas y cinta)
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
          Paquetes (uno por línea: Nombre | descripción). Sin precios si no quieres
          <textarea rows={4} value={f.packages} onChange={set('packages')} placeholder="Nombre | qué incluye" />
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
          <label>Packages (Name | what's included)<textarea rows={4} value={f.en_packages} onChange={set('en_packages')} /></label>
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
        <div className="pa-draft" style={{ display: "grid", gap: 10, marginTop: 6 }}>
          <p className="muted" role="status">{label}</p>
          {state === 'conflict' && (
            <button type="button" className="btn dark small" onClick={() => void reloadDraft()}>
              Cargar la versión más reciente
            </button>
          )}
          <div className="pa-bar">
            <button type="button" className="btn ghost small" disabled={past.current.length === 0} onClick={undo}>Deshacer</button>
            <button type="button" className="btn ghost small" disabled={future.current.length === 0} onClick={redo}>Rehacer</button>
            <button type="button" className="btn ghost small" disabled={!changed} onClick={discard}>Descartar cambios</button>
          </div>
          <div className="pa-bar">
            <button type="button" className={`btn pink${busy ? ' busy' : ''}`} disabled={busy || state === 'conflict' || (live && !changed)} onClick={() => void publish()}>
              {live ? 'Actualizar página' : 'Publicar'}
            </button>
            {live && (
              <button type="button" className="btn ghost small" onClick={() => void unpublish()}>Ocultar página</button>
            )}
          </div>
        </div>
      </form>
    </>
  );
}

import { SALE } from '../lib/edicion';
import { portfolioLink } from '../lib/share';
import { me, sign } from '../lib/yo';
import { solidLogo, solidPath } from '../lib/logo';
import { shrinkImage } from '../lib/shrink';
import { Link, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { mediaUrl } from '../lib/portfolio';
import { problems, renderEmail, type Design, type Draft } from '../lib/emailhtml';
import { Composer, type Spec } from '../components/Composer';
import './emailstudio.css';

const STATUS: Record<string, string> = {
  draft: 'Borrador',
  pending_review: 'Pendiente de revisión',
  approved: 'Aprobado',
  scheduled: 'Programado',
  sent: 'Enviado',
  delivered: 'Entregado',
  opened: 'Abierto',
  replied: 'Respondido',
  bounced: 'Rebotado',
  failed: 'Fallido',
  archived: 'Archivado'
};
const EDITABLE = ['draft', 'pending_review', 'approved'];
const MAX_MB = 20;
const SAVE_COLS =
  'to_email,brand_name,contact_name,from_name,from_email,reply_to,subject,preheader,greeting,body,cta_text,cta_url,signature,language,design,follow_up_on,status,approved_at,brand_id';
const COLS = `id,${SAVE_COLS},test_sent_at,updated_at`;

const STARTER_BODY =
  "I've been looking at [Brand] and I already have an idea I'd genuinely enjoy creating with [product]. I'm starting my UGC journey, but I'm putting a lot of care into building content that feels natural, useful and true to everyday life.\n\n[Idea concreta: qué video harías, cómo, para quién]\n\n[Algo específico de la marca que te gusta]\n\nIf it sounds interesting, I'd love to chat. No pressure at all.";

type Row = Draft & { brand_id?: string | null };
type Version = { id: string; created_at: string; snapshot: Partial<Row> };
type Brand = { id: string; name: string };
type Contact = { id: string; brand_id: string; full_name: string | null; email: string | null };
type Img = { name: string; path: string };

const stamp = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function EmailStudio() {
  const toast = useToast();
  const [uid, setUid] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'open' | 'all' | 'archived'>('open');
  const [d, setD] = useState<Row | null>(null);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
  const [savedAt, setSavedAt] = useState('');
  const [view, setView] = useState<'phone' | 'desktop'>('phone');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [imgs, setImgs] = useState<Img[]>([]);
  const [composing, setComposing] = useState(false);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [up, setUp] = useState(false);
  const [busy, setBusy] = useState('');
  const dirty = useRef(false);
  const lastSnap = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const loadRows = useCallback(async () => {
    const { data } = await supabase.from('email_drafts').select(COLS).order('updated_at', { ascending: false });
    setRows((data as Row[] | null) ?? []);
  }, []);

  const loadImgs = useCallback(async (u: string) => {
    const { data } = await supabase.storage.from('portfolio').list(`${u}/email`, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
    setImgs((data ?? []).filter((f) => f.name && !f.name.startsWith('.')).map((f) => ({ name: f.name, path: `${u}/email/${f.name}` })));
  }, []);

  useEffect(() => {
    void (async () => {
      const { data: u } = await supabase.auth.getUser();
      const id = u.user?.id ?? '';
      setUid(id);
      void loadRows();
      if (id) void loadImgs(id);
      const [b, c] = await Promise.all([
        supabase.from('brands').select('id,name').order('name'),
        supabase.from('brand_contacts').select('id,brand_id,full_name,email')
      ]);
      setBrands((b.data as Brand[] | null) ?? []);
      setContacts((c.data as Contact[] | null) ?? []);
    })();
  }, [loadRows, loadImgs]);

  // Llega desde Marcas con un borrador ya preparado.
  const [params, setParams] = useSearchParams();
  const wantId = params.get('d');
  useEffect(() => {
    if (!wantId || !rows) return;
    const r = rows.find((x) => x.id === wantId);
    if (r) open(r);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantId, rows]);

  const locked = !!d && !EDITABLE.includes(d.status);

  // Autoguardado: cada cambio se guarda solo. Cada ~5 min guarda además una versión anterior.
  useEffect(() => {
    if (!d || !dirty.current) return;
    clearTimeout(timer.current);
    setSaved('saving');
    timer.current = setTimeout(() => {
      void (async () => {
        const payload: Record<string, unknown> = {};
        for (const k of SAVE_COLS.split(',')) payload[k] = (d as unknown as Record<string, unknown>)[k] ?? null;
        const { error } = await supabase.from('email_drafts').update(payload).eq('id', d.id);
        if (error) {
          setSaved('err');
          return;
        }
        dirty.current = false;
        setSaved('ok');
        setSavedAt(new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }));
        setRows((r) => (r ? r.map((x) => (x.id === d.id ? { ...x, ...d, updated_at: new Date().toISOString() } : x)) : r));
        if (Date.now() - lastSnap.current > 5 * 60 * 1000) {
          lastSnap.current = Date.now();
          await supabase.from('email_versions').insert({ draft_id: d.id, snapshot: payload });
        }
      })();
    }, 900);
    return () => clearTimeout(timer.current);
  }, [d]);

  function edit(p: Partial<Row>) {
    if (!d || locked) return;
    dirty.current = true;
    const back = d.status === 'approved' || d.status === 'pending_review' ? { status: 'draft', approved_at: null } : {};
    setD({ ...d, ...back, ...p });
  }
  const editDesign = (p: Partial<Design>) => d && edit({ design: { ...(d.design ?? {}), ...p } });

  async function flush() {
    if (d && dirty.current) {
      clearTimeout(timer.current);
      const payload: Record<string, unknown> = {};
      for (const k of SAVE_COLS.split(',')) payload[k] = (d as unknown as Record<string, unknown>)[k] ?? null;
      await supabase.from('email_drafts').update(payload).eq('id', d.id);
      dirty.current = false;
    }
  }

  async function close() {
    await flush();
    setD(null);
    setVersions(null);
    void loadRows();
  }

  async function create() {
    const { data: s } = await supabase.from('portfolio_settings').select('contact_email,socials').maybeSingle();
    const st = s as { contact_email: string | null; socials: { instagram?: string; tiktok?: string } | null } | null;
    const design: Design = {
      heroWidth: 100,
      heroAlign: 'left',
      radius: 12,
      accent: '#33452F',
      bg: '#F9F7F2',
      portfolioUrl: portfolioLink(),
      instagram: st?.socials?.instagram ?? '',
      tiktok: st?.socials?.tiktok ?? '',
      showSocials: true,
      extras: []
    };
    const { data, error } = await supabase
      .from('email_drafts')
      .insert({
        status: 'draft',
        language: 'en',
        from_name: me().brand,
        reply_to: st?.contact_email ?? null,
        subject: '',
        greeting: 'Hi [Name],',
        body: STARTER_BODY,
        cta_text: '',
        signature: sign(),
        design
      })
      .select(COLS)
      .single();
    if (error || !data) return toast('No se pudo crear el borrador', 'error');
    lastSnap.current = 0;
    setSaved('idle');
    setD(data as Row);
    void loadRows();
  }

  function open(r: Row) {
    lastSnap.current = 0;
    setSaved('idle');
    setVersions(null);
    setD(r);
  }

  async function duplicate(r: Row) {
    await flush();
    const copy: Record<string, unknown> = {};
    for (const k of SAVE_COLS.split(',')) copy[k] = (r as unknown as Record<string, unknown>)[k] ?? null;
    copy.status = 'draft';
    copy.approved_at = null;
    copy.subject = `${r.subject ?? ''}`.trim() ? `${r.subject} (copia)` : '';
    const { data, error } = await supabase.from('email_drafts').insert(copy).select(COLS).single();
    if (error || !data) return toast('No se pudo duplicar', 'error');
    toast('Copia creada como borrador');
    setVersions(null);
    setD(data as Row);
    void loadRows();
  }

  async function setStatus(status: string) {
    if (!d) return;
    await flush();
    if (status === 'approved') {
      const pr = problems(d);
      if (pr.block.length) return toast(pr.block[0], 'error');
    }
    const patch: Partial<Row> = { status, approved_at: status === 'approved' ? new Date().toISOString() : null };
    const { error } = await supabase.from('email_drafts').update({ status, approved_at: patch.approved_at, ...(status === 'archived' ? { archived_at: new Date().toISOString(), follow_up_on: null } : {}) }).eq('id', d.id);
    if (error) return toast('No se pudo cambiar el estado', 'error');
    await supabase.from('email_versions').insert({ draft_id: d.id, snapshot: { ...d, ...patch } });
    setD({ ...d, ...patch, ...(status === 'archived' ? { follow_up_on: null } : {}) });
    toast(status === 'approved' ? 'Aprobado. Todavía no se envía nada.' : `Estado: ${STATUS[status]}`);
  }

  async function call(action: 'test' | 'send' | 'sync', id?: string): Promise<Record<string, unknown> | null> {
    const { data, error } = await supabase.functions.invoke('email', { body: { action, id } });
    if (error) {
      let msg = error.message;
      try {
        const ctx = (error as { context?: Response }).context;
        if (ctx) msg = ((await ctx.json()) as { error?: string }).error ?? msg;
      } catch {
        /* sin detalle */
      }
      toast(msg, 'error');
      return null;
    }
    return data as Record<string, unknown>;
  }

  async function sendTest() {
    if (!d) return;
    await flush();
    setBusy('test');
    const r = await call('test', d.id);
    setBusy('');
    if (r) {
      toast(`Prueba enviada a ${String(r.to)}`);
      setD({ ...d, test_sent_at: new Date().toISOString() });
    }
  }

  /** Edición que se vende: el correo sale desde el correo de ella. Se abre ya escrito y se anota como enviado si ella lo confirma. */
  async function byMail() {
    if (!d) return;
    await flush();
    const text = [d.greeting, d.body, d.cta_text && d.cta_url ? `${d.cta_text}: ${d.cta_url}` : '', d.signature].filter(Boolean).join('\n\n');
    window.location.href = `mailto:${encodeURIComponent(d.to_email ?? '')}?subject=${encodeURIComponent(d.subject ?? '')}&body=${encodeURIComponent(text)}`;
    await new Promise((r) => setTimeout(r, 1200));
    if (!window.confirm('¿Ya lo enviaste desde tu correo? Así lo anoto y te recuerdo dar seguimiento.')) return;
    const at = new Date().toISOString();
    const { error } = await supabase.from('email_drafts').update({ status: 'sent', sent_at: at }).eq('id', d.id);
    if (error) return toast('No se pudo anotar. Prueba otra vez.', 'error');
    setD({ ...d, status: 'sent' });
    toast('Anotado como enviado.');
  }

  async function sendNow() {
    if (!d) return;
    await flush();
    if (!window.confirm(`¿Enviar ahora a ${d.to_email}?\n\nAsunto: ${d.subject}\n\nEsto no se puede deshacer.`)) return;
    setBusy('send');
    const r = await call('send', d.id);
    setBusy('');
    if (r) {
      toast('Enviado');
      setD({ ...d, status: 'sent' });
      void loadRows();
    }
  }

  async function syncStates() {
    setBusy('sync');
    const r = await call('sync');
    setBusy('');
    if (r) {
      toast(Number(r.changed) > 0 ? `${String(r.changed)} correo(s) actualizados` : 'Sin cambios');
      void loadRows();
    }
  }

  async function markReplied() {
    if (!d) return;
    const { error } = await supabase.from('email_drafts').update({ status: 'replied', follow_up_on: null }).eq('id', d.id);
    if (error) return toast('No se pudo cambiar', 'error');
    setD({ ...d, status: 'replied', follow_up_on: null });
    toast('Marcado como respondido. Sin más seguimientos.');
  }

  async function loadVersions() {
    if (!d) return;
    const { data } = await supabase.from('email_versions').select('id,created_at,snapshot').eq('draft_id', d.id).order('created_at', { ascending: false }).limit(20);
    setVersions((data as Version[] | null) ?? []);
  }

  async function saveVersion() {
    if (!d) return;
    await flush();
    const payload: Record<string, unknown> = {};
    for (const k of SAVE_COLS.split(',')) payload[k] = (d as unknown as Record<string, unknown>)[k] ?? null;
    await supabase.from('email_versions').insert({ draft_id: d.id, snapshot: payload });
    toast('Versión guardada');
    void loadVersions();
  }

  function restore(v: Version) {
    if (!d || locked) return;
    const s = v.snapshot;
    edit({
      to_email: s.to_email ?? null,
      brand_name: s.brand_name ?? null,
      contact_name: s.contact_name ?? null,
      from_name: s.from_name ?? null,
      from_email: s.from_email ?? null,
      reply_to: s.reply_to ?? null,
      subject: s.subject ?? '',
      preheader: s.preheader ?? '',
      greeting: s.greeting ?? '',
      body: s.body ?? '',
      cta_text: s.cta_text ?? '',
      cta_url: s.cta_url ?? '',
      signature: s.signature ?? '',
      language: s.language ?? 'en',
      design: s.design ?? {}
    });
    toast('Versión recuperada');
  }

  async function upload(e: ChangeEvent<HTMLInputElement>, asLogo = false) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || !uid) return;
    setUp(true);
    for (let f of files) {
      if (!f.type.startsWith('image/')) {
        toast(`${f.name}: solo fotos`, 'error');
        continue;
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        toast(`${f.name}: máximo ${MAX_MB} MB`, 'error');
        continue;
      }
      // Un logo de fondo transparente lleva su fondo dentro: así se lee también en modo oscuro.
      const solid = asLogo ? await solidLogo(f).catch(() => null) : null;
      f = solid ? new File([solid], `${f.name.replace(/\.[^.]+$/, '')}.png`, { type: 'image/png' }) : await shrinkImage(f, 1400);
      const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${uid}/email/${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from('portfolio').upload(path, f, { contentType: f.type });
      if (error) toast(`${f.name}: no se pudo subir`, 'error');
      else if (asLogo) editDesign({ logo: path });
    }
    setUp(false);
    void loadImgs(uid);
  }

  async function pickLogo(path: string) {
    if (d?.design?.logo === path) return editDesign({ logo: '' });
    editDesign({ logo: path });
    const solid = await solidPath(path, 'email').catch(() => path);
    if (solid === path) return;
    editDesign({ logo: solid });
    if (uid) void loadImgs(uid);
  }

  async function saveComposition(blob: Blob, spec: Spec) {
    if (!d || !uid) return;
    const path = `${uid}/email/comp-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from('portfolio').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error('No se pudo guardar la imagen');
    const comps = [...(d.design?.comps ?? []).filter((c) => c.path !== d.design?.hero), { path, spec }].slice(-20);
    editDesign({ hero: path, heroWidth: 100, comps });
    setComposing(false);
    void loadImgs(uid);
    toast('Foto guardada en el correo');
  }

  async function delImg(i: Img) {
    if (!window.confirm('¿Borrar esta foto de la biblioteca? Los correos que la usen se quedan sin ella.')) return;
    const { error } = await supabase.storage.from('portfolio').remove([i.path]);
    if (error) return toast('No se pudo borrar', 'error');
    void loadImgs(uid);
  }

  const html = useMemo(() => (d ? renderEmail(d, mediaUrl) : ''), [d]);
  const pr = useMemo(() => (d ? problems(d) : { block: [], warn: [] }), [d]);

  const list = (rows ?? []).filter((r) => (filter === 'all' ? true : filter === 'archived' ? r.status === 'archived' : r.status !== 'archived'));
  const brandContacts = d?.brand_id ? contacts.filter((c) => c.brand_id === d.brand_id) : [];
  const g = d?.design ?? {};

  if (!d) {
    return (
      <>
        <h1 className="h1">Email Studio</h1>
        <p className="lead">Todo empieza como borrador. Nada se envía sin que lo apruebes tú.</p>
        <div className="actions" style={{ marginBottom: 12 }}>
          <button className="btn pink" onClick={() => void create()}>Nuevo borrador</button>
          {!SALE && <button className={`btn ghost${busy === 'sync' ? ' busy' : ''}`} onClick={() => void syncStates()}>Actualizar estados</button>}
        </div>
        {!SALE && <Link className="card doc-mails" to="/centro/cobros/correos"><b>Correos a clientes</b><span className="muted">Contrato, factura y gracias por el pago</span></Link>}
        <div className="es-filter">
          {([['open', 'Activos'], ['all', 'Todos'], ['archived', 'Archivados']] as const).map(([k, l]) => (
            <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {rows === null && <div className="skeleton" />}
        {rows && list.length === 0 && <p className="muted">No hay correos aquí. Crea tu primer borrador.</p>}
        <div className="es-list">
          {list.map((r) => (
            <button key={r.id} className="es-row card" onClick={() => open(r)}>
              <span className={`es-st st-${r.status}`}>{STATUS[r.status] ?? r.status}</span>
              <b>{r.subject?.trim() || 'Sin asunto'}</b>
              <span className="muted">{[r.brand_name, r.to_email].filter(Boolean).join(' · ') || 'Sin destinatario'}</span>
              <span className="muted">{stamp(r.updated_at)}{r.follow_up_on && r.status !== 'archived' ? ` · seguimiento ${r.follow_up_on}` : ''}</span>
            </button>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="es-top">
        <button className="btn ghost small" onClick={() => void close()}>← Correos</button>
        <span className={`es-st st-${d.status}`}>{STATUS[d.status] ?? d.status}</span>
        <span className={`es-save ${saved}`} role="status" aria-live="polite">
          {saved === 'saving' && 'Guardando…'}
          {saved === 'ok' && `Guardado ${savedAt}`}
          {saved === 'err' && 'No se pudo guardar. Reintenta.'}
        </span>
      </div>

      {locked && <p className="es-note">Este correo ya salió ({STATUS[d.status]}). No se edita: duplícalo para escribir otro.</p>}

      <div className="es-grid">
        <fieldset className="es-form" disabled={locked}>
          <details open className="card">
            <summary>Destinatario</summary>
            <label>Marca
              <select value={d.brand_id ?? ''} onChange={(e) => {
                const b = brands.find((x) => x.id === e.target.value);
                edit({ brand_id: b?.id ?? null, brand_name: b?.name ?? d.brand_name });
              }}>
                <option value="">— escribir a mano —</option>
                {brands.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
              </select>
            </label>
            <label>Nombre de la marca<input value={d.brand_name ?? ''} onChange={(e) => edit({ brand_name: e.target.value })} /></label>
            {brandContacts.length > 0 && (
              <label>Contacto guardado
                <select value="" onChange={(e) => {
                  const c = brandContacts.find((x) => x.id === e.target.value);
                  if (c) edit({ contact_name: c.full_name, to_email: c.email });
                }}>
                  <option value="">— elegir —</option>
                  {brandContacts.map((c) => (<option key={c.id} value={c.id}>{c.full_name ?? c.email}</option>))}
                </select>
              </label>
            )}
            <label>Nombre del contacto<input value={d.contact_name ?? ''} onChange={(e) => edit({ contact_name: e.target.value })} /></label>
            <label>Correo del contacto<input type="email" inputMode="email" value={d.to_email ?? ''} onChange={(e) => edit({ to_email: e.target.value.trim() })} /></label>
          </details>

          <details open className="card">
            <summary>Remitente y asunto</summary>
            <label>Nombre del remitente<input value={d.from_name ?? ''} onChange={(e) => edit({ from_name: e.target.value })} /></label>
            <label hidden={SALE}>Correo del remitente (el dominio verificado en Resend)<input type="email" inputMode="email" value={d.from_email ?? ''} onChange={(e) => edit({ from_email: e.target.value.trim() })} /></label>
            <label>Reply-to (donde te contestan)<input type="email" inputMode="email" value={d.reply_to ?? ''} onChange={(e) => edit({ reply_to: e.target.value.trim() })} /></label>
            <label>Asunto<input value={d.subject ?? ''} onChange={(e) => edit({ subject: e.target.value })} /></label>
            <label>Preheader (línea que se ve junto al asunto)<input value={d.preheader ?? ''} onChange={(e) => edit({ preheader: e.target.value })} /></label>
            <label>Idioma
              <select value={d.language ?? 'en'} onChange={(e) => edit({ language: e.target.value })}>
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
            </label>
          </details>

          <details open className="card">
            <summary>Texto</summary>
            <label>Saludo<input value={d.greeting ?? ''} onChange={(e) => edit({ greeting: e.target.value })} /></label>
            <label>Mensaje (línea en blanco = nuevo párrafo)<textarea rows={12} value={d.body ?? ''} onChange={(e) => edit({ body: e.target.value })} /></label>
            <label>Texto del botón (opcional)<input value={d.cta_text ?? ''} onChange={(e) => edit({ cta_text: e.target.value })} /></label>
            <label>Enlace del botón<input inputMode="url" value={d.cta_url ?? ''} onChange={(e) => edit({ cta_url: e.target.value.trim() })} placeholder="https://" /></label>
            <label>Firma<textarea rows={3} value={d.signature ?? ''} onChange={(e) => edit({ signature: e.target.value })} /></label>
          </details>

          <details open className="card">
            <summary>Imágenes</summary>
            <p className="muted">Sube fotos y tócalas para ponerlas. Van incrustadas en el correo, no como adjuntos.</p>
            <div className="pa-bar">
              <label className={`btn pink small${up ? ' busy' : ''}`}>
                {up ? 'Subiendo…' : 'Subir fotos'}
                <input type="file" accept="image/*" multiple hidden disabled={up || locked} onChange={(e) => void upload(e)} />
              </label>
              <label className={`btn small${up ? ' busy' : ''}`}>
                Subir logo
                <input type="file" accept="image/*" hidden disabled={up || locked} onChange={(e) => void upload(e, true)} />
              </label>
              <button type="button" className="btn small" disabled={locked} onClick={() => setComposing(true)}>Foto con capas</button>
            </div>
            {g.logo && (
              <>
                <label>Tamaño del logo: {g.logoWidth ?? 140}px
                  <input type="range" min={40} max={400} step={10} value={g.logoWidth ?? 140} onChange={(e) => editDesign({ logoWidth: Number(e.target.value) })} />
                </label>
                <label>Posición del logo
                  <select value={g.logoAlign ?? 'left'} onChange={(e) => editDesign({ logoAlign: e.target.value as 'left' | 'center' })}>
                    <option value="left">Izquierda</option>
                    <option value="center">Centro</option>
                  </select>
                </label>
              </>
            )}
            <div className="es-imgs">
              {imgs.length === 0 && <p className="muted">Aún no hay fotos.</p>}
              {imgs.map((i) => (
                <figure key={i.path}>
                  <img src={mediaUrl(i.path)} alt="" loading="lazy" />
                  <div>
                    <button type="button" className={g.logo === i.path ? 'on' : ''} onClick={() => void pickLogo(i.path)}>Logo</button>
                    <button type="button" className={g.hero === i.path ? 'on' : ''} onClick={() => editDesign({ hero: g.hero === i.path ? '' : i.path })}>Principal</button>
                    <button type="button" className={(g.extras ?? []).includes(i.path) ? 'on' : ''} onClick={() => {
                      const ex = g.extras ?? [];
                      editDesign({ extras: ex.includes(i.path) ? ex.filter((x) => x !== i.path) : [...ex, i.path] });
                    }}>Extra</button>
                    <button type="button" onClick={() => void delImg(i)}>Borrar</button>
                  </div>
                </figure>
              ))}
            </div>
            <label>Ancho de la foto principal: {g.heroWidth ?? 100}%
              <input type="range" min={30} max={100} step={5} value={g.heroWidth ?? 100} onChange={(e) => editDesign({ heroWidth: Number(e.target.value) })} />
            </label>
            <label>Posición de la foto principal
              <select value={g.heroAlign ?? 'left'} onChange={(e) => editDesign({ heroAlign: e.target.value as 'left' | 'center' })}>
                <option value="left">Izquierda</option>
                <option value="center">Centro</option>
              </select>
            </label>
            <label>Esquinas redondeadas: {g.radius ?? 12}px
              <input type="range" min={0} max={40} step={2} value={g.radius ?? 12} onChange={(e) => editDesign({ radius: Number(e.target.value) })} />
            </label>
          </details>

          <details className="card">
            <summary>Estilo, enlaces y seguimiento</summary>
            <label>Color del botón y enlaces<input type="color" value={g.accent ?? '#33452F'} onChange={(e) => editDesign({ accent: e.target.value })} /></label>
            <label>Color de fondo<input type="color" value={g.bg ?? '#F9F7F2'} onChange={(e) => editDesign({ bg: e.target.value })} /></label>
            <label>Enlace público del portafolio<input inputMode="url" value={g.portfolioUrl ?? ''} onChange={(e) => editDesign({ portfolioUrl: e.target.value.trim() })} /></label>
            <label>Instagram<input value={g.instagram ?? ''} onChange={(e) => editDesign({ instagram: e.target.value.replace(/^@/, '').trim() })} /></label>
            <label>TikTok<input value={g.tiktok ?? ''} onChange={(e) => editDesign({ tiktok: e.target.value.replace(/^@/, '').trim() })} /></label>
            <label className="es-check"><input type="checkbox" checked={g.showSocials !== false} onChange={(e) => editDesign({ showSocials: e.target.checked })} /> Mostrar redes en el correo</label>
            <label>Fecha de seguimiento<input type="date" value={d.follow_up_on ?? ''} onChange={(e) => edit({ follow_up_on: e.target.value || null })} /></label>
          </details>
        </fieldset>

        <div className="es-side">
          <div className="es-toggle">
            <button className={view === 'phone' ? 'on' : ''} onClick={() => setView('phone')}>Teléfono</button>
            <button className={view === 'desktop' ? 'on' : ''} onClick={() => setView('desktop')}>Escritorio</button>
          </div>
          <div className="es-meta">
            <div><span className="muted">De:</span> {d.from_name || '—'} {d.from_email ? `<${d.from_email}>` : ''}</div>
            <div><span className="muted">Para:</span> {d.to_email || '—'}</div>
            <div><span className="muted">Asunto:</span> <b>{d.subject || '—'}</b></div>
          </div>
          <iframe className={`es-frame ${view}`} title="Vista previa del correo" sandbox="" srcDoc={html} />
        </div>
      </div>

      {pr.warn.length > 0 && <p className="es-note">{pr.warn.join(' · ')}</p>}
      {!locked && pr.block.length > 0 && <p className="es-note muted">Para aprobar falta: {pr.block.join(' · ')}.</p>}

      <div className="actions es-actions">
        {!SALE && EDITABLE.includes(d.status) && (
          <button className={`btn ghost${busy === 'test' ? ' busy' : ''}`} onClick={() => void sendTest()}>Enviar prueba a mi correo</button>
        )}
        {d.status === 'approved' && (
          <button className={`btn pink${busy === 'send' ? ' busy' : ''}`} onClick={() => (SALE ? void byMail() : void sendNow())}>{SALE ? 'Abrir en mi correo' : 'Enviar ahora'}</button>
        )}
        {['sent', 'delivered', 'opened'].includes(d.status) && <button className="btn ghost" onClick={() => void markReplied()}>Marcar respondido</button>}
        {d.status === 'draft' && <button className="btn dark" onClick={() => void setStatus('pending_review')}>Listo para revisar</button>}
        {(d.status === 'draft' || d.status === 'pending_review') && (
          <button className="btn pink" disabled={pr.block.length > 0} onClick={() => void setStatus('approved')}>Aprobar</button>
        )}
        {(d.status === 'approved' || d.status === 'pending_review') && <button className="btn ghost" onClick={() => void setStatus('draft')}>Volver a borrador</button>}
        <button className="btn ghost" onClick={() => void duplicate(d)}>Duplicar</button>
        {!locked && <button className="btn ghost" onClick={() => void saveVersion()}>Guardar versión</button>}
        <button className="btn ghost" onClick={() => void loadVersions()}>Versiones anteriores</button>
        {d.status !== 'archived' && <button className="btn ghost" onClick={() => { if (window.confirm('¿Archivar? Ya no saldrá como pendiente ni tendrá seguimiento.')) void setStatus('archived'); }}>Archivar</button>}
      </div>
      {d.status === 'approved' && <p className="es-note">{SALE ? 'Aprobado. Ábrelo en tu correo y envíalo desde ahí; después se marca como enviado.' : 'Aprobado. No sale nada hasta que toques "Enviar ahora".'}</p>}
      {d.test_sent_at && <p className="es-note muted">Última prueba enviada: {stamp(d.test_sent_at)}</p>}

      {versions && (
        <div className="card">
          <h2>Versiones anteriores</h2>
          {versions.length === 0 && <p className="muted">Aún no hay versiones.</p>}
          {versions.map((v) => (
            <div key={v.id} className="es-ver">
              <span>{stamp(v.created_at)} · {v.snapshot.subject?.trim() || 'Sin asunto'}</span>
              {!locked && <button className="btn ghost small" onClick={() => restore(v)}>Recuperar</button>}
            </div>
          ))}
        </div>
      )}
      {composing && d && (
        <Composer
          images={imgs}
          initial={(d.design?.comps ?? []).find((c) => c.path === d.design?.hero)?.spec as Spec | undefined}
          urlOf={mediaUrl}
          onSave={saveComposition}
          onClose={() => setComposing(false)}
        />
      )}
    </>
  );
}

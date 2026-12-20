import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { faqToText, handle, lines, mediaUrl, packagesToText, readContent, textToFaq, textToPackages, writeContent } from '../lib/portfolio';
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

type Form = {
  display_name: string;
  headline: string;
  bio: string;
  contact_email: string;
  instagram: string;
  tiktok: string;
  kicker: string;
  portrait: string;
  specialties: string;
  formats: string;
  services: string;
  packages: string;
  process: string;
  faq: string;
  is_published: boolean;
};
const EMPTY: Form = { display_name: '', headline: '', bio: '', contact_email: '', instagram: '', tiktok: '', kicker: '', portrait: '', specialties: '', formats: '', services: '', packages: '', process: '', faq: '', is_published: false };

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
  const [f, setF] = useState<Form>(EMPTY);
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    const { data } = await supabase.from('portfolio_items').select(COLS).order('sort_order').order('created_at');
    setItems((data as Item[] | null) ?? []);
  }, []);

  useEffect(() => {
    void loadItems();
    void supabase
      .from('portfolio_settings')
      .select('display_name,headline,bio,contact_email,socials,sections,is_published')
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const d = data as { display_name: string | null; headline: string | null; bio: string | null; contact_email: string | null; socials: { instagram?: string; tiktok?: string } | null; sections: unknown; is_published: boolean };
        const c = readContent(d.sections);
        setF({
          display_name: d.display_name ?? '',
          headline: d.headline ?? '',
          bio: d.bio ?? '',
          contact_email: d.contact_email ?? '',
          instagram: d.socials?.instagram ?? '',
          tiktok: d.socials?.tiktok ?? '',
          kicker: c.kicker,
          portrait: c.portrait,
          specialties: c.specialties.join('\n'),
          formats: c.formats.join('\n'),
          services: c.services.join('\n'),
          packages: packagesToText(c.packages),
          process: c.process.join('\n'),
          faq: faqToText(c.faq),
          is_published: d.is_published
        });
      });
  }, [loadItems]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setBusy(false);
      toast('Sesión vencida. Entra de nuevo.', 'error');
      return;
    }
    const { error } = await supabase.from('portfolio_settings').upsert(
      {
        owner_id: u.user.id,
        display_name: f.display_name.trim() || null,
        headline: f.headline.trim() || null,
        bio: f.bio.trim() || null,
        contact_email: f.contact_email.trim() || null,
        socials: { instagram: handle(f.instagram), tiktok: handle(f.tiktok) },
        sections: writeContent({ kicker: f.kicker.trim(), portrait: f.portrait, specialties: lines(f.specialties), formats: lines(f.formats), services: lines(f.services), packages: textToPackages(f.packages), process: lines(f.process), faq: textToFaq(f.faq) }),
        is_published: f.is_published
      },
      { onConflict: 'owner_id' }
    );
    setBusy(false);
    toast(error ? 'No se pudo guardar' : 'Guardado', error ? 'error' : undefined);
  }

  async function uploadPortrait(e: ChangeEvent<HTMLInputElement>) {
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
    setF((x) => ({ ...x, portrait: path }));
    toast('Retrato subido. Toca "Guardar textos" para aplicarlo.');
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

      <form className="card form" onSubmit={save} style={{ marginTop: 22 }}>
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
        <label>
          Sobre mí
          <textarea rows={4} value={f.bio} onChange={set('bio')} />
        </label>
        <label>
          Preguntas frecuentes: pregunta en la primera línea, respuesta debajo, y una línea en blanco entre cada una
          <textarea rows={6} value={f.faq} onChange={set('faq')} placeholder="Escribe solo lo que de verdad ofreces" />
        </label>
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
        <label>
          <span>
            <input type="checkbox" checked={f.is_published} onChange={(e) => setF({ ...f, is_published: e.target.checked })} /> Publicar mi portafolio
          </span>
        </label>
        <button className={`btn pink${busy ? ' busy' : ''}`}>Guardar textos</button>
      </form>
    </>
  );
}

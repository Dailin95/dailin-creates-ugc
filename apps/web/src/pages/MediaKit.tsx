import { me } from '../lib/yo';
import { shrinkImage } from '../lib/shrink';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { EMPTY, T, aboutOf, isVideo, lines, loadWorks, type Kit, type Lang, type Work } from '../lib/mediakit';
import { mediaUrl } from '../lib/portfolio';
import { mediaKitLink } from '../lib/share';
import { KitView } from '../components/KitView';
import { ShareRow } from '../components/ShareLinks';
import './mediakit.css';

const SUGGEST: Record<Lang, Partial<Kit>> = {
  es: {
    niches: 'Skincare y belleza\nBienestar y fitness\nTech y apps\nPerfumes',
    services: 'Videos UGC verticales para Reels y TikTok\nGuion, edición y subtítulos\nVersión en inglés',
    languages: 'Español (principal) · Inglés'
  },
  en: {
    niches: 'Skincare & beauty\nWellness & fitness\nTech & apps\nFragrance',
    services: 'Vertical UGC videos for Reels and TikTok\nScript, editing and captions\nSpanish and English versions',
    languages: 'Spanish (native) · English'
  }
};

const MAX_MB = 50;

export function MediaKit() {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>('es');
  const [name, setName] = useState(me().brand);
  const [kit, setKit] = useState<Kit>(EMPTY);
  const [id, setId] = useState<string | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  useEffect(() => { void loadWorks().then(setWorks); }, []);
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (l: Lang) => {
    setReady(false);
    const [k, p] = await Promise.all([
      supabase.from('media_kits').select('id,title,content,is_published').eq('language', l).maybeSingle(),
      supabase.from('portfolio_settings').select('display_name,headline,bio,contact_email').maybeSingle()
    ]);
    const port = p.data as { display_name: string | null; headline: string | null; bio: string | null; contact_email: string | null } | null;
    if (k.data) {
      const row = k.data as { id: string; title: string; content: Partial<Kit>; is_published: boolean };
      setId(row.id);
      setLive(row.is_published);
      setName(row.title);
      setKit({ ...EMPTY, ...row.content });
    } else {
      setId(null);
      setLive(false);
      setName(port?.display_name || me().brand);
      setKit({
        ...EMPTY,
        ...(l === 'es' ? { intro: [port?.headline, port?.bio].filter(Boolean).join(' ') } : {}),
        ...SUGGEST[l],
        email: port?.contact_email ?? ''
      });
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void load(lang);
  }, [lang, load]);

  const up = (p: Partial<Kit>) => setKit((k) => ({ ...k, ...p }));
  const [uploading, setUploading] = useState(false);

  async function addMedia(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return toast('Sesión vencida. Entra de nuevo.', 'error');
    setUploading(true);
    const added: string[] = [];
    for (let file of files) {
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        toast(`${file.name}: solo foto o video`, 'error');
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast(`${file.name} pesa más de ${MAX_MB} MB. Expórtalo más liviano e inténtalo otra vez.`, 'error');
        continue;
      }
      file = await shrinkImage(file, 1600);
      const path = `${u.user.id}/mediakit/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
      const r = await supabase.storage.from('portfolio').upload(path, file, { contentType: file.type, upsert: false });
      if (r.error) toast(`No se pudo subir ${file.name}`, 'error');
      else added.push(path);
    }
    setUploading(false);
    if (added.length) {
      setKit((k) => ({ ...k, media: [...(k.media ?? []), ...added] }));
      toast('Subido. Toca Guardar para dejarlo en tu media kit.');
    }
  }

  async function removeMedia(path: string) {
    if (!window.confirm('¿Quitar este archivo del media kit?')) return;
    setKit((k) => ({ ...k, media: (k.media ?? []).filter((m) => m !== path) }));
    // Los del portafolio siguen allá: solo se quitan del kit.
    if (path.includes('/mediakit/')) await supabase.storage.from('portfolio').remove([path]);
    toast('Quitado. Toca Guardar para confirmar.');
  }

  /** Guarda el kit. `show` lo publica (true), lo oculta (false) o lo deja como estaba. */
  async function store(show = live) {
    setBusy(true);
    const payload = { title: name.trim() || 'Media kit', language: lang, content: kit, is_published: show };
    const res = id ? await supabase.from('media_kits').update(payload).eq('id', id).select('id').single() : await supabase.from('media_kits').insert(payload).select('id').single();
    setBusy(false);
    if (res.error) return toast('No se pudo guardar', 'error');
    setId((res.data as { id: string }).id);
    setLive(show);
    toast(show !== live ? (show ? 'Publicado. Ya puedes copiar tu link.' : 'Tu media kit ya no es público.') : show ? 'Guardado. Ya se ve en tu link.' : 'Media kit guardado');
  }

  function save(e: FormEvent) {
    e.preventDefault();
    void store();
  }

  function hide() {
    if (window.confirm('¿Ocultar este media kit? El link que ya mandaste dejará de mostrarlo.')) void store(false);
  }

  function asText(): string {
    const t = T[lang];
    const out = [name, kit.intro];
    const sec = (h: string, body: string[]) => {
      if (body.length) out.push('', h.toUpperCase(), ...body);
    };
    sec(t.niches, lines(kit.niches).map((x) => `• ${x}`));
    sec(t.services, lines(kit.services).map((x) => `• ${x}`));
    sec(t.languages, lines(kit.languages));
    sec(t.audience, lines(kit.audience));
    sec(t.rates, lines(kit.rates));
    sec(t.contact, [kit.email, kit.instagram && `Instagram: ${kit.instagram}`, kit.tiktok && `TikTok: ${kit.tiktok}`].filter(Boolean) as string[]);
    return out.filter((x, i) => x !== '' || i > 0).join('\n');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(asText());
      toast('Texto copiado');
    } catch {
      toast('No pude copiar. Usa "Imprimir / PDF".', 'error');
    }
  }

  return (
    <>
      <h1 className="h1">Media Kit</h1>
      <p className="lead">Tu presentación para marcas. Solo aparece lo que llenes: nada se inventa.</p>

      <div className="actions" style={{ marginBottom: 12 }}>
        <button type="button" className={`btn small ${lang === 'es' ? 'pink' : 'ghost'}`} onClick={() => setLang('es')}>
          Español
        </button>
        <button type="button" className={`btn small ${lang === 'en' ? 'pink' : 'ghost'}`} onClick={() => setLang('en')}>
          English
        </button>
      </div>

      {!ready && <div className="skeleton" />}
      {ready && (
        <section className="card" aria-label="Link del media kit">
          {live ? (
            <>
              <ShareRow name="Media kit" url={mediaKitLink()} />
              <button type="button" className="btn ghost small" disabled={busy} onClick={hide}>Ocultar {lang === 'es' ? 'la versión en español' : 'la versión en inglés'}</button>
            </>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>{lang === 'es' ? 'Tu versión en español' : 'Tu versión en inglés'} todavía no es pública. Al publicarla, cualquiera con el link verá lo que está en la vista previa, también tu correo y tus tarifas si las pones.</p>
              <button type="button" className={`btn pink${busy ? ' busy' : ''}`} disabled={busy} onClick={() => void store(true)}>Publicar y tener mi link</button>
            </>
          )}
        </section>
      )}
      {ready && (
        <form className="card form" onSubmit={save}>
          <label>
            Nombre
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Presentación
            <textarea rows={3} value={kit.intro} onChange={(e) => up({ intro: e.target.value })} />
          </label>
          <label>
            Nichos (uno por línea)
            <textarea rows={3} value={kit.niches} onChange={(e) => up({ niches: e.target.value })} />
          </label>
          <label>
            Servicios (uno por línea)
            <textarea rows={4} value={kit.services} onChange={(e) => up({ services: e.target.value })} />
          </label>
          <label>
            Idiomas
            <input value={kit.languages} onChange={(e) => up({ languages: e.target.value })} />
          </label>
          <label>
            Audiencia (solo datos reales, por ejemplo de Metricool)
            <textarea rows={3} value={kit.audience} onChange={(e) => up({ audience: e.target.value })} placeholder="Déjalo vacío hasta tener datos" />
          </label>
          <label>
            Tarifas (opcional)
            <textarea rows={2} value={kit.rates} onChange={(e) => up({ rates: e.target.value })} placeholder="Déjalo vacío si prefieres cotizar por mensaje" />
          </label>
          <label>
            Correo de contacto
            <input type="email" value={kit.email} onChange={(e) => up({ email: e.target.value })} />
          </label>
          <label>
            Instagram
            <input value={kit.instagram} onChange={(e) => up({ instagram: e.target.value })} placeholder="@usuario" />
          </label>
          <label>
            TikTok
            <input value={kit.tiktok} onChange={(e) => up({ tiktok: e.target.value })} placeholder="@usuario" />
          </label>
          <div className="mk-media">
            <b>Fotos y videos</b>
            <div className="mk-thumbs">
              {(kit.media ?? []).map((m) => (
                <figure key={m}>
                  {isVideo(m) ? <video src={mediaUrl(m)} muted playsInline preload="metadata" /> : <img src={mediaUrl(m)} alt="" />}
                  <button type="button" className="btn ghost small" onClick={() => void removeMedia(m)}>
                    Quitar
                  </button>
                </figure>
              ))}
            </div>
            {works.some((w) => !kit.media.includes(w.media_path)) && (
              <label>
                Poner un video de tu portafolio
                <select value="" onChange={(e) => up({ media: [...kit.media, e.target.value] })}>
                  <option value="" disabled>Escoge un video</option>
                  {works.filter((w) => !kit.media.includes(w.media_path)).map((w) => <option key={w.media_path} value={w.media_path}>{w.title}</option>)}
                </select>
              </label>
            )}
            <label className={`btn ghost small${uploading ? ' busy' : ''}`}>
              {uploading ? 'Subiendo…' : 'Subir foto o video'}
              <input type="file" accept="image/*,video/*" multiple hidden disabled={uploading} onChange={(e) => void addMedia(e)} />
            </label>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button className={`btn pink${busy ? ' busy' : ''}`}>Guardar</button>
            <button type="button" className="btn ghost" onClick={() => void copy()}>
              Copiar texto
            </button>
            <button type="button" className="btn ghost" onClick={() => window.print()}>
              Imprimir / PDF
            </button>
          </div>
        </form>
      )}

      <h2 className="mk-h">Vista previa</h2>
      <KitView name={name} kit={kit} lang={lang} about={aboutOf(works, lang)} />
    </>
  );
}

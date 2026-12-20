import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './mediakit.css';

type Lang = 'es' | 'en';
type Kit = {
  intro: string;
  niches: string;
  services: string;
  languages: string;
  audience: string;
  rates: string;
  email: string;
  instagram: string;
  tiktok: string;
};

const EMPTY: Kit = { intro: '', niches: '', services: '', languages: '', audience: '', rates: '', email: '', instagram: '', tiktok: '' };

const T: Record<Lang, Record<string, string>> = {
  es: { kit: 'Media kit', niches: 'Nichos', services: 'Servicios', languages: 'Idiomas', audience: 'Audiencia', rates: 'Tarifas', contact: 'Contacto' },
  en: { kit: 'Media kit', niches: 'Niches', services: 'Services', languages: 'Languages', audience: 'Audience', rates: 'Rates', contact: 'Contact' }
};

const SUGGEST: Record<Lang, Partial<Kit>> = {
  es: {
    niches: 'Perfumes\nSkincare\nTech y planners',
    services: 'Videos UGC verticales para Reels y TikTok\nGuion, edición y subtítulos\nVersión en inglés',
    languages: 'Español (principal) · Inglés'
  },
  en: {
    niches: 'Fragrance\nSkincare\nTech and planners',
    services: 'Vertical UGC videos for Reels and TikTok\nScript, editing and captions\nSpanish and English versions',
    languages: 'Spanish (native) · English'
  }
};

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export function MediaKit() {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>('es');
  const [name, setName] = useState('Dailin Creates UGC');
  const [kit, setKit] = useState<Kit>(EMPTY);
  const [id, setId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (l: Lang) => {
    setReady(false);
    const [k, p] = await Promise.all([
      supabase.from('media_kits').select('id,title,content').eq('language', l).maybeSingle(),
      supabase.from('portfolio_settings').select('display_name,headline,bio,contact_email').maybeSingle()
    ]);
    const port = p.data as { display_name: string | null; headline: string | null; bio: string | null; contact_email: string | null } | null;
    if (k.data) {
      const row = k.data as { id: string; title: string; content: Partial<Kit> };
      setId(row.id);
      setName(row.title);
      setKit({ ...EMPTY, ...row.content });
    } else {
      setId(null);
      setName(port?.display_name || 'Dailin Creates UGC');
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

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload = { title: name.trim() || 'Media kit', language: lang, content: kit };
    const res = id ? await supabase.from('media_kits').update(payload).eq('id', id).select('id').single() : await supabase.from('media_kits').insert(payload).select('id').single();
    setBusy(false);
    if (res.error) {
      toast('No se pudo guardar', 'error');
      return;
    }
    setId((res.data as { id: string }).id);
    toast('Media kit guardado');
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

  const t = T[lang];
  const Block = ({ h, body, list }: { h: string; body: string; list?: boolean }) => {
    const ls = lines(body);
    if (!ls.length) return null;
    return (
      <section>
        <h3>{h}</h3>
        {list ? <ul>{ls.map((x) => <li key={x}>{x}</li>)}</ul> : ls.map((x) => <p key={x}>{x}</p>)}
      </section>
    );
  };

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
      <article className="mk-preview">
        <small>{t.kit}</small>
        <h2>{name}</h2>
        {kit.intro && <p className="mk-intro">{kit.intro}</p>}
        <Block h={t.niches} body={kit.niches} list />
        <Block h={t.services} body={kit.services} list />
        <Block h={t.languages} body={kit.languages} />
        <Block h={t.audience} body={kit.audience} />
        <Block h={t.rates} body={kit.rates} />
        <Block h={t.contact} body={[kit.email, kit.instagram && `Instagram ${kit.instagram}`, kit.tiktok && `TikTok ${kit.tiktok}`].filter(Boolean).join('\n')} />
      </article>
    </>
  );
}

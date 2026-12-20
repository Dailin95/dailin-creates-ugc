import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { CrudPage, type CrudConfig } from '../components/CrudPage';

const items: CrudConfig = {
  table: 'portfolio_items',
  title: 'Piezas del portafolio',
  lead: 'Marca "Publicado" solo en lo que quieras que vea el público.',
  newLabel: 'Nueva pieza',
  empty: 'Aún no hay piezas. Agrega solo trabajo real tuyo.',
  order: { column: 'sort_order', ascending: true },
  doneKey: 'is_published',
  doneLabel: 'Publicado',
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    { key: 'brand_name', label: 'Marca (solo si fue colaboración real)', type: 'text' },
    { key: 'category', label: 'Categoría', type: 'text' },
    { key: 'description', label: 'Descripción', type: 'textarea' },
    { key: 'sort_order', label: 'Orden (0 va primero)', type: 'number', required: true, defaultValue: '0' }
  ],
  show: ['brand_name', 'category', 'description']
};

type Settings = { display_name: string; headline: string; bio: string; contact_email: string; is_published: boolean };
const EMPTY: Settings = { display_name: '', headline: '', bio: '', contact_email: '', is_published: false };

export function PortfolioAdmin() {
  const [s, setS] = useState<Settings>(EMPTY);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void supabase
      .from('portfolio_settings')
      .select('display_name,headline,bio,contact_email,is_published')
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const d = data as Record<string, string | boolean | null>;
          setS({
            display_name: String(d.display_name ?? ''),
            headline: String(d.headline ?? ''),
            bio: String(d.bio ?? ''),
            contact_email: String(d.contact_email ?? ''),
            is_published: Boolean(d.is_published)
          });
        }
      });
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setMsg('Sesión vencida. Entra de nuevo.');
      return;
    }
    const { error } = await supabase.from('portfolio_settings').upsert(
      {
        owner_id: u.user.id,
        display_name: s.display_name.trim() || null,
        headline: s.headline.trim() || null,
        bio: s.bio.trim() || null,
        contact_email: s.contact_email.trim() || null,
        is_published: s.is_published
      },
      { onConflict: 'owner_id' }
    );
    setMsg(error ? 'No se pudo guardar.' : 'Guardado.');
  }

  return (
    <>
      <h1 className="h1">Portafolio</h1>
      <p className="lead">Lo que ve el público en la página principal. Nada se muestra hasta que lo publiques.</p>
      <form className="card form" onSubmit={save}>
        <h2>Tu presentación</h2>
        <label>
          Nombre
          <input value={s.display_name} onChange={(e) => setS({ ...s, display_name: e.target.value })} />
        </label>
        <label>
          Frase corta
          <input value={s.headline} onChange={(e) => setS({ ...s, headline: e.target.value })} />
        </label>
        <label>
          Sobre ti
          <textarea rows={4} value={s.bio} onChange={(e) => setS({ ...s, bio: e.target.value })} />
        </label>
        <label>
          Correo de contacto público
          <input type="email" value={s.contact_email} onChange={(e) => setS({ ...s, contact_email: e.target.value })} />
        </label>
        <label>
          <span>
            <input type="checkbox" checked={s.is_published} onChange={(e) => setS({ ...s, is_published: e.target.checked })} /> Publicar mi portafolio
          </span>
        </label>
        <button className="btn pink">Guardar</button>
        {msg && <p className="muted">{msg}</p>}
      </form>
      <CrudPage cfg={items} />
    </>
  );
}

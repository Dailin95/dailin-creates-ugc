import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

const STAGES = [
  ['prospect', 'Prospecto'],
  ['contacted', 'Contactada'],
  ['negotiating', 'Negociando'],
  ['active', 'Activa'],
  ['paused', 'En pausa'],
  ['closed', 'Cerrada']
] as const;

type Brand = {
  id: string;
  name: string;
  category: string | null;
  website: string | null;
  stage: string;
  notes: string | null;
};

export function Brands() {
  const [rows, setRows] = useState<Brand[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [website, setWebsite] = useState('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('brands')
      .select('id,name,category,website,stage,notes')
      .order('created_at', { ascending: false });
    if (e) setError('No se pudieron cargar las marcas.');
    else setRows(data as Brand[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: err } = await supabase.from('brands').insert({
      name: name.trim(),
      category: category.trim() || null,
      website: website.trim() || null,
      notes: notes.trim() || null
    });
    if (err) {
      setError('No se pudo guardar la marca.');
      return;
    }
    setName('');
    setCategory('');
    setWebsite('');
    setNotes('');
    await load();
  }

  async function setStage(id: string, stage: string) {
    setRows((r) => r?.map((b) => (b.id === id ? { ...b, stage } : b)) ?? r);
    const { error: err } = await supabase.from('brands').update({ stage }).eq('id', id);
    if (err) {
      setError('No se pudo actualizar la etapa.');
      await load();
    }
  }

  async function remove(b: Brand) {
    if (!window.confirm(`¿Borrar "${b.name}"? No se puede deshacer.`)) return;
    const { error: err } = await supabase.from('brands').delete().eq('id', b.id);
    if (err) setError('No se pudo borrar.');
    await load();
  }

  return (
    <>
      <h1 className="h1">Marcas</h1>
      <p className="lead">Tu CRM de marcas: de prospecto a colaboración activa.</p>

      <form className="card form" onSubmit={add}>
        <h2>Nueva marca</h2>
        <label>
          Nombre
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Categoría
          <input value={category} onChange={(e) => setCategory(e.target.value)} />
        </label>
        <label>
          Sitio web
          <input inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
        <label>
          Notas
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <button className="btn pink">Guardar marca</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      {rows === null && <p className="lead">Cargando…</p>}
      {rows?.length === 0 && <div className="empty">Aún no tienes marcas. Agrega la primera arriba.</div>}
      <div className="list">
        {rows?.map((b) => (
          <div key={b.id} className="card brand-row">
            <div>
              <b>{b.name}</b>
              {b.category && <span className="chip">{b.category}</span>}
              {b.website && <div className="muted">{b.website}</div>}
              {b.notes && <div className="muted">{b.notes}</div>}
            </div>
            <div className="actions">
              <select aria-label={`Etapa de ${b.name}`} value={b.stage} onChange={(e) => void setStage(b.id, e.target.value)}>
                {STAGES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <button className="btn ghost small" onClick={() => void remove(b)}>
                Borrar
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

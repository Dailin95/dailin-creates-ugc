import { useCallback, useEffect, useState } from 'react';
import { CrudPage, type CrudConfig } from '../components/CrudPage';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';

const resources: CrudConfig = {
  table: 'resources',
  title: 'Recursos y Skills',
  lead: 'Tus enlaces, notas, plantillas, música, fuentes y LUTs en un solo lugar. Abajo están tus skills de edición.',
  newLabel: 'Nuevo recurso',
  empty: 'Aún no tienes recursos. Guarda el primero.',
  order: { column: 'created_at', ascending: false },
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    {
      key: 'kind',
      label: 'Tipo',
      type: 'select',
      defaultValue: 'link',
      required: true,
      options: [['link', 'Enlace'], ['note', 'Nota'], ['template', 'Plantilla'], ['music', 'Música'], ['font', 'Fuente'], ['lut', 'LUT de color'], ['file', 'Archivo']]
    },
    { key: 'url', label: 'Enlace', type: 'text' },
    { key: 'body', label: 'Notas', type: 'textarea' }
  ],
  show: ['kind', 'url', 'body']
};

type Skill = { id: string; slug: string; name: string; description: string | null; content_md: string; category: string };

// Las skills viven en el repositorio (.claude/skills). Se cargan solo cuando se tocan "Cargar".
const files = import.meta.glob('../../../../.claude/skills/*/SKILL.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

function parse(raw: string, slug: string) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  const head = m?.[1] ?? '';
  const pick = (k: string) => {
    const line = head.split('\n').find((l) => l.startsWith(`${k}:`));
    return line ? line.slice(k.length + 1).trim().replace(/^["']|["']$/g, '') : '';
  };
  return { name: pick('name') || slug, description: pick('description') || null, body: raw };
}

function Skills() {
  const toast = useToast();
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('resources_skills').select('id,slug,name,description,content_md,category').order('name');
    if (e) setError('No se pudieron cargar las skills.');
    else setSkills(data as Skill[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function sync() {
    setError('');
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const owner = u.user?.id;
      if (!owner) throw new Error('No hay sesión iniciada.');
      const rows = [];
      for (const [path, read] of Object.entries(files)) {
        const slug = path.split('/').slice(-2)[0];
        if (slug.startsWith('_')) continue;
        const p = parse(await read(), slug);
        rows.push({ owner_id: owner, slug, name: p.name, description: p.description, content_md: p.body, category: slug.startsWith('dc-') ? 'ugc-edicion' : 'video-editing' });
      }
      const { error: e } = await supabase.from('resources_skills').upsert(rows, { onConflict: 'owner_id,slug' });
      if (e) throw new Error(e.message);
      toast(`${rows.length} skills al día`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Instrucciones copiadas');
    } catch {
      toast('No pude copiar. Mantén presionado el texto.', 'error');
    }
  }

  const list = (skills ?? []).filter((s) => `${s.name} ${s.description ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <h2 className="h1" style={{ fontSize: 28, margin: '28px 0 10px' }}>Skills de edición</h2>
      <p className="muted" style={{ marginBottom: 12 }}>Técnicas que usamos para planear y editar tus videos. Toca una para ver cómo funciona.</p>
      {error && <div className="error">{error}</div>}
      {skills === null && !error && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
      {skills && (
        <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          <input style={{ flex: '1 1 220px', margin: 0 }} placeholder="Buscar una skill…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className={`btn dark small${busy ? ' busy' : ''}`} onClick={() => void sync()}>
            {skills.length ? 'Actualizar desde el proyecto' : 'Cargar las skills del proyecto'}
          </button>
        </div>
      )}
      {skills && skills.length === 0 && <div className="empty">Aún no hay skills cargadas. Toca "Cargar las skills del proyecto".</div>}
      {list.map((s) => (
        <details className="card" key={s.id}>
          <summary>
            <span style={{ fontWeight: 700 }}>
              {s.name}
              <span className="chip">{s.category === 'ugc-edicion' ? 'UGC' : 'Edición'}</span>
            </span>
          </summary>
          {s.description && <p className="muted">{s.description}</p>}
          <button className="btn ghost small" onClick={() => void copy(s.content_md)}>
            Copiar instrucciones
          </button>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 13, lineHeight: 1.5, margin: '12px 0 0' }}>{s.content_md}</pre>
        </details>
      ))}
    </>
  );
}

export function Resources() {
  return (
    <>
      <CrudPage cfg={resources} />
      <Skills />
    </>
  );
}

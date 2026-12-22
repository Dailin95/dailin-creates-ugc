import { useCallback, useEffect, useState } from 'react';
import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { SKILL_GROUPS, groupOf } from '../lib/skillGroups';
import { RECIPES, recipesForSkill } from '../lib/recipes';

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

export function Skills() {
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
        rows.push({ owner_id: owner, slug, name: p.name, description: p.description, content_md: p.body, category: slug.startsWith('dc-') ? 'ugc-edicion' : groupOf(slug) === 'equipo' ? 'equipo' : 'video-editing' });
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

  const list = (skills ?? []).filter((s) => matches(`${s.name} ${s.description ?? ''} ${s.content_md}`, q));
  const sections = [...SKILL_GROUPS.map((g) => ({ id: g.id, label: g.label, hint: g.hint })), { id: 'otras', label: 'Otras', hint: '' }]
    .map((g) => ({ ...g, items: list.filter((s) => groupOf(s.slug) === g.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <h1 className="h1">Skills de edición</h1>
      <p className="lead">Técnicas para planear y editar tus videos, agrupadas por el tipo de video. Toca una para ver cómo funciona.</p>
      {error && <div className="error">{error}</div>}
      {skills === null && !error && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}
      <details className="card">
        <summary style={{ fontWeight: 700 }}>Qué Skills usa cada tipo de video</summary>
        <p className="muted">En Montaje eliges el tipo de video (o lo detecto por tus tomas) y «Editar por mí» sigue estas Skills. Tus agentes usan la misma lista al planear y escribir.</p>
        {RECIPES.map((r) => (
          <div key={r.id} style={{ marginTop: 12 }}>
            <b>{r.label}</b> <span className="muted">· {r.hint}</span>
            <p style={{ margin: '4px 0' }}>{r.skills.join(' · ')}</p>
            <p className="muted" style={{ margin: 0 }}>En el Centro: {r.does.join('; ')}.{r.soon ? ` Próximamente: ${r.soon}.` : ''}</p>
          </div>
        ))}
      </details>
      {skills && (
        <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          <input style={{ flex: '1 1 220px', margin: 0 }} placeholder="Buscar una skill…" aria-label="Buscar una skill" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className={`btn dark small${busy ? ' busy' : ''}`} onClick={() => void sync()}>
            {skills.length ? 'Actualizar desde el proyecto' : 'Cargar las skills del proyecto'}
          </button>
        </div>
      )}
      <FindAll q={q} />
      {skills && skills.length === 0 && <div className="empty">Aún no hay skills cargadas. Toca "Cargar las skills del proyecto".</div>}
      {skills && skills.length > 0 && list.length === 0 && <div className="empty">Ninguna skill coincide con tu búsqueda.</div>}
      {sections.map((g) => (
        <section key={g.id} className="skill-group">
          <h2 className="ov-h">
            {g.label} <small className="muted">{g.items.length}</small>
          </h2>
          {g.hint && <p className="muted" style={{ margin: '0 0 8px' }}>{g.hint}</p>}
          {g.items.map((s) => (
            <details className="card" key={s.id}>
              <summary>
                <span style={{ fontWeight: 700 }}>{s.name}</span>
              </summary>
              {s.description && <p className="muted">{s.description}</p>}
              {recipesForSkill(s.slug).length > 0 && <p style={{ margin: '0 0 8px' }}>Para: {recipesForSkill(s.slug).map((r) => r.label).join(', ')}</p>}
              <button className="btn ghost small" onClick={() => void copy(s.content_md)}>
                Copiar instrucciones
              </button>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 13, lineHeight: 1.5, margin: '12px 0 0' }}>{s.content_md}</pre>
            </details>
          ))}
        </section>
      ))}
    </>
  );
}

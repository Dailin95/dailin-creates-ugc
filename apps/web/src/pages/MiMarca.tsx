import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { Link } from 'react-router-dom';
import { WordsCard } from '../components/WordBox';
import { isRuleNote, readRules, wordsIn } from '../lib/words';
import { syncWords } from '../lib/wordsync';
import { brainChanged, useBrain } from '../lib/brain';
import './estratega.css';

type Note = { id: string; section: string; body: string };
const SECTIONS = [
  { id: 'historia', label: 'Mis historias', hint: 'Cosas que te pasaron de verdad y puedes contar.', ph: 'Ejemplo: por qué empecé en UGC' },
  { id: 'meta', label: 'Mis metas', hint: 'Lo que quieres lograr con tu contenido.', ph: 'Ejemplo: publicar tres videos por semana' },
  { id: 'audiencia', label: 'A quién le hablo', hint: 'Quién te ve, qué le preocupa y qué quiere lograr.', ph: 'Ejemplo: mujeres que quieren empezar en UGC sin experiencia' },
  { id: 'frase', label: 'Mis frases', hint: 'Palabras que sí dices frente a la cámara.', ph: 'Ejemplo: una frase que siempre repites' },
  { id: 'estrategia', label: 'Mi estrategia', hint: 'Los temas de los que siempre hablas y para qué.', ph: 'Ejemplo: un tema que quieres repetir cada semana' },
  { id: 'edicion', label: 'Mi estilo de edición', hint: 'Cómo te gustan tus videos: ritmo, textos, música y lo que no soportas.', ph: 'Ejemplo: subtítulos tranquilos y cortes limpios' },
  { id: 'gusto', label: 'Lo que uso y me gusta', hint: 'Apps, productos y temas que conoces.', ph: 'Ejemplo: una app que usas cada día' },
  { id: 'limite', label: 'Lo que no quiero', hint: 'Temas, palabras o marcas que no van contigo.', ph: 'Ejemplo: no hablar de mi familia' }
];

export function MiMarca() {
  const toast = useToast();
  const brain = useBrain();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [edit, setEdit] = useState<Note | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('brand_notes').select('id,section,body').order('created_at');
    if (e) setError('No pude cargar tus notas.');
    setNotes((data ?? []) as Note[]);
    brainChanged();
  }, []);
  useEffect(() => void load(), [load]);

  async function add(section: string) {
    const body = (draft[section] ?? '').trim();
    if (!body) return;
    const { error: e } = await supabase.from('brand_notes').insert({ section, body });
    if (e) return toast('No se pudo guardar', 'error');
    setDraft((d) => ({ ...d, [section]: '' }));
    toast('Guardado');
    await load();
    await words(section, body);
  }
  /** Una nota como «nunca digo la palabra X» también cambia tus textos. */
  async function words(section: string, body: string) {
    if (!['limite', 'frase'].includes(section) || !wordsIn(body).length) return;
    const r = readRules([body]);
    if (r.missing.length) document.getElementById('cb-palabras')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!r.rules.length) return toast(`Dime arriba qué dices en vez de «${r.missing[0]}».`);
    const x = await syncWords().catch(() => null);
    toast(!x ? 'Guardé la nota, pero no pude cambiar tus textos. Se intenta otra vez solo.' : x.total ? `Cambié «${r.rules[0].from}» por «${r.rules[0].to}» en ${x.where}.` : `Desde ahora «${r.rules[0].from}» se cambia por «${r.rules[0].to}».`);
    return undefined;
  }
  async function saveEdit() {
    if (!edit?.body.trim()) return;
    const { error: e } = await supabase.from('brand_notes').update({ body: edit.body.trim(), updated_at: new Date().toISOString() }).eq('id', edit.id);
    if (e) return toast('No se pudo guardar', 'error');
    setEdit(null);
    toast('Guardado');
    await load();
    await words(edit.section, edit.body);
  }
  async function remove(n: Note) {
    if (!window.confirm('¿Borrar esta nota?')) return;
    const { error: e } = await supabase.from('brand_notes').delete().eq('id', n.id);
    if (e) return toast('No se pudo borrar', 'error');
    await load();
  }

  return (
    <div>
      <h1 className="h1">Mi cerebro</h1>
      <p className="lead">Todo lo que tu equipo sabe de ti. Lo lee antes de escribir, así suena a ti.</p>
      {error && <div className="error">{error}</div>}
      {brain && (
        <div className="br">
          <section className="card br-me">
            <div className="br-ring" style={{ '--p': brain.pct } as CSSProperties} role="img" aria-label={`Tu equipo te conoce ${brain.pct}%`}><b>{brain.pct}%</b></div>
            <p>{brain.pct >= 90 ? 'Tu equipo te conoce muy bien.' : `Lo que más ayuda ahora: ${[...brain.parts].sort((a, b) => a.pct - b.pct)[0].label.toLowerCase()}.`}</p>
          </section>
          <div className="br-list">
            {brain.parts.map((x) => {
              const inner = (<><span>{x.label}</span><span>{x.pct}%</span><i style={{ '--p': x.pct } as CSSProperties} /></>);
              return x.to ? <Link key={x.id} to={x.to}>{inner}</Link> : <button type="button" key={x.id} onClick={() => document.getElementById(`cb-${x.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{inner}</button>;
            })}
          </div>
        </div>
      )}
      {notes === null && <div className="skeleton" />}
      {notes && <WordsCard notes={notes} onChange={() => void load()} />}
      {notes && SECTIONS.map((s) => (
        <section key={s.id} id={`cb-${s.id}`} className="card form">
          <h2>{s.label}</h2>
          <p className="muted">{s.hint}</p>
          {notes.filter((n) => n.section === s.id && !isRuleNote(n.body)).map((n) =>
            edit?.id === n.id ? (
              <div key={n.id}>
                <textarea rows={3} aria-label="Editar nota" value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
                <div className="actions" style={{ margin: '8px 0 14px' }}>
                  <button type="button" className="btn dark small" onClick={() => void saveEdit()}>Guardar</button>
                  <button type="button" className="btn ghost small" onClick={() => setEdit(null)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <div key={n.id} className="row">
                <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'normal', overflowWrap: 'anywhere' }}>{n.body}</span>
                <div className="actions">
                  <button type="button" className="btn ghost small" onClick={() => setEdit(n)}>Editar</button>
                  <button type="button" className="btn ghost small" onClick={() => void remove(n)}>Borrar</button>
                </div>
              </div>
            )
          )}
          <label>
            Agregar
            <textarea rows={2} value={draft[s.id] ?? ''} placeholder={s.ph} onChange={(e) => setDraft((d) => ({ ...d, [s.id]: e.target.value }))} />
          </label>
          <button type="button" className="btn dark small" disabled={!(draft[s.id] ?? '').trim()} onClick={() => void add(s.id)}>Guardar</button>
        </section>
      ))}
    </div>
  );
}

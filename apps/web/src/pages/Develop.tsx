import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { scriptSaved } from '../lib/paquete';
import { useToast } from '../lib/toast';

type Idea = { id: string; title: string; body: string | null; platform: string | null; status: string };
type Saved = { id: string; hook: string | null; body: string; cta: string | null; language: string };
type Struct = { id: string; label: string; note: string; parts: string[] };

const STRUCTURES: Struct[] = [
  { id: 'tips', label: 'Tips', note: 'El problema y 3 consejos', parts: ['Problema', 'Tip 1', 'Tip 2', 'Tip 3'] },
  { id: 'compare', label: 'Comparación', note: 'Dos opciones y tu elección', parts: ['Opción A (para quién es)', 'Opción B (para quién es)', 'Diferencia clave', 'Mi elección'] },
  { id: 'ranked', label: 'Lista ranking', note: 'Del 3 al 1', parts: ['Número 3', 'Número 2', 'Número 1'] },
  { id: 'steps', label: 'Paso a paso', note: 'Cómo se hace algo', parts: ['Qué necesitas', 'Paso 1', 'Paso 2', 'Paso 3', 'Resultado'] },
  { id: 'story', label: 'Historia', note: 'Lo que pasó y lo que aprendiste', parts: ['Situación', 'Qué pasó', 'Lo que aprendí'] },
  { id: 'own', label: 'Mi propia', note: 'Solo el cuerpo del video', parts: ['Cuerpo'] }
];
const LENGTHS: readonly [number, string][] = [[15, '15 s'], [30, '30 s'], [60, '1 min'], [90, '90 s']];
const WPM = 140;
const FOLLOWUPS: readonly (readonly [string, string])[] = [
  ['Más corto', 'Hazlo más corto sin perder la idea principal.'],
  ['Más casual', 'Hazlo más casual, como si le hablara a una amiga.'],
  ['Hook más fuerte', 'Dame 3 hooks más fuertes para los primeros 2 segundos.'],
  ['Texto en pantalla', 'Añade el texto en pantalla de cada parte, de máximo 6 palabras.']
];

const p2 = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
const at = (day: string, time: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).toISOString();
};
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function parse(body: string, labels: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  let cur = '';
  let buf: string[] = [];
  const flush = () => {
    if (cur) out[cur] = buf.join('\n').trim();
    buf = [];
  };
  for (const line of body.split('\n')) {
    const m = labels.find((l) => line.trim() === `${l}:`);
    if (m) {
      flush();
      cur = m;
    } else buf.push(line);
  }
  flush();
  if (Object.keys(out).length === 0 && body.trim()) out[labels[0]] = body.trim();
  return out;
}

export function Develop() {
  const toast = useToast();
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [ideaId, setIdeaId] = useState('');
  const [structId, setStructId] = useState('tips');
  const [secs, setSecs] = useState(30);
  const [lang, setLang] = useState('es');
  const [hook, setHook] = useState('');
  const [parts, setParts] = useState<Record<string, string>>({});
  const [cta, setCta] = useState('');
  const [savedId, setSavedId] = useState('');
  const [day, setDay] = useState(today());
  const [time, setTime] = useState('10:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const struct = STRUCTURES.find((s) => s.id === structId) ?? STRUCTURES[0];
  const idea = ideas?.find((i) => i.id === ideaId);

  useEffect(() => {
    void supabase
      .from('content_ideas')
      .select('id,title,body,platform,status')
      .not('status', 'in', '(archived,published)')
      .order('created_at', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) setError(e.message);
        setIdeas((data as Idea[] | null) ?? []);
      });
  }, []);

  // Al elegir una idea, carga su guion si ya tiene uno.
  useEffect(() => {
    setSavedId('');
    setHook('');
    setCta('');
    setParts({});
    if (!ideaId) return;
    void supabase
      .from('scripts')
      .select('id,hook,body,cta,language')
      .eq('idea_id', ideaId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const s = data as Saved | null;
        if (!s) return;
        setSavedId(s.id);
        setHook(s.hook ?? '');
        setCta(s.cta ?? '');
        setLang(s.language);
        setParts(parse(s.body, struct.parts));
      });
    // Solo al cambiar de idea: cambiar la estructura no debe borrar lo escrito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ideaId]);

  const body = useMemo(() => struct.parts.map((l) => `${l}:\n${(parts[l] ?? '').trim()}`).join('\n\n'), [struct, parts]);
  const spoken = words(hook) + struct.parts.reduce((a, l) => a + words(parts[l] ?? ''), 0);
  const target = Math.round((secs * WPM) / 60);
  const hint = spoken === 0 ? '' : spoken > target * 1.1 ? 'Te pasas: recorta para que quepa.' : spoken < target * 0.6 ? 'Todavía te falta texto para esta duración.' : 'Buen largo para esta duración.';

  const request = idea
    ? [
        `Escribe el guion de un video de ${LENGTHS.find((l) => l[0] === secs)?.[1] ?? `${secs} s`} para ${idea.platform || 'TikTok y Reels'}, en ${lang === 'en' ? 'inglés' : 'español'}, para hablarle a la cámara.`,
        `Idea: ${idea.title}.`,
        idea.body ? `Detalle: ${idea.body}` : '',
        `Estructura "${struct.label}": hook, ${struct.parts.join(', ')} y llamado a la acción.`,
        `Máximo ${target} palabras habladas. El hook debe funcionar en los primeros 2 segundos. Frases cortas.`,
        'No inventes datos, marcas, resultados ni precios. Si te falta información, pregúntamela antes de escribir.',
        'Devuélveme: hook, cada parte con su etiqueta, y un caption con llamado a la acción.'
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  async function copy(text: string, ok: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(ok);
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.', 'error');
    }
  }

  async function save() {
    if (!idea) return;
    setBusy(true);
    setError('');
    const row = { title: idea.title, hook: hook.trim() || null, body, cta: cta.trim() || null, language: lang, idea_id: idea.id };
    const res = savedId ? await supabase.from('scripts').update(row).eq('id', savedId).select('id').single() : await supabase.from('scripts').insert(row).select('id').single();
    if (res.error) {
      setError(res.error.message);
      setBusy(false);
      return;
    }
    setSavedId((res.data as { id: string }).id);
    if (idea.status === 'idea') {
      const up = await supabase.from('content_ideas').update({ status: 'scripted' }).eq('id', idea.id);
      if (!up.error) setIdeas((l) => (l ?? []).map((i) => (i.id === idea.id ? { ...i, status: 'scripted' } : i)));
    }
    void scriptSaved(idea.title, row.hook, !savedId);
    setBusy(false);
    toast('Guion guardado. Su reel y su post se preparan solos.');
  }

  async function schedule() {
    if (!idea) return;
    const { error: e } = await supabase.from('calendar_items').insert({ title: `Grabar: ${idea.title}`, kind: 'shoot', starts_at: at(day, time), idea_id: idea.id });
    if (e) setError(e.message);
    else toast('Grabación programada en el calendario.');
  }

  const chip = (on: boolean) => (on ? 'btn dark small' : 'btn ghost small');

  return (
    <>
      <h1 className="h1">Idea a guion</h1>
      <p className="lead">Elige una idea, una estructura y una duración. Escribe el guion, guárdalo y prográmalo para grabar.</p>
      {error && <div className="error">{error}</div>}
      {ideas === null && !error && <div className="skeleton" />}
      {ideas?.length === 0 && (
        <div className="empty">
          Aún no tienes ideas activas. <Link to="/centro/ideas">Anota la primera en Ideas</Link>.
        </div>
      )}

      {ideas && ideas.length > 0 && (
        <div className="card form">
          <label>
            Idea
            <select value={ideaId} onChange={(e) => setIdeaId(e.target.value)}>
              <option value="">Elige una idea…</option>
              {ideas.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {idea && (
        <>
          <div className="card" style={{ padding: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>Estructura</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {STRUCTURES.map((s) => (
                <button key={s.id} className={chip(s.id === structId)} onClick={() => setStructId(s.id)}>
                  {s.label}
                  <br />
                  <small>{s.note}</small>
                </button>
              ))}
            </div>
            <p className="muted">Duración y idioma</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {LENGTHS.map(([n, l]) => (
                <button key={n} className={chip(n === secs)} onClick={() => setSecs(n)}>
                  {l}
                </button>
              ))}
              <button className={chip(lang === 'es')} onClick={() => setLang('es')}>
                Español
              </button>
              <button className={chip(lang === 'en')} onClick={() => setLang('en')}>
                English
              </button>
            </div>
          </div>

          <div className="card form">
            <label>
              Hook (primeros 2 segundos)
              <textarea rows={2} value={hook} onChange={(e) => setHook(e.target.value)} />
            </label>
            {struct.parts.map((l) => (
              <label key={l}>
                {l}
                <textarea rows={3} value={parts[l] ?? ''} onChange={(e) => setParts({ ...parts, [l]: e.target.value })} />
              </label>
            ))}
            <label>
              Caption y llamado a la acción
              <textarea rows={3} value={cta} onChange={(e) => setCta(e.target.value)} />
            </label>
            <p className="muted">
              {spoken} de ~{target} palabras habladas para {LENGTHS.find((l) => l[0] === secs)?.[1]}. {hint}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className={`btn pink small${busy ? ' busy' : ''}`} disabled={busy} onClick={() => void save()}>
                {savedId ? 'Guardar cambios' : 'Guardar guion'}
              </button>
              {savedId && (
                <Link to="/centro/teleprompter" className="btn dark small">
                  Abrir en Teleprompter
                </Link>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 12 }}>
            <p className="muted" style={{ marginTop: 0 }}>¿Quieres que Claude lo escriba? Copia la petición y pégala en tu chat con Claude.</p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button className="btn dark small" onClick={() => void copy(request, 'Petición copiada. Pégala en Claude.')}>
                Copiar petición para Claude
              </button>
              {FOLLOWUPS.map(([l, t]) => (
                <button key={l} className="btn ghost small" onClick={() => void copy(t, 'Copiado.')}>
                  {l}
                </button>
              ))}
            </div>
            <p className="muted">Lo que Claude te devuelva, pégalo arriba y edítalo a tu voz.</p>
          </div>

          <div className="card form">
            <p className="muted" style={{ marginTop: 0 }}>Programar la grabación</p>
            <div className="row">
              <label style={{ flex: 1 }}>
                Día
                <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
              </label>
              <label style={{ flex: 1 }}>
                Hora
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
            </div>
            <button className="btn ghost small" onClick={() => void schedule()}>
              Programar en el calendario
            </button>
          </div>
        </>
      )}
    </>
  );
}

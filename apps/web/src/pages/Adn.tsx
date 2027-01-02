import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './adn.css';

type Shot = { id: string; img: string; alt: string; title: string; text: string };
type Tone = { name: string; use: string; color: string; dark?: boolean };
type Dna = {
  title: string; tag: string; intro: string[]; tones: Tone[];
  repeats: { title: string; items: { name: string; text: string }[] };
  /** `samples`: títulos de ejemplo con la letra de ahora; sin ellos sale la imagen. */ letter: { title: string; text: string[]; img?: string; alt?: string; samples?: string[] };
  shots: { title: string; text: string; items: Shot[] };
};

/** Mi ADN visual: su guía de estilo. Todo sale de `visual_dna`; las fotos son referencias privadas y nunca van al repo. */
export function Adn() {
  const toast = useToast();
  const [dna, setDna] = useState<Dna | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    const { data, error } = await supabase.from('visual_dna').select('data,done').limit(1);
    if (error) return setState('error');
    const row = (data as { data: Dna; done: string[] | null }[])[0];
    if (!row) return setState('empty');
    setDna(row.data);
    setDone(row.done ?? []);
    return setState('ready');
  }, []);
  useEffect(() => void load(), [load]);

  async function mark(id: string) {
    const before = done;
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    setBusy(true);
    const { data } = await supabase.auth.getSession();
    const { error } = await supabase.from('visual_dna').update({ done: next, updated_at: new Date().toISOString() }).eq('owner_id', data.session?.user.id ?? '');
    setBusy(false);
    if (error) { setDone(before); toast('No se pudo guardar', 'error'); }
  }

  if (state === 'loading') return <><h1>Mi ADN visual</h1><p className="muted">Cargando…</p></>;
  if (state === 'error') return <><h1>Mi ADN visual</h1><div className="card"><p>No pude cargarlo. Revisa tu internet.</p><button type="button" className="btn pink small" onClick={() => void load()}>Intentar otra vez</button></div></>;
  if (state === 'empty' || !dna) return <><h1>Mi ADN visual</h1><div className="card"><p>Todavía no tienes tu ADN visual guardado.</p></div></>;
  const shots = dna.shots.items;
  const ready = shots.filter((s) => done.includes(s.id)).length;
  return (
    <div className="adn-box">
      <article className="adn">
        <header className="adn-top">
          <div>
            <h1>{dna.title}</h1>
            <span className="adn-tag">{dna.tag}</span>
            {dna.intro.map((t) => <p key={t}>{t}</p>)}
          </div>
          <div className="adn-feed">{shots.map((s) => <img key={s.id} src={s.img} alt={s.alt} width={480} height={640} />)}</div>
        </header>
        <div className="adn-tones">{dna.tones.map((t) => <div key={t.name} style={{ background: t.color, color: t.dark ? '#fff' : undefined }}><b>{t.name}</b>{t.use}</div>)}</div>
        <section>
          <h2>{dna.repeats.title}</h2>
          <dl>{dna.repeats.items.map((r) => <div key={r.name}><dt>{r.name}</dt><dd>{r.text}</dd></div>)}</dl>
        </section>
        <section className={dna.letter.samples ? 'adn-letter feed' : 'adn-letter'}>
          <div><h2>{dna.letter.title}</h2>{dna.letter.text.map((t) => <p key={t}>{t}</p>)}</div>
          {dna.letter.samples ? <div className="adn-samples">{dna.letter.samples.map((t) => <p key={t}>{t}</p>)}</div> : <img src={dna.letter.img} alt={dna.letter.alt ?? ''} width={768} height={860} />}
        </section>
        <section>
          <h2>{dna.shots.title}</h2>
          <p>{dna.shots.text}</p>
          <p className="adn-count" aria-live="polite">{ready === shots.length ? 'Ya tienes todas.' : `Llevas ${ready} de ${shots.length}.`}</p>
          <ul className="adn-shots">{shots.map((s) => (
            <li key={s.id}><label>
              <img src={s.img} alt="" width={480} height={640} />
              <span><strong>{s.title}</strong>{s.text}</span>
              <input type="checkbox" checked={done.includes(s.id)} disabled={busy} onChange={() => void mark(s.id)} aria-label={`Ya la hice: ${s.title}`} />
            </label></li>
          ))}</ul>
        </section>
      </article>
    </div>
  );
}

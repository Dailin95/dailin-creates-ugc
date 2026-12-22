import { useEffect, useId, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { brainChanged } from '../lib/brain';
import { flat, isRuleNote, noteOf, readRules, suggest, swap, type Rule } from '../lib/words';
import { sweep, syncWords, textsChanged } from '../lib/wordsync';

/** Guarda «no digo X, digo Y» y lo cambia en todo el Centro. `was`: lo que se había puesto antes en lugar de X. */
async function saveRule(r: Rule, was?: string) {
  const { data, error } = await supabase.from('brand_notes').select('id,body').eq('section', 'limite');
  if (error) throw error;
  const old = ((data ?? []) as { id: string; body: string }[]).find((n) => isRuleNote(n.body) && flat(readRules([n.body]).rules[0].from) === flat(r.from));
  const res = old
    ? await supabase.from('brand_notes').update({ body: noteOf(r), updated_at: new Date().toISOString() }).eq('id', old.id)
    : await supabase.from('brand_notes').insert({ section: 'limite', body: noteOf(r) });
  if (res.error) throw res.error;
  brainChanged();
  const first = await syncWords();
  // Cambió de idea: donde ya decía la palabra anterior, ahora va la nueva.
  if (was && flat(was) !== flat(r.to)) {
    const again = await sweep([{ from: was, to: r.to }]);
    if (again.total) textsChanged();
    return { ...again, total: first.total + again.total, where: [first.where, again.where].filter(Boolean).join(', ') };
  }
  return first;
}

/** Dos casillas: la palabra que no dices y la que sí. La segunda se llena sola si la conocemos. */
export function WordBox({ onDone, word = '', was }: { onDone?: () => void; word?: string; was?: string }) {
  const toast = useToast();
  const id = useId();
  const [from, setFrom] = useState(word);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const ideas = suggest(from).filter((x) => flat(x) !== flat(was ?? ''));
  useEffect(() => setFrom(word), [word]);
  const mine = to.trim() || ideas[0] || '';
  const clean = (x: string) => x.replace(/[«»"“”.]/g, '').replace(/\s+/g, ' ').trim();
  async function go() {
    const r = { from: clean(from).toLowerCase(), to: clean(mine) };
    if (r.from.length < 3 || !r.to) return setNote('Escribe la palabra que no dices y la que sí dirías.');
    if (flat(r.from) === flat(r.to)) return setNote('Son la misma palabra. Escribe otra.');
    if (swap(r.to, [r]) !== r.to) return setNote(`«${r.to}» todavía tiene la palabra que no dices.`);
    setBusy(true);
    setNote('Cambiándola en todo tu Centro…');
    try {
      const x = await saveRule(r, was);
      setNote(`${x.total ? `Cambiada en: ${x.where}.` : 'Guardada. No salía en ningún texto.'}${x.bad ? ' Algunos no se pudieron cambiar: se intenta otra vez solo.' : ''} Desde ahora se cambia sola.`);
      toast(`Listo: «${r.from}» ahora es «${r.to}».`);
      setFrom('');
      setTo('');
      onDone?.();
    } catch {
      setNote('No se pudo guardar. Revisa tu conexión y prueba otra vez.');
    }
    setBusy(false);
    return undefined;
  }
  return (
    <div className="wb form">
      {!word && (
        <label>
          No digo
          <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="abrumada" autoCapitalize="none" maxLength={40} />
        </label>
      )}
      <label htmlFor={`${id}t`}>{word ? `En vez de «${word}» digo` : 'Yo digo'}</label>
      <input id={`${id}t`} value={to} onChange={(e) => setTo(e.target.value)} placeholder={ideas[0] ?? 'La palabra que sí usas'} autoCapitalize="none" maxLength={60} />
      {ideas.length > 0 && <div className="wb-ideas">{ideas.map((x) => <button key={x} type="button" className={`chip-btn${flat(mine) === flat(x) ? ' on' : ''}`} aria-pressed={flat(mine) === flat(x)} onClick={() => setTo(x)}>{x}</button>)}</div>}
      <button type="button" className="btn pink small" disabled={busy || !from.trim() || !mine} onClick={() => void go()}>{busy ? 'Cambiando…' : 'Cambiar en todo mi Centro'}</button>
      {note && <p role="status" className="wb-note">{note}</p>}
    </div>
  );
}

/** Tarjeta de Mi cerebro con todas sus palabras. */
export function WordsCard({ notes, onChange }: { notes: { id: string; section: string; body: string }[]; onChange: () => void }) {
  const [open, setOpen] = useState('');
  const mine = notes.filter((n) => n.section === 'limite' || n.section === 'frase');
  const { rules, missing } = readRules(mine.map((n) => n.body));
  const noteId = (r: Rule) => mine.find((n) => isRuleNote(n.body) && flat(readRules([n.body]).rules[0].from) === flat(r.from))?.id;
  async function drop(r: Rule) {
    const nid = noteId(r);
    if (!nid || !window.confirm(`¿Dejar de cambiar «${r.from}»? Los textos se quedan como están.`)) return;
    await supabase.from('brand_notes').delete().eq('id', nid);
    onChange();
  }
  return (
    <section id="cb-palabras" className="card form">
      <h2>Palabras que no digo</h2>
      <p className="muted">Escribe una y se cambia en tus guiones, captions, carruseles y posts. Lo que tu equipo escriba después también se corrige solo.</p>
      {missing.map((w) => <div key={w} className="wb-miss"><p><b>¿Qué dices en vez de «{w}»?</b></p><WordBox word={w} onDone={onChange} /></div>)}
      {rules.length > 0 && (
        <ul className="wb-list">
          {rules.map((r) => (
            <li key={r.from}>
              <span><s>{r.from}</s> → <b>{r.to}</b></span>
              <div className="actions">
                <button type="button" className="btn ghost small" aria-expanded={open === r.from} onClick={() => setOpen(open === r.from ? '' : r.from)}>Usar otra</button>
                {noteId(r) && <button type="button" className="btn ghost small" onClick={() => void drop(r)}>Quitar</button>}
              </div>
              {open === r.from && <WordBox word={r.from} was={r.to} onDone={() => { setOpen(''); onChange(); }} />}
            </li>
          ))}
        </ul>
      )}
      <WordBox onDone={onChange} />
    </section>
  );
}

/** Corrige solo lo que llegue nuevo (del equipo o escrito por ti) y avisa. En pausa mientras editas, para no pisar lo que escribes. */
export function WordWatch({ pathname }: { pathname: string }) {
  const toast = useToast();
  const [last, setLast] = useState(0);
  useEffect(() => {
    if (/\/(montaje|sesion|grabacion|portadas|teleprompter|email|publicaciones|mi-marca)/.test(pathname)) return undefined;
    const run = () => {
      const typing = document.activeElement?.matches('input,textarea,[contenteditable=true]');
      if (document.visibilityState !== 'visible' || typing || Date.now() - last < 300_000) return;
      setLast(Date.now());
      void syncWords().then((x) => x.total && toast(`Puse tus palabras en ${x.where}.`)).catch(() => undefined);
    };
    const t = setTimeout(run, last ? 1500 : 2500);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', run);
    };
  }, [pathname, last, toast]);
  return null;
}

import { SALE } from '../lib/edicion';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FORMULAS, fromFormula, saveFormula } from '../lib/formulas';
import { recipeOf } from '../lib/recipes';
import { useToast } from '../lib/toast';

/** Fórmulas de los videos que te gustan: escribes tu producto o tema y sale el guion con tomas, texto y cortes. */
export function Formulas() {
  const toast = useToast();
  const go = useNavigate();
  const [open, setOpen] = useState('');
  const [x, setX] = useState('');
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);
  const f = FORMULAS.find((z) => z.id === open);
  const d = f && x.trim() ? fromFormula(f, x, pick) : null;
  async function make() {
    if (!f || !d) return;
    setBusy(true);
    try {
      const id = await saveFormula(f, d);
      toast('Guion creado. También está en Grabar.');
      go(`/centro/guiones?g=${id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy(false);
  }
  return (
    <section className="fx-wrap" aria-label="Fórmulas de tus referencias">
      <h2 className="ov-h">Fórmulas de tus referencias</h2>
      <p className="muted">La estructura de los videos que te gustan, con tu voz. Elige una y escribe tu producto o tema.</p>
      <div className="fx-grid">
        {FORMULAS.map((z) => (
          <button type="button" key={z.id} className="fx" aria-expanded={open === z.id} onClick={() => { setOpen(open === z.id ? '' : z.id); setPick(0); }}>
            <b>{z.name}</b>
            <small>{z.face ? 'Sales tú' : 'Solo manos'} · {num(z.shots.reduce((a, s) => a + s.s, 0))} s · {recipeOf(z.type).label}</small>
          </button>
        ))}
      </div>
      {f && (
        <article className="card form fx-open">
          <h3>{f.name}</h3>
          <p>{f.why} {!SALE && <a href={f.url} target="_blank" rel="noreferrer">Ver la referencia de {f.from}</a>}</p>
          <label>{f.ask}<input value={x} maxLength={60} onChange={(e) => setX(e.target.value)} /></label>
          <div className="ib-chips" role="group" aria-label="Elige el gancho">
            {f.hooks.map((h, i) => <button type="button" key={h} aria-pressed={pick === i} onClick={() => setPick(i)}>{h.replace(/\{x\}/g, x.trim() || '…')}</button>)}
          </div>
          <details>
            <summary>Cómo se graba</summary>
            <p>{f.prep}</p>
            <ol>{f.shots.map((s, i) => <li key={i}><b>{num(s.s)} s · {s.angle}.</b> {s.act.replace(/\{x\}/g, x.trim() || 'tu producto')}</li>)}</ol>
            <p>{f.cut.replace(/\{x\}/g, x.trim() || 'tu producto')}</p>
          </details>
          <div className="actions"><button type="button" className="btn pink" disabled={busy || !d} onClick={() => void make()}>Crear guion</button></div>
        </article>
      )}
    </section>
  );
}
const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

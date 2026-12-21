import { CVARS, type Clause } from '../lib/contracts';

/** Editor de cláusulas: título, texto, orden, agregar y quitar. */
export function ClauseEditor({ clauses, onChange, disabled = false }: { clauses: Clause[]; onChange: (c: Clause[]) => void; disabled?: boolean }) {
  const set = (i: number, p: Partial<Clause>) => onChange(clauses.map((c, k) => (k === i ? { ...c, ...p } : c)));
  const up = (i: number) => { const n = [...clauses]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); };
  return (
    <fieldset className="clauses" disabled={disabled}>
      <details>
        <summary>Datos que se llenan solos</summary>
        <p className="muted">Deja estas palabras entre llaves; cambian en cada contrato: {Object.entries(CVARS).map(([k, v]) => `{${k}} = ${v}`).join(' · ')}</p>
      </details>
      {clauses.map((c, i) => (
        <div key={i} className="clause">
          <div className="clause-top">
            <b>{i + 1}</b>
            <input aria-label={`Título de la cláusula ${i + 1}`} value={c.h} onChange={(e) => set(i, { h: e.target.value })} />
            <button type="button" className="btn ghost small" aria-label={`Subir cláusula ${i + 1}`} disabled={i === 0} onClick={() => up(i)}>↑</button>
            <button type="button" className="btn ghost small" aria-label={`Quitar cláusula ${i + 1}`} disabled={clauses.length === 1} onClick={() => window.confirm(`¿Quitar la cláusula «${c.h}»?`) && onChange(clauses.filter((_, k) => k !== i))}>✕</button>
          </div>
          <textarea aria-label={`Texto de la cláusula ${i + 1}`} rows={Math.min(12, Math.max(3, Math.ceil(c.p.length / 38)))} value={c.p} onChange={(e) => set(i, { p: e.target.value })} />
        </div>
      ))}
      <button type="button" className="btn dark small" onClick={() => onChange([...clauses, { h: 'Cláusula nueva', p: '' }])}>+ Cláusula</button>
    </fieldset>
  );
}
